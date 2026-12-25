"use client";

import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState, ErrorState, Spinner } from "@/components/ui/states";
import { useApi } from "@/lib/client-api";
import { formatDateTime } from "@/lib/dates";
import type { NoticeItem } from "./types";

export default function NoticeList() {
  const { data, error, loading, reload } = useApi<{ notices: NoticeItem[] }>(
    "/api/student/notices",
  );

  return (
    <>
      <PageHeader
        title="Notices"
        description="Announcements for the college and your department."
      />

      {error && <ErrorState message={error} onRetry={reload} />}
      {loading && !data && <Spinner label="Loading notices..." />}

      {data &&
        (data.notices.length === 0 ? (
          <Card>
            <EmptyState
              title="No notices yet"
              message="New announcements will appear here."
            />
          </Card>
        ) : (
          <ul className="space-y-4">
            {data.notices.map((notice) => (
              <li key={notice.id}>
                <Card>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={notice.departmentCode ? "brand" : "sky"}>
                      {notice.departmentCode ?? "Whole college"}
                    </Badge>
                    <p className="text-xs text-slate-500">
                      {formatDateTime(notice.createdAt)}
                      {notice.authorName && ` · ${notice.authorName}`}
                    </p>
                  </div>
                  <h2 className="mt-3 break-words text-base font-semibold text-slate-900">
                    {notice.title}
                  </h2>
                  <p className="mt-2 whitespace-pre-line break-words text-sm text-slate-600">
                    {notice.body}
                  </p>
                </Card>
              </li>
            ))}
          </ul>
        ))}
    </>
  );
}
