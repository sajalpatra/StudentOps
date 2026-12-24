import Link from "next/link";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/states";

export type UpcomingItem = {
  id: string;
  title: string;
  detail: string;
  badge?: { label: string; tone: BadgeTone };
};

/** A short preview on the overview page, with a link to the full list. */
export default function UpcomingList({
  title,
  href,
  items,
  emptyText,
}: {
  title: string;
  href: string;
  items: UpcomingItem[];
  emptyText: string;
}) {
  return (
    <Card
      title={title}
      actions={
        <Link
          href={href}
          aria-label={`View all: ${title}`}
          className="text-xs font-semibold text-indigo-700 hover:underline"
        >
          View all
        </Link>
      }
    >
      {items.length === 0 ? (
        <EmptyState title={emptyText} />
      ) : (
        <ul className="divide-y divide-slate-100">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
            >
              <div className="min-w-0">
                <p className="break-words text-sm font-semibold text-slate-800">
                  {item.title}
                </p>
                <p className="mt-1 break-words text-xs text-slate-500">
                  {item.detail}
                </p>
              </div>
              {item.badge && (
                <span className="shrink-0">
                  <Badge tone={item.badge.tone}>{item.badge.label}</Badge>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
