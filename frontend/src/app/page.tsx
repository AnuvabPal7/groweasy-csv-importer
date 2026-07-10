"use client";

import { useEffect, useState } from "react";
import { Upload, Search, RefreshCw, MoreHorizontal } from "lucide-react";
import { Sidebar } from "@/components/Sidebar";
import { ImportModal } from "@/components/ImportModal";
import { formatDate } from "@/lib/csv";
import type { CrmRecord, ImportResult } from "@/types/crm";
import { STATUS_COLORS, STATUS_LABELS } from "@/types/crm";

const PAGE_SIZE = 10;

export default function HomePage() {
  const [darkMode, setDarkMode] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [leads, setLeads] = useState<CrmRecord[]>([]);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
  }, [darkMode]);

  const handleImportComplete = (result: ImportResult) => {
    setLeads((prev) => [...result.imported, ...prev]);
    // Reset how many rows are shown whenever a new import lands, so newly
    // imported leads (prepended to the top) are always visible right away.
    setVisibleCount(PAGE_SIZE);
  };

  const tableHeaders = [
    "LEAD NAME",
    "EMAIL",
    "CONTACT",
    "DATE CREATED",
    "COMPANY",
    "STATUS",
    "ACTIONS",
  ];

  const tableRows = leads.map((lead) => ({
    "LEAD NAME": lead.name || "—",
    EMAIL: lead.email || "—",
    CONTACT: lead.country_code
      ? `${lead.country_code}${lead.mobile_without_country_code}`
      : lead.mobile_without_country_code || "—",
    "DATE CREATED": formatDate(lead.created_at),
    COMPANY: lead.company || "—",
    STATUS: lead.crm_status
      ? STATUS_LABELS[lead.crm_status] ?? lead.crm_status
      : "—",
    ACTIONS: "More >",
  }));

  const visibleLeads = leads.slice(0, visibleCount);
  const hasMore = leads.length > visibleCount;

  return (
    <div className="flex min-h-screen">
      <Sidebar darkMode={darkMode} onToggleDarkMode={() => setDarkMode((d) => !d)} />

      <main className="flex flex-1 flex-col overflow-hidden">
        <header className="border-b border-[var(--border)] bg-[var(--card)] px-8 py-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">Manage Your Leads</h1>
              <p className="mt-1 text-sm text-[var(--muted)]">
                Monitor lead status, assign tasks, and close deals faster.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2.5 text-sm font-medium text-white hover:bg-[var(--accent-hover)]"
            >
              <Upload className="h-4 w-4" />
              Import CSV
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-auto p-8">
          <div className="mb-4 flex items-center gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" />
              <input
                type="text"
                placeholder="Search leads..."
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--card)] py-2.5 pl-10 pr-4 text-sm outline-none focus:border-[var(--accent)]"
              />
            </div>
            <button
              type="button"
              className="rounded-lg border border-[var(--border)] p-2.5 hover:bg-[var(--background)]"
              aria-label="Refresh"
            >
              <RefreshCw className="h-4 w-4 text-[var(--muted)]" />
            </button>
          </div>

          {leads.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border)] bg-[var(--card)] py-20 text-center">
              <Upload className="h-10 w-10 text-[var(--muted)]" />
              <h2 className="mt-4 text-lg font-medium">No leads imported yet</h2>
              <p className="mt-2 max-w-sm text-sm text-[var(--muted)]">
                Upload any CSV format — Facebook exports, Google Ads, Excel sheets, or
                custom spreadsheets. AI will map fields automatically.
              </p>
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[var(--accent)] px-5 py-2.5 text-sm font-medium text-white hover:bg-[var(--accent-hover)]"
              >
                <Upload className="h-4 w-4" />
                Import Leads via CSV
              </button>
            </div>
          ) : (
            <>
              <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--card)]">
                <table className="min-w-full text-left text-sm">
                  <thead className="sticky top-0 z-10 bg-gray-50 text-xs uppercase tracking-wide text-[var(--muted)] dark:bg-gray-900/60">
                    <tr>
                      {tableHeaders.map((h) => (
                        <th
                          key={h}
                          className="whitespace-nowrap border-b border-[var(--border)] px-4 py-3 font-semibold"
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {visibleLeads.map((lead, i) => (
                      <tr
                        key={i}
                        className="border-b border-[var(--border)] last:border-0 hover:bg-[var(--background)]/50"
                      >
                        <td className="whitespace-nowrap px-4 py-3 font-medium">
                          {lead.name || "—"}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-[var(--muted)]">
                          {lead.email || "—"}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          {lead.country_code
                            ? `${lead.country_code}${lead.mobile_without_country_code}`
                            : lead.mobile_without_country_code || "—"}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-[var(--muted)]">
                          {formatDate(lead.created_at)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">{lead.company || "—"}</td>
                        <td className="whitespace-nowrap px-4 py-3">
                          {lead.crm_status ? (
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                                STATUS_COLORS[lead.crm_status] ??
                                "bg-gray-100 text-gray-700"
                              }`}
                            >
                              {STATUS_LABELS[lead.crm_status] ?? lead.crm_status}
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <button
                            type="button"
                            className="inline-flex items-center gap-1 text-sm text-[var(--muted)] hover:text-[var(--foreground)]"
                          >
                            More
                            <MoreHorizontal className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {hasMore && (
                <div className="mt-4 text-center">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                    className="rounded-lg border border-[var(--border)] px-6 py-2 text-sm font-medium hover:bg-[var(--background)]"
                  >
                    Load more ({leads.length - visibleCount} remaining)
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </main>

      <ImportModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onImportComplete={handleImportComplete}
      />
    </div>
  );
}