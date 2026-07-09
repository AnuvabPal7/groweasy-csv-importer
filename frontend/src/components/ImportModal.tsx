"use client";

import { useCallback, useRef, useState } from "react";
import {
  X,
  Upload,
  FileSpreadsheet,
  Download,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { DataTable } from "./DataTable";
import { ImportResults } from "./ImportResults";
import { importCsv } from "@/lib/api";
import {
  downloadSampleCsv,
  formatFileSize,
  parseCsvFile,
  validateCsvFile,
} from "@/lib/csv";
import type { ImportResult, ImportStep, ParsedCsv } from "@/types/crm";

interface ImportModalProps {
  open: boolean;
  onClose: () => void;
  onImportComplete?: (result: ImportResult) => void;
}

export function ImportModal({ open, onClose, onImportComplete }: ImportModalProps) {
  const [step, setStep] = useState<ImportStep>("upload");
  const [file, setFile] = useState<File | null>(null);
  const [parsed, setParsed] = useState<ParsedCsv | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const reset = useCallback(() => {
    setStep("upload");
    setFile(null);
    setParsed(null);
    setResult(null);
    setError(null);
    setDragActive(false);
  }, []);

  const handleClose = () => {
    reset();
    onClose();
  };

  const processFile = async (selected: File) => {
    setError(null);
    const validationError = validateCsvFile(selected);
    if (validationError) {
      setError(validationError);
      return;
    }

    try {
      const parsedCsv = await parseCsvFile(selected);
      setFile(selected);
      setParsed(parsedCsv);
      setStep("preview");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to parse CSV");
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    const dropped = e.dataTransfer.files[0];
    if (dropped) void processFile(dropped);
  };

  const handleConfirmImport = async () => {
    if (!file) return;
    setStep("processing");
    setError(null);

    try {
      const importResult = await importCsv(file);
      setResult(importResult);
      setStep("results");
      onImportComplete?.(importResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Import failed");
      setStep("preview");
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
      <div className="relative flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-[var(--card)] shadow-2xl">
        <button
          type="button"
          onClick={handleClose}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-[var(--muted)] hover:bg-[var(--background)]"
          aria-label="Close"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="overflow-y-auto p-6 sm:p-8">
          {step === "upload" && (
            <>
              <h2 className="text-xl font-semibold">Import Leads via CSV</h2>
              <p className="mt-1 text-sm text-[var(--muted)]">
                Upload a CSV file to bulk import leads into your system.
              </p>

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={handleDrop}
                onClick={() => inputRef.current?.click()}
                className={`mt-6 cursor-pointer rounded-xl border-2 border-dashed px-6 py-12 text-center transition-colors ${
                  dragActive
                    ? "border-[var(--accent)] bg-orange-50 dark:bg-orange-950/20"
                    : "border-[var(--border)] hover:border-[var(--accent)]/50"
                }`}
              >
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--background)]">
                  <Upload className="h-6 w-6 text-[var(--muted)]" />
                </div>
                <p className="mt-4 text-sm font-medium">
                  Drop your CSV file here or click to browse files
                </p>
                <p className="mt-1 text-xs text-[var(--muted)]">
                  Supported file: .csv (max 5MB)
                </p>
                <input
                  ref={inputRef}
                  type="file"
                  accept=".csv,text/csv"
                  className="hidden"
                  onChange={(e) => {
                    const selected = e.target.files?.[0];
                    if (selected) void processFile(selected);
                  }}
                />
              </div>

              <p className="mt-4 text-xs leading-relaxed text-[var(--muted)]">
                Required headers: created_at, name, email, country_code,
                mobile_without_country_code, company, city, state, country, lead_owner,
                crm_status, crm_note. Template includes default + custom CRM fields to
                reduce upload errors.
              </p>

              <button
                type="button"
                onClick={downloadSampleCsv}
                className="mt-4 inline-flex items-center gap-2 rounded-lg border border-[var(--border)] px-4 py-2 text-sm font-medium hover:bg-[var(--background)]"
              >
                <Download className="h-4 w-4" />
                Download Sample CSV Template
              </button>
            </>
          )}

          {step === "preview" && parsed && file && (
            <>
              <div className="flex items-start gap-3">
                <div className="rounded-lg bg-orange-50 p-2 dark:bg-orange-950/30">
                  <FileSpreadsheet className="h-6 w-6 text-[var(--accent)]" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold">{parsed.fileName}</h2>
                  <p className="text-sm text-[var(--muted)]">{formatFileSize(parsed.fileSize)}</p>
                </div>
              </div>

              <p className="mt-4 text-sm text-[var(--muted)]">
                Preview of {parsed.rows.length} row(s). Confirm to start AI extraction.
              </p>

              <div className="mt-4">
                <DataTable
                  headers={parsed.headers}
                  rows={parsed.rows.slice(0, 50)}
                  maxHeight="280px"
                />
                {parsed.rows.length > 50 && (
                  <p className="mt-2 text-xs text-[var(--muted)]">
                    Showing first 50 of {parsed.rows.length} rows
                  </p>
                )}
              </div>
            </>
          )}

          {step === "processing" && (
            <div className="flex flex-col items-center py-16 text-center">
              <Loader2 className="h-10 w-10 animate-spin text-[var(--accent)]" />
              <h2 className="mt-4 text-lg font-semibold">Processing with AI</h2>
              <p className="mt-2 max-w-sm text-sm text-[var(--muted)]">
                Mapping columns and extracting CRM fields. This may take a moment for
                larger files.
              </p>
              <div className="mt-6 h-2 w-full max-w-xs overflow-hidden rounded-full bg-[var(--border)]">
                <div className="h-full w-2/3 animate-pulse rounded-full bg-[var(--accent)]" />
              </div>
            </div>
          )}

          {step === "results" && result && (
            <ImportResults result={result} />
          )}

          {error && (
            <div className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              {error}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-[var(--border)] px-6 py-4">
          <button
            type="button"
            onClick={handleClose}
            className="rounded-lg border border-[var(--border)] px-5 py-2.5 text-sm font-medium hover:bg-[var(--background)]"
          >
            {step === "results" ? "Close" : "Cancel"}
          </button>

          {step === "preview" && (
            <button
              type="button"
              onClick={() => void handleConfirmImport()}
              className="rounded-lg bg-[var(--accent)] px-5 py-2.5 text-sm font-medium text-white hover:bg-[var(--accent-hover)]"
            >
              Confirm Import
            </button>
          )}

          {step === "upload" && (
            <button
              type="button"
              disabled
              className="cursor-not-allowed rounded-lg bg-[var(--accent)]/50 px-5 py-2.5 text-sm font-medium text-white"
            >
              Upload File
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
