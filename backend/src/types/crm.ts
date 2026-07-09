import { z } from "zod";

export const CRM_STATUSES = [
  "GOOD_LEAD_FOLLOW_UP",
  "DID_NOT_CONNECT",
  "BAD_LEAD",
  "SALE_DONE",
] as const;

export const DATA_SOURCES = [
  "leads_on_demand",
  "meridian_tower",
  "eden_park",
  "varah_swamy",
  "sarjapur_plots",
] as const;

export const CrmStatusSchema = z.enum(CRM_STATUSES);
export const DataSourceSchema = z.enum(DATA_SOURCES);

export const CrmRecordSchema = z.object({
  created_at: z.string().optional().default(""),
  name: z.string().optional().default(""),
  email: z.string().optional().default(""),
  country_code: z.string().optional().default(""),
  mobile_without_country_code: z.string().optional().default(""),
  company: z.string().optional().default(""),
  city: z.string().optional().default(""),
  state: z.string().optional().default(""),
  country: z.string().optional().default(""),
  lead_owner: z.string().optional().default(""),
  crm_status: z.union([CrmStatusSchema, z.literal("")]).optional().default(""),
  crm_note: z.string().optional().default(""),
  data_source: z.union([DataSourceSchema, z.literal("")]).optional().default(""),
  possession_time: z.string().optional().default(""),
  description: z.string().optional().default(""),
});

export type CrmRecord = z.infer<typeof CrmRecordSchema>;

export interface SkippedRecord {
  rowIndex: number;
  rawData: Record<string, string>;
  reason: string;
}

export interface ImportResult {
  imported: CrmRecord[];
  skipped: SkippedRecord[];
  totalImported: number;
  totalSkipped: number;
  totalProcessed: number;
}

export interface RawCsvRow {
  rowIndex: number;
  data: Record<string, string>;
}

export interface BatchExtractionResult {
  records: Array<{ rowIndex: number; record: CrmRecord | null; skipReason?: string }>;
}
