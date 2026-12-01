# GrowEasy AI CSV Importer

An AI-powered CSV importer that intelligently maps arbitrary CSV formats into GrowEasy CRM fields. Built for the GrowEasy Software Developer assignment.

## Live Deployment

- **App:** [https://groweasy-csv-importer-omega.vercel.app/](https://groweasy-csv-importer-omega.vercel.app/)
- **Backend API:** [https://groweasy-csv-importer-hjgf.onrender.com](https://groweasy-csv-importer-hjgf.onrender.com)

> **Note:** The backend is hosted on Render's free tier. The first request
> after a period of inactivity may take up to 60-90 seconds while the
> service wakes up. Subsequent requests will be fast until it goes idle
> again. This does not affect the deployed app's availability — it stays
> live 24/7 regardless of whether the developer's machine is on.

## Screenshots

### Leads Dashboard
Imported leads in a sortable table with status and source, in the GrowEasy CRM layout.

![Leads Dashboard](screenshots/dashboard.png)

### AI Import Results
A messy CSV mapped to CRM fields by the AI, with imported and skipped counts and per-row skip reasons.

![AI Import Results](screenshots/feature.png)

### Rate-Limited API
The import endpoint returns 429 once an IP exceeds 10 requests per 15 minutes.

![Rate-Limited API](screenshots/protected-api.png)

---

## Features

- **Drag & drop + file picker** CSV upload (max 5MB)
- **Client-side preview** with sticky headers, horizontal/vertical scroll
- **Confirm before AI processing** — no backend call until user confirms
- **AI field mapping** via a Groq-hosted LLM — handles Facebook exports, Google Ads, Excel, real estate CRMs, and arbitrary/messy layouts
- **Batch processing** with retry mechanism for failed AI batches
- **Enum normalization** — coerces AI-returned status/source text (e.g. "Meridian Tower Ads") into exact CRM enum values instead of failing validation
- **Contact-info safety net with forced single-row retry** — cross-checks AI-issued skips against raw row data, then re-prompts the model on just that row with an explicit contact-mapping instruction when a real email/phone was missed in the batch pass
- **False-positive guards** — excludes ID-like columns (lead IDs, GCLIDs) and timestamp-length digit runs from contact detection, so system IDs and dates are never mistaken for phone numbers
- **Rate limiting**: the import endpoint allows 10 requests per IP per 15 minutes to protect the AI quota
- **Results dashboard** showing imported/skipped counts and records, with per-row skip reasons
- **Client-side pagination** ("Load more") on the leads table
- **Dark mode** toggle
- **GrowEasy-style UI** matching reference designs

## Tech Stack

| Layer    | Technology              |
| -------- | ----------------------- |
| Frontend | Next.js 15, React 19, Tailwind CSS 4 |
| Backend  | Node.js, Express, TypeScript |
| AI       | Groq — `llama-3.1-8b-instant` (configurable, e.g. `llama-3.3-70b-versatile`) |
| CSV      | PapaParse (frontend), csv-parse (backend) |

## Project Structure

```
groweasy-csv-importer/
├── frontend/          # Next.js app (port 3000)
├── backend/           # Express API (port 4000)
├── samples/           # Test CSV files in various formats
├── docker-compose.yml
└── README.md
```

## Prerequisites

- Node.js 18+
- Groq API key ([console.groq.com/keys](https://console.groq.com/keys)) — free tier

## Local Setup

### 1. Clone & install

```bash
git clone https://github.com/AnuvabPal7/groweasy-csv-importer.git
cd groweasy-csv-importer

# Backend
cd backend
# Create backend/.env (contents shown in step 2 below)
# and add your GROQ_API_KEY to it
npm install

# Frontend
cd ../frontend
# Create frontend/.env.local (contents shown in step 2 below)
npm install
```

### 2. Configure environment

**backend/.env**
```
PORT=4000
GROQ_API_KEY=gsk-your-key-here
GROQ_MODEL=<model-id>   # optional, see console.groq.com/docs/models
BATCH_SIZE=10
MAX_RETRIES=3
CORS_ORIGIN=http://localhost:3000
```

**frontend/.env.local**
```
NEXT_PUBLIC_API_URL=http://localhost:4000
```

### 3. Run locally

```bash
# Terminal 1 — Backend
cd backend && npm run dev

# Terminal 2 — Frontend
cd frontend && npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

## API

### `POST /api/import`

Upload a CSV file for AI extraction.

- **Content-Type:** `multipart/form-data`
- **Field:** `file` (CSV, max 5MB)

**Response:**
```json
{
  "imported": [{ "name": "...", "email": "...", "...": "..." }],
  "skipped": [{ "rowIndex": 0, "rawData": {}, "reason": "..." }],
  "totalImported": 4,
  "totalSkipped": 1,
  "totalProcessed": 5
}
```

### `GET /health`

Health check endpoint.

## Docker

```bash
# Set GROQ_API_KEY in backend/.env first
docker-compose up --build
```

- Frontend: http://localhost:3000
- Backend: http://localhost:4000

## Deployment

### Frontend (Vercel)
1. Import `frontend/` as a Vercel project
2. Set `NEXT_PUBLIC_API_URL` to your backend URL

### Backend (Railway / Render)
1. Deploy `backend/` directory
2. Set env vars: `GROQ_API_KEY`, `GROQ_MODEL`, `CORS_ORIGIN` (your Vercel URL)
3. Build command: `npm run build`
4. Start command: `npm start`

## Sample CSV Files

Test with files in `samples/`:
- `groweasy_standard.csv` — Standard GrowEasy format (matches the assignment's own sample data, using exact enum values as a control case)
- `facebook_leads.csv` — Facebook Lead Ads export format (messy human-readable status/source wording)
- `google_ads.csv` — Google Ads lead format (messy human-readable status/source wording)
- `messy_spreadsheet.csv` — Manually created messy data, including placeholder/invalid rows to test skip logic

## AI Mapping Rules

The AI follows GrowEasy CRM rules:
- **crm_status:** `GOOD_LEAD_FOLLOW_UP`, `DID_NOT_CONNECT`, `BAD_LEAD`, `SALE_DONE` — accepts human-readable input (e.g. "Not Dialed", "Good Lead") and normalizes to the exact enum
- **data_source:** `leads_on_demand`, `meridian_tower`, `eden_park`, `varah_swamy`, `sarjapur_plots` — same normalization applied
- Skips records with no email AND no mobile (verified against raw row data, not just the AI's own judgment — including a forced single-row retry before a row is finally marked skipped)
- Multiple emails/phones → first used, rest appended to `crm_note`

## Known Limitations

- Rows where the AI's mapping attempt and the forced retry both fail to recover a genuinely present contact value are flagged with a clear reason ("Flagged for manual review") rather than auto-imported with guessed field values — intentional, to avoid silently importing incorrect data.
- Multiple contact values expressed as explicitly separate columns (e.g. `alt_email`, `alt_phone`) are not folded into `crm_note` as reliably as the same data expressed within a single free-text field — confirmed working for the latter (the more common real-world case), less consistent for the former.
- Single-file imports are capped for responsiveness on the free-tier deployment; very large CSVs (thousands of rows) should be split before upload.

## Tests

```bash
cd backend && npm test
```

## Position Applied For

Software Developer Intern

## Author

Anuvab Pal · Built for the GrowEasy Software Developer assignment · submission deadline: 12 July 2026