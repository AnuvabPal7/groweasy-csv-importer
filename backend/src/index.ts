import cors from "cors";
import dotenv from "dotenv";
import express from "express";
import { importRouter } from "./routes/import.js";

dotenv.config();

const app = express();
const port = Number(process.env.PORT ?? 4000);
const corsOrigin = process.env.CORS_ORIGIN ?? "http://localhost:3000";

app.use(
  cors({
    origin: corsOrigin.split(",").map((o) => o.trim()),
  })
);

app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "groweasy-csv-importer-backend" });
});

app.use("/api/import", importRouter);

app.use(
  (
    err: Error & { code?: string },
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction
  ) => {
    if (err.code === "LIMIT_FILE_SIZE") {
      res.status(400).json({ error: "File too large. Maximum size is 5MB." });
      return;
    }
    console.error("Unhandled error:", err);
    res.status(500).json({ error: err.message || "Internal server error" });
  }
);

app.listen(port, () => {
  console.log(`Backend running on http://localhost:${port}`);
});
