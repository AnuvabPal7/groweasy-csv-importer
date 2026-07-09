"use client";

interface DataTableProps {
  headers: string[];
  rows: Record<string, string>[];
  maxHeight?: string;
  stickyHeader?: boolean;
}

export function DataTable({
  headers,
  rows,
  maxHeight = "320px",
  stickyHeader = true,
}: DataTableProps) {
  if (headers.length === 0) {
    return (
      <div className="rounded-xl border border-[var(--border)] p-8 text-center text-sm text-[var(--muted)]">
        No data to display
      </div>
    );
  }

  return (
    <div
      className="overflow-auto rounded-xl border border-[var(--border)] bg-[var(--card)]"
      style={{ maxHeight }}
    >
      <table className="min-w-full text-left text-sm">
        <thead
          className={`bg-gray-50 text-xs uppercase tracking-wide text-[var(--muted)] dark:bg-gray-900/60 ${
            stickyHeader ? "sticky top-0 z-10" : ""
          }`}
        >
          <tr>
            {headers.map((header) => (
              <th
                key={header}
                className="whitespace-nowrap border-b border-[var(--border)] px-4 py-3 font-semibold"
              >
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIndex) => (
            <tr
              key={rowIndex}
              className="border-b border-[var(--border)] last:border-0 hover:bg-[var(--background)]/60"
            >
              {headers.map((header) => (
                <td key={header} className="whitespace-nowrap px-4 py-3 text-[var(--foreground)]">
                  {row[header] || "—"}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
