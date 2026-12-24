"use client";

import Link from "next/link";
import { buttonClasses } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { ErrorState, Spinner } from "@/components/ui/states";
import { ATTENDANCE_TARGET } from "@/lib/attendance";
import { useApi } from "@/lib/client-api";
import { formatDate } from "@/lib/dates";
import AttendanceOverview from "./attendance-overview";
import SubjectList from "./subject-list";
import type { DashboardData } from "./types";
import UpcomingList from "./upcoming-list";

export default function StudentDashboard() {
  const { data, error, loading, reload } = useApi<DashboardData>(
    "/api/student/dashboard",
  );

  if (error && !data) return <ErrorState message={error} onRetry={reload} />;
  if (loading && !data) return <Spinner label="Loading your overview..." />;
  if (!data) return null;

  const { student, overall } = data;
  const enrolled = data.subjects.filter((subject) => subject.enrolled);

  return (
    <>
      <PageHeader
        title={`Welcome back, ${data.name.split(/\s+/)[0]}`}
        description={`${student.department} · Batch ${student.batch} · Semester ${student.semester} · Roll ${student.rollNumber}`}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Overall attendance"
          value={overall.total === 0 ? "-" : `${overall.percentage}%`}
          hint={
            overall.total === 0
              ? "No classes recorded yet"
              : `${overall.present} of ${overall.total} present · target ${ATTENDANCE_TARGET}%`
          }
          icon="◷"
          tone={overall.classesNeeded > 0 ? "red" : "indigo"}
        />
        <StatCard
          label="Subjects"
          value={enrolled.length}
          hint="Enrolled this semester"
          icon="▤"
          tone="sky"
        />
        <StatCard
          label="Pending assignments"
          value={data.pendingAssignmentCount}
          hint="Not yet completed"
          icon="✎"
          tone="amber"
        />
        <StatCard
          label="Pending tasks"
          value={data.pendingTaskCount}
          hint="From your own list"
          icon="✓"
          tone="green"
        />
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-2">
        <AttendanceOverview
          subjects={data.subjects}
          actions={
            <Link
              href="/student/attendance"
              className={buttonClasses("secondary", "sm")}
            >
              Full history
            </Link>
          }
        />
        <UpcomingList
          title="Assignments due"
          href="/student/assignments"
          emptyText="No pending assignments"
          items={data.assignments.map((item) => ({
            id: item.id,
            title: item.title,
            detail: `${item.subjectCode} · Due ${formatDate(item.dueDate)}`,
            badge: item.overdue ? { label: "Overdue", tone: "red" } : undefined,
          }))}
        />
        <UpcomingList
          title="My tasks"
          href="/student/tasks"
          emptyText="No pending tasks"
          items={data.tasks.map((task) => ({
            id: task.id,
            title: task.title,
            detail: task.dueDate
              ? `Due ${formatDate(task.dueDate)}`
              : "No due date",
            badge: task.overdue ? { label: "Overdue", tone: "red" } : undefined,
          }))}
        />
        <UpcomingList
          title="Latest notices"
          href="/student/notices"
          emptyText="No notices yet"
          items={data.notices.map((notice) => ({
            id: notice.id,
            title: notice.title,
            detail: `${notice.departmentCode ?? "Whole college"} · ${formatDate(notice.createdAt)}`,
          }))}
        />
        <UpcomingList
          title="Upcoming placements"
          href="/student/placements"
          emptyText="No open placements"
          items={data.placements.map((placement) => ({
            id: placement.id,
            title: `${placement.company} - ${placement.role}`,
            detail: `Apply by ${formatDate(placement.deadline)}`,
            badge: placement.semesterEligible
              ? undefined
              : { label: "Not eligible", tone: "neutral" },
          }))}
        />
      </div>

      <SubjectList subjects={enrolled} />
    </>
  );
}
