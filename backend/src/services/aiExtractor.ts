import OpenAI from "openai";
import { z } from "zod";
import {
  buildExtractionUserPrompt,
  EXTRACTION_SYSTEM_PROMPT,
} from "../prompts/extractionPrompt.js";
import { CrmRecordSchema, type CrmRecord, type RawCsvRow } from "../types/crm.js";
import { hasContactInfo } from "./csvParser.js";

const BatchResponseSchema = z.object({
  records: z.array(
    z.object({
      rowIndex: z.number(),
      record: CrmRecordSchema.nullable(),
      skipReason: z.string().optional(),
    })
  ),
});

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ---------------------------------------------------------------------------
// Enum normalization
// ---------------------------------------------------------------------------

const CRM_STATUS_VALUES = ["GOOD_LEAD_FOLLOW_UP", "DID_NOT_CONNECT", "BAD_LEAD", "SALE_DONE"] as const;
const DATA_SOURCE_VALUES = ["leads_on_demand", "meridian_tower", "eden_park", "varah_swamy", "sarjapur_plots"] as const;

function normalizeStatus(value: unknown): string {
  const raw = String(value ?? "").trim();
  if (!raw) return "";

  const upper = raw.toUpperCase().replace(/[\s-]+/g, "_");
  if ((CRM_STATUS_VALUES as readonly string[]).includes(upper)) return upper;

  const hay = raw.toLowerCase();
  if (hay.includes("sale") || hay.includes("done") || hay.includes("closed")) return "SALE_DONE";
  if (hay.includes("bad")) return "BAD_LEAD";
  if (hay.includes("not connect") || hay.includes("not dialed") || hay.includes("no answer")) return "DID_NOT_CONNECT";
  if (hay.includes("good") || hay.includes("follow")) return "GOOD_LEAD_FOLLOW_UP";
  return "";
}

function normalizeSource(value: unknown): string {
  const raw = String(value ?? "").trim().toLowerCase();
  if (!raw) return "";
  if ((DATA_SOURCE_VALUES as readonly string[]).includes(raw)) return raw;

  if (raw.includes("meridian")) return "meridian_tower";
  if (raw.includes("eden")) return "eden_park";
  if (raw.includes("varah")) return "varah_swamy";
  if (raw.includes("sarjapur")) return "sarjapur_plots";
  if (raw.includes("demand") || raw.includes("generic")) return "leads_on_demand";
  return "";
}

// ---------------------------------------------------------------------------
// Raw-row contact detection helpers
//
// Rows coming out of the CSV parser here are shaped like
// { rowIndex: number, data: RawCsvRow } - the actual CSV columns live under
// `.data`, not flat on the row object. getRowColumns() unwraps that (and
// falls back to treating the row as already-flat, defensively).
//
// IMPORTANT: value-only digit matching produces false positives on columns
// like "id", "gclid", "click id" etc - a 9-digit lead ID looks exactly like
// a phone number to a plain regex. We exclude any column whose HEADER NAME
// looks ID-like before ever testing its value, so a lead ID never gets
// mistaken for a phone number and fabricated into an imported record.
// ---------------------------------------------------------------------------

const ID_LIKE_KEY_PATTERN = /(^|[\s_-])(id|gclid|uuid|guid|click[\s_-]?id|lead[\s_-]?id|record[\s_-]?id)([\s_-]|$)/i;

function isIdLikeKey(key: string): boolean {
  return ID_LIKE_KEY_PATTERN.test(key);
}

function looksLikeEmail(value: unknown): boolean {
  const str = String(value ?? "");
  return /[^\s@]+@[^\s@]+\.[^\s@]+/.test(str);
}

function looksLikePhone(value: unknown): boolean {
  const str = String(value ?? "");
  const digits = str.replace(/\D/g, "");
  // Real phone numbers max out at 15 digits (E.164). Longer digit runs are
  // almost always timestamps, IDs, or other non-phone data with punctuation
  // stripped out (e.g. "2026-06-16T14:20:00+0530" -> 18 digits).
  return digits.length >= 7 && digits.length <= 15;
}

function getRowColumns(rawRow: unknown): Record<string, unknown> {
  if (rawRow && typeof rawRow === "object" && "data" in rawRow) {
    const data = (rawRow as { data?: unknown }).data;
    if (data && typeof data === "object") return data as Record<string, unknown>;
  }
  return (rawRow as Record<string, unknown>) ?? {};
}

function rawRowHasContactInfo(rawRow: unknown): boolean {
  const columns = getRowColumns(rawRow);
  return Object.entries(columns).some(
    ([key, v]) =>
      !isIdLikeKey(key) &&
      v !== null &&
      v !== undefined &&
      v !== "" &&
      (looksLikeEmail(v) || looksLikePhone(v))
  );
}

function extractEmailFromRow(rawRow: unknown): string {
  const columns = getRowColumns(rawRow);
  for (const [key, v] of Object.entries(columns)) {
    if (isIdLikeKey(key)) continue;
    const str = String(v ?? "").trim();
    if (looksLikeEmail(str)) return str;
  }
  return "";
}

function extractPhoneFromRow(rawRow: unknown): string {
  const columns = getRowColumns(rawRow);
  for (const [key, v] of Object.entries(columns)) {
    if (isIdLikeKey(key)) continue;
    const str = String(v ?? "");
    if (looksLikePhone(str)) return str.replace(/\D/g, "");
  }
  return "";
}

export class AiExtractor {
  private client: OpenAI;
  private model: string;
  private maxRetries: number;

  constructor(apiKey: string, model: string, maxRetries = 3) {
    this.client = new OpenAI({
      apiKey,
      baseURL: "https://api.groq.com/openai/v1",
    });
    this.model = model;
    this.maxRetries = maxRetries;
  }

  async extractBatch(
    headers: string[],
    batch: RawCsvRow[]
  ): Promise<Array<{ rowIndex: number; record: CrmRecord | null; skipReason?: string }>> {
    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= this.maxRetries; attempt++) {
      try {
        const response = await this.client.chat.completions.create({
          model: this.model,
          temperature: 0.1,
          response_format: { type: "json_object" },
          messages: [
            {
              role: "system",
              content: `${EXTRACTION_SYSTEM_PROMPT}\n\nRespond with a single valid JSON object only.`,
            },
            { role: "user", content: buildExtractionUserPrompt(headers, batch) },
          ],
        });

        const content = response.choices[0]?.message?.content;
        if (!content) {
          throw new Error("Empty response from AI model");
        }

        const rawParsed = JSON.parse(content);

        if (Array.isArray(rawParsed?.records)) {
          for (const item of rawParsed.records) {
            if (item?.record) {
              item.record.crm_status = normalizeStatus(item.record.crm_status);
              item.record.data_source = normalizeSource(item.record.data_source);
            }
          }
        }

        const parsed = BatchResponseSchema.parse(rawParsed);
        return await this.validateAndNormalize(parsed.records, batch);
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));
        if (attempt < this.maxRetries) {
          await sleep(500 * attempt);
        }
      }
    }

    throw new Error(
      `AI extraction failed after ${this.maxRetries} attempts: ${lastError?.message}`
    );
  }

  /**
   * Sends a single row back to the model with an unambiguous, forceful
   * prompt when the batch pass wrongly decided the row has no contact info.
   * Includes explicit status/source definitions (not just the enum list) so
   * a stripped-down single-row prompt doesn't guess worse than the batch
   * prompt did.
   */
  private async forceMapSingleRow(rawRow: unknown): Promise<CrmRecord | null> {
    const columns = getRowColumns(rawRow);

    const prompt = `This single CSV row DEFINITELY contains a usable email address or phone number somewhere in its columns - a previous pass incorrectly concluded it had none. Do not skip it.

Map it into this exact JSON schema (all fields strings, use "" if genuinely unknown):
{
  "created_at": "", "name": "", "email": "", "country_code": "",
  "mobile_without_country_code": "", "company": "", "city": "", "state": "",
  "country": "", "lead_owner": "", "crm_status": "", "crm_note": "",
  "data_source": "", "possession_time": "", "description": ""
}

crm_status - pick exactly one, or "" if nothing maps confidently:
- GOOD_LEAD_FOLLOW_UP: lead is interested / needs a follow-up call (e.g. "Good Lead", "Follow Up", "Interested")
- DID_NOT_CONNECT: agent could not reach the lead (e.g. "Not Dialed", "No Answer", "Not Connected", "Busy", "Did Not Pick Up")
- BAD_LEAD: lead is invalid or not interested (e.g. "Bad Lead", "Not Interested", "Do Not Contact", "Invalid")
- SALE_DONE: deal has closed (e.g. "Sale Done", "Closed Won", "Token Received", "Deal Closed")

data_source must be one of: ${JSON.stringify(DATA_SOURCE_VALUES)}, or "" if nothing maps confidently.

You MUST populate "email" or "mobile_without_country_code" from whatever
contact value is present in the row below - do not leave both blank.

Row data:
${JSON.stringify(columns)}

Respond with ONLY the JSON object. No markdown, no commentary, no code fences.`;

    try {
      const response = await this.client.chat.completions.create({
        model: this.model,
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content: "You are a precise data-mapping engine for GrowEasy CRM. Respond with valid JSON only.",
          },
          { role: "user", content: prompt },
        ],
      });

      const content = response.choices[0]?.message?.content;
      if (!content) return null;

      const rawRecord = JSON.parse(content) as Record<string, unknown>;
      rawRecord.crm_status = normalizeStatus(rawRecord.crm_status);
      rawRecord.data_source = normalizeSource(rawRecord.data_source);

      const record = CrmRecordSchema.parse(rawRecord);

      if (!record.email) {
        const fallbackEmail = extractEmailFromRow(rawRow);
        if (fallbackEmail) record.email = fallbackEmail;
      }
      if (!record.mobile_without_country_code) {
        const fallbackPhone = extractPhoneFromRow(rawRow);
        if (fallbackPhone) record.mobile_without_country_code = fallbackPhone;
      }

      if (!hasContactInfo(record)) return null;

      if (record.created_at) {
        const date = new Date(record.created_at);
        if (Number.isNaN(date.getTime())) record.created_at = "";
      }

      return record;
    } catch {
      return null;
    }
  }

  private async validateAndNormalize(
    results: Array<{ rowIndex: number; record: CrmRecord | null; skipReason?: string }>,
    batch: RawCsvRow[]
  ): Promise<Array<{ rowIndex: number; record: CrmRecord | null; skipReason?: string }>> {
    const batchMap = new Map(batch.map((r) => [r.rowIndex, r]));

    return Promise.all(
      results.map(async (item) => {
        const rawRow = batchMap.get(item.rowIndex);

        if (!rawRow) {
          return {
            rowIndex: item.rowIndex,
            record: null,
            skipReason: "Row index not found in batch",
          };
        }

        if (!item.record) {
          if (rawRowHasContactInfo(rawRow)) {
            const recovered = await this.forceMapSingleRow(rawRow);

            if (recovered) {
              return { rowIndex: item.rowIndex, record: recovered, skipReason: undefined };
            }

            return {
              rowIndex: item.rowIndex,
              record: null,
              skipReason: `AI flagged this as no-contact and a forced retry still could not extract a usable record, despite raw data appearing to contain an email/phone. Original AI reason: "${
                item.skipReason ?? "none given"
              }". Flagged for manual review.`,
            };
          }

          return {
            rowIndex: item.rowIndex,
            record: null,
            skipReason: item.skipReason ?? "Missing email and mobile number",
          };
        }

        const record = CrmRecordSchema.parse(item.record);

        if (!hasContactInfo(record)) {
          if (!record.email) {
            const fallbackEmail = extractEmailFromRow(rawRow);
            if (fallbackEmail) record.email = fallbackEmail;
          }
          if (!record.mobile_without_country_code) {
            const fallbackPhone = extractPhoneFromRow(rawRow);
            if (fallbackPhone) record.mobile_without_country_code = fallbackPhone;
          }
        }

        if (!hasContactInfo(record)) {
          if (rawRowHasContactInfo(rawRow)) {
            const recovered = await this.forceMapSingleRow(rawRow);
            if (recovered) {
              return { rowIndex: item.rowIndex, record: recovered, skipReason: undefined };
            }
          }

          return {
            rowIndex: item.rowIndex,
            record: null,
            skipReason: "Record must contain email or mobile number",
          };
        }

        if (record.created_at) {
          const date = new Date(record.created_at);
          if (Number.isNaN(date.getTime())) {
            record.created_at = "";
          }
        }

        return { rowIndex: item.rowIndex, record, skipReason: undefined };
      })
    );
  }
}

// How many batches are allowed to be in-flight to the AI model at once.
// Sequential (concurrency = 1) is safe but slow on large files. Unbounded
// parallel risks tripping Groq's per-account rate limits. A small fixed
// window is the practical middle ground.
const DEFAULT_CONCURRENCY = 3;

export async function processBatches(
  extractor: AiExtractor,
  headers: string[],
  rows: RawCsvRow[],
  batchSize: number,
  onProgress?: (processed: number, total: number) => void,
  concurrency = DEFAULT_CONCURRENCY
): Promise<Array<{ rowIndex: number; record: CrmRecord | null; skipReason?: string }>> {
  const batches: RawCsvRow[][] = [];
  for (let i = 0; i < rows.length; i += batchSize) {
    batches.push(rows.slice(i, i + batchSize));
  }

  const resultsByBatch: Array<Array<{ rowIndex: number; record: CrmRecord | null; skipReason?: string }>> =
    new Array(batches.length);

  let nextBatchIndex = 0;
  let processedRows = 0;

  // Bounded worker pool: `concurrency` workers pull the next unclaimed
  // batch until none remain, instead of firing all batches at once.
  async function worker(): Promise<void> {
    while (true) {
      const currentIndex = nextBatchIndex++;
      if (currentIndex >= batches.length) return;

      const batch = batches[currentIndex];
      const batchResults = await extractor.extractBatch(headers, batch);
      resultsByBatch[currentIndex] = batchResults;

      processedRows += batch.length;
      onProgress?.(Math.min(processedRows, rows.length), rows.length);
    }
  }

  const workerCount = Math.min(concurrency, batches.length) || 1;
  await Promise.all(Array.from({ length: workerCount }, () => worker()));

  return resultsByBatch.flat();
}