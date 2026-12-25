"use client";

import { useState } from "react";
import Link from "next/link";
import { Alert } from "@/components/ui/alert";
import { buttonClasses } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { Stagger } from "@/components/ui/motion";
import { StatCard } from "@/components/ui/stat-card";
import { ErrorState, Spinner } from "@/components/ui/states";
import { ATTENDANCE_TARGET } from "@/lib/attendance";
import { useApi } from "@/lib/client-api";
import { formatDate } from "@/lib/dates";
import AttendanceOverview from "./attendance-overview";
import JoinCourse from "./join-course";
import SubjectList from "./subject-list";
import type { DashboardData } from "./types";
import UpcomingList from "./upcoming-list";

export default function StudentDashboard() {
  const { data, error, loading, reload } = useApi<DashboardData>(
    "/api/student/dashboard",
  );
  const [joined, setJoined] = useState("");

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
        actions={
          <JoinCourse
            onJoined={(courseName) => {
              setJoined(courseName);
              reload();
            }}
          />
        }
      />

      {joined && (
        <Alert tone="success" onDismiss={() => setJoined("")}>
          You joined {joined}.
        </Alert>
      )}

      <Stagger className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Overall attendance"
          value={overall.total === 0 ? "-" : `${overall.percentage}%`}
          hint={
            overall.total === 0
              ? "No classes recorded yet"
              : `${overall.present} of ${overall.total} present · target ${ATTENDANCE_TARGET}%`
          }
        />
        <StatCard
          label="Subjects"
          value={enrolled.length}
          hint="Enrolled this semester"
        />
        <StatCard
          label="Pending assignments"
          value={data.pendingAssignmentCount}
          hint="Not yet completed"
        />
        <StatCard
          label="Pending tasks"
          value={data.pendingTaskCount}
          hint="From your own list"
        />
      </Stagger>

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
