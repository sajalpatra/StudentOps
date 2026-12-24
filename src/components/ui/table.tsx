// A normal table on wide screens; on phones each row becomes a small card.
// The rows are rendered only once, so inputs inside cells are safe.

import type { ReactNode } from "react";
import { EmptyState } from "@/components/ui/states";

export type Column<T> = {
  header: string;
  cell: (row: T) => ReactNode;
};

export function Table<T>({
  caption,
  columns,
  rows,
  rowKey,
  empty = <EmptyState title="Nothing to show yet" />,
}: {
  /** Read by screen readers only. */
  caption: string;
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  empty?: ReactNode;
}) {
  if (rows.length === 0) return <>{empty}</>;

  return (
    <div className="overflow-x-auto">
      <table className="block w-full text-left text-sm md:table">
        <caption className="sr-only">{caption}</caption>
        <thead className="hidden md:table-header-group">
          <tr className="border-b border-slate-200">
            {columns.map((column) => (
              <th
                key={column.header}
                scope="col"
                className="px-3 py-3 text-xs font-bold uppercase tracking-wide text-slate-500"
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="block space-y-3 md:table-row-group">
          {rows.map((row) => (
            <tr
              key={rowKey(row)}
              className="block rounded-xl border border-slate-200 p-3 md:table-row md:rounded-none md:border-x-0 md:border-t-0 md:border-slate-100 md:p-0 md:hover:bg-slate-50/60"
            >
              {columns.map((column) => (
                <td
                  key={column.header}
                  className="flex items-center justify-between gap-4 py-1.5 text-slate-700 md:table-cell md:px-3 md:py-3"
                >
                  <span className="text-xs font-semibold text-slate-500 md:hidden">
                    {column.header}
                  </span>
                  <div className="min-w-0 break-words text-right md:text-left">
                    {column.cell(row)}
                  </div>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
