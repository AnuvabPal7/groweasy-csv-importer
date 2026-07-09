import { parse } from "csv-parse/sync";
import type { RawCsvRow } from "../types/crm.js";

export function parseCsvBuffer(buffer: Buffer): {
  headers: string[];
  rows: RawCsvRow[];
} {
  const text = buffer.toString("utf-8").replace(/^\uFEFF/, "");

  const records = parse(text, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
    relax_column_count: true,
    relax_quotes: true,
  }) as Record<string, string>[];

  if (records.length === 0) {
    const headerOnly = parse(text, {
      to_line: 1,
      skip_empty_lines: true,
      trim: true,
    }) as string[][];

    const headers = (headerOnly[0] ?? []).map((h) => h.trim());
    return { headers, rows: [] };
  }

  const headers = Object.keys(records[0]);
  const rows: RawCsvRow[] = records.map((data, index) => ({
    rowIndex: index,
    data: Object.fromEntries(
      Object.entries(data).map(([key, value]) => [key, String(value ?? "").trim()])
    ),
  }));

  return { headers, rows };
}

export function hasContactInfo(record: {
  email?: string;
  mobile_without_country_code?: string;
  country_code?: string;
}): boolean {
  const email = (record.email ?? "").trim();
  const mobile = (record.mobile_without_country_code ?? "").replace(/\D/g, "");
  const fullPhone = `${record.country_code ?? ""}${mobile}`.replace(/\D/g, "");

  return Boolean(email) || mobile.length >= 6 || fullPhone.length >= 8;
}
