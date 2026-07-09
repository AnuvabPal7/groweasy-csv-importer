# GrowEasy AI CSV Importer

An AI-powered CSV importer that intelligently maps arbitrary CSV formats into GrowEasy CRM fields. Built for the GrowEasy Software Developer assignment.

## Features

- **Drag & drop + file picker** CSV upload (max 5MB)
- **Client-side preview** with sticky headers, horizontal/vertical scroll
- **Confirm before AI processing** — no backend call until user confirms
- **AI field mapping** via Groq (Llama 3) — handles Facebook exports, Google Ads, Excel, real estate CRMs, and arbitrary/messy layouts
- **Batch processing** with retry mechanism for failed AI batches
- **Enum normalization** — coerces AI-returned status/source text (e.g. "Meridian Tower Ads") into exact CRM enum values instead of failing validation
- **Contact-info safety net** — cross-checks AI-issued skips against raw row data so a row with a real email/phone isn't wrongly dropped
- **Results dashboard** showing imported/skipped counts and records, with per-row skip reasons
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
git clone <your-repo-url>
cd groweasy-csv-importer

# Backend
cd backend
cp .env.example .env
# Edit .env and add your GROQ_API_KEY
npm install

# Frontend
cd ../frontend
cp .env.example .env.local
npm install
```

### 2. Configure environment

**backend/.env**
```
PORT=4000
GROQ_API_KEY=gsk-your-key-here
GROQ_MODEL=llama-3.1-8b-instant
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
- `groweasy_standard.csv` — Standard GrowEasy format
- `facebook_leads.csv` — Facebook Lead Ads export format
- `google_ads.csv` — Google Ads lead format
- `messy_spreadsheet.csv` — Manually created messy data

## AI Mapping Rules

The AI follows GrowEasy CRM rules:
- **crm_status:** `GOOD_LEAD_FOLLOW_UP`, `DID_NOT_CONNECT`, `BAD_LEAD`, `SALE_DONE`
- **data_source:** `leads_on_demand`, `meridian_tower`, `eden_park`, `varah_swamy`, `sarjapur_plots`
- Skips records with no email AND no mobile (verified against raw row data, not just the AI's own judgment)
- Multiple emails/phones → first used, rest in `crm_note`

## Tests

```bash
cd backend && npm test
```

## Position Applied For

Software Developer Intern

## Author

Anuvab Pal · Built for the GrowEasy Software Developer assignment · submission deadline: 12 July 2026