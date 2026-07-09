import { Router, type Request, type Response } from "express";
import multer from "multer";
import { AiExtractor, processBatches } from "../services/aiExtractor.js";
import { parseCsvBuffer } from "../services/csvParser.js";
import type { CrmRecord, ImportResult, SkippedRecord } from "../types/crm.js";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype === "text/csv" || file.originalname.toLowerCase().endsWith(".csv")) {
      cb(null, true);
    } else {
      cb(new Error("Only CSV files are allowed"));
    }
  },
});

export const importRouter = Router();

importRouter.post("/", upload.single("file"), async (req: Request, res: Response) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: "No CSV file uploaded. Use field name 'file'." });
      return;
    }

    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) {
      res.status(500).json({ error: "GROQ_API_KEY is not configured on the server." });
      return;
    }
    const model = process.env.GROQ_MODEL ?? "llama-3.1-8b-instant";
    const batchSize = Number(process.env.BATCH_SIZE ?? 10);
    const maxRetries = Number(process.env.MAX_RETRIES ?? 3);

    const { headers, rows } = parseCsvBuffer(req.file.buffer);

    if (headers.length === 0) {
      res.status(400).json({ error: "CSV file has no headers." });
      return;
    }

    if (rows.length === 0) {
      res.status(400).json({ error: "CSV file contains headers but no data rows." });
      return;
    }

    const extractor = new AiExtractor(apiKey, model, maxRetries);
    const extractionResults = await processBatches(extractor, headers, rows, batchSize);

    const imported: CrmRecord[] = [];
    const skipped: SkippedRecord[] = [];
    const rowMap = new Map(rows.map((r) => [r.rowIndex, r.data]));

    for (const result of extractionResults) {
      if (result.record) {
        imported.push(result.record);
      } else {
        skipped.push({
          rowIndex: result.rowIndex,
          rawData: rowMap.get(result.rowIndex) ?? {},
          reason: result.skipReason ?? "Could not extract valid CRM record",
        });
      }
    }

    const response: ImportResult = {
      imported,
      skipped,
      totalImported: imported.length,
      totalSkipped: skipped.length,
      totalProcessed: rows.length,
    };

    res.json(response);
  } catch (error) {
    console.error("Import error:", error);
    const message = error instanceof Error ? error.message : "Unknown error during import";
    res.status(500).json({ error: message });
  }
});