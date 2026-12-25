"use client";

import { useCallback, useRef, useState } from "react";
import AttendanceRoster from "@/components/teacher/attendance-roster";
import SubjectSelect from "@/components/teacher/subject-select";
import type {
  Roster,
  SessionSummary,
  SubjectOption,
} from "@/components/teacher/types";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/field";
import { ConfirmDialog } from "@/components/ui/modal";
import { EmptyState, ErrorState, Spinner } from "@/components/ui/states";
import { Table } from "@/components/ui/table";
import { useApi } from "@/lib/client-api";
import { formatDate, toDateOnly } from "@/lib/dates";

const PERIODS = [1, 2, 3, 4, 5, 6, 7, 8];

export default function AttendanceView({
  subjects,
  initialSubjectId,
  today,
}: {
  subjects: SubjectOption[];
  initialSubjectId: string;
  today: string;
}) {
  const [subjectId, setSubjectId] = useState(initialSubjectId);
  const [date, setDate] = useState(today);
  const [period, setPeriod] = useState("1");
  const [saved, setSaved] = useState("");
  // The change of class waiting until the teacher agrees to lose their marks.
  const [pending, setPending] = useState<(() => void) | null>(null);
  const unsaved = useRef(false);
  const trackUnsaved = useCallback((dirty: boolean) => {
    unsaved.current = dirty;
  }, []);
  // A live refresh of the class would throw away marks not yet saved. Saving
  // over someone else's change is still refused by the server.
  const hasUnsaved = useCallback(() => unsaved.current, []);

  const dateError =
    date === ""
      ? "Choose a date."
      : date > today
        ? "The date cannot be in the future."
        : undefined;

  const roster = useApi<Roster>(
    dateError
      ? null
      : `/api/teacher/attendance?${new URLSearchParams({ subjectId, date, period })}`,
    { pauseLive: hasUnsaved },
  );
  const sessions = useApi<{ sessions: SessionSummary[] }>(
    `/api/teacher/attendance/sessions?${new URLSearchParams({ subjectId })}`,
  );

  // Any change of class makes the last "saved" message out of date.
  function apply(update: () => void) {
    setSaved("");
    update();
  }

  function choose(update: () => void) {
    if (unsaved.current) setPending(() => update);
    else apply(update);
  }

  function openClass(session: SessionSummary) {
    const day = toDateOnly(session.sessionDate);
    const scrollUp = () => window.scrollTo({ top: 0, behavior: "smooth" });

    // The class already on screen keeps its marks.
    if (day === date && String(session.period) === period) return scrollUp();

    choose(() => {
      setDate(day);
      setPeriod(String(session.period));
      scrollUp();
    });
  }

  return (
    <>
      <Card title="Choose a class">
        <div className="grid gap-4 sm:grid-cols-3">
          <SubjectSelect
            subjects={subjects}
            value={subjectId}
            onChange={(value) => choose(() => setSubjectId(value))}
          />
          <Input
            label="Date"
            type="date"
            value={date}
            max={today}
            error={dateError}
            onChange={(event) => choose(() => setDate(event.target.value))}
          />
          <Select
            label="Period"
            value={period}
            onChange={(event) => choose(() => setPeriod(event.target.value))}
          >
            {PERIODS.map((number) => (
              <option key={number} value={number}>
                Period {number}
              </option>
            ))}
          </Select>
        </div>
      </Card>

      {saved && (
        <Alert tone="success" onDismiss={() => setSaved("")}>
          {saved}
        </Alert>
      )}

      {roster.error && (
        <ErrorState message={roster.error} onRetry={roster.reload} />
      )}
      {roster.loading && !roster.data && <Spinner label="Loading students..." />}

      {roster.data && (
        // A new key resets the marks when another class or version is loaded.
        <AttendanceRoster
          key={`${subjectId}|${date}|${period}|${roster.data.session?.id}|${roster.data.session?.version}`}
          roster={roster.data}
          subjectId={subjectId}
          date={date}
          period={Number(period)}
          busy={roster.loading}
          onReload={roster.reload}
          onDirtyChange={trackUnsaved}
          onSaved={(message) => {
            unsaved.current = false;
            setSaved(message);
            roster.reload();
            sessions.reload();
          }}
        />
      )}

      <Card
        title="Recent classes"
        subtitle="The last 30 classes recorded for this subject."
      >
        {sessions.error && (
          <ErrorState message={sessions.error} onRetry={sessions.reload} />
        )}
        {sessions.loading && !sessions.data && <Spinner />}

        {sessions.data && (
          <Table
            caption="Recent classes"
            rows={sessions.data.sessions}
            rowKey={(row) => row.id}
            empty={<EmptyState title="No attendance recorded yet" />}
            columns={[
              { header: "Date", cell: (row) => formatDate(row.sessionDate) },
              { header: "Period", cell: (row) => row.period },
              {
                header: "Present / Absent / Late",
                cell: (row) => `${row.present} / ${row.absent} / ${row.late}`,
              },
              {
                header: "Action",
                cell: (row) => (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => openClass(row)}
                  >
                    Open
                  </Button>
                ),
              },
            ]}
          />
        )}
      </Card>

      <ConfirmDialog
        open={pending !== null}
        title="Discard unsaved marks?"
        message="The attendance you marked for this class has not been saved."
        confirmLabel="Discard"
        onConfirm={() => {
          if (pending) apply(pending);
          setPending(null);
        }}
        onCancel={() => setPending(null)}
      />
    </>
  );
}
