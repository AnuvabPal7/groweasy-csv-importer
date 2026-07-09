"use client";

import { DataTable } from "./DataTable";
import { formatDate } from "@/lib/csv";
import type { ImportResult } from "@/types/crm";
import { STATUS_COLORS, STATUS_LABELS } from "@/types/crm";

interface ImportResultsProps {
  result: ImportResult;
}

export function ImportResults({ result }: ImportResultsProps) {
  const importedHeaders = [
    "NAME",
    "EMAIL",
    "CONTACT",
    "DATE CREATED",
    "COMPANY",
    "STATUS",
    "NOTE",
  ];

  const importedRows = result.imported.map((record) => ({
    NAME: record.name || "—",
    EMAIL: record.email || "—",
    CONTACT: record.country_code
      ? `${record.country_code}${record.mobile_without_country_code}`
      : record.mobile_without_country_code || "—",
    "DATE CREATED": formatDate(record.created_at),
    COMPANY: record.company || "—",
    STATUS: record.crm_status
      ? STATUS_LABELS[record.crm_status] ?? record.crm_status
      : "—",
    NOTE: record.crm_note || "—",
  }));

  const skippedHeaders = ["ROW", "REASON", ...Object.keys(result.skipped[0]?.rawData ?? { DATA: "" })];
  const skippedRows = result.skipped.map((s) => ({
    ROW: String(s.rowIndex + 1),
    REASON: s.reason,
    ...s.rawData,
  }));

  return (
    <div>
      <h2 className="text-xl font-semibold">Import Complete</h2>
      <p className="mt-1 text-sm text-[var(--muted)]">
        AI extraction finished. Review imported and skipped records below.
      </p>

      <div className="mt-5 grid grid-cols-3 gap-3">
        <StatCard label="Total Processed" value={result.totalProcessed} />
        <StatCard label="Imported" value={result.totalImported} variant="success" />
        <StatCard label="Skipped" value={result.totalSkipped} variant="warning" />
      </div>

      {result.imported.length > 0 && (
        <div className="mt-6">
          <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-[var(--muted)]">
            Successfully Parsed ({result.totalImported})
          </h3>
          <DataTable headers={importedHeaders} rows={importedRows} maxHeight="240px" />
          <div className="mt-3 flex flex-wrap gap-2">
            {result.imported.slice(0, 8).map((r, i) =>
              r.crm_status ? (
                <span
                  key={i}
                  className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                    STATUS_COLORS[r.crm_status] ?? "bg-gray-100 text-gray-700"
                  }`}
                >
                  {STATUS_LABELS[r.crm_status] ?? r.crm_status}
                </span>
              ) : null
            )}
          </div>
        </div>
      )}

      {result.skipped.length > 0 && (
        <div className="mt-6">
          <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-[var(--muted)]">
            Skipped Records ({result.totalSkipped})
          </h3>
          <DataTable
            headers={skippedHeaders.length > 2 ? skippedHeaders : ["ROW", "REASON"]}
            rows={skippedRows}
            maxHeight="180px"
          />
        </div>
      )}
    </div>
  );
}

function StatCard({
  label,
  value,
  variant = "default",
}: {
  label: string;
  value: number;
  variant?: "default" | "success" | "warning";
}) {
  const colors = {
    default: "border-[var(--border)]",
    success: "border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/30",
    warning: "border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/30",
  };

  return (
    <div className={`rounded-xl border px-4 py-3 ${colors[variant]}`}>
      <p className="text-xs text-[var(--muted)]">{label}</p>
      <p className="mt-1 text-2xl font-bold">{value}</p>
    </div>
  );
}
