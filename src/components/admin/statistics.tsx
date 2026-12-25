// Server component: reads the database directly, so it needs no API route.
// Only render it from a page that has already checked for the ADMIN role.

import Link from "next/link";
import { Alert } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { Stagger } from "@/components/ui/motion";
import { StatCard } from "@/components/ui/stat-card";
import { EmptyState } from "@/components/ui/states";
import { Table } from "@/components/ui/table";
import {
  ATTENDANCE_TARGET,
  attendancePercentage,
  isBelowTarget,
} from "@/lib/attendance";
import { formatDateTime } from "@/lib/dates";
import { prisma } from "@/lib/prisma";

const LIST_SIZE = 10;

const activeUser = { user: { isActive: true } };

async function getAttendance() {
  const rows = await prisma.attendanceRecord.groupBy({
    by: ["studentId", "status"],
    where: { student: activeUser },
    _count: { _all: true },
  });

  const totals = new Map<string, { present: number; total: number }>();
  let present = 0;
  let total = 0;

  for (const row of rows) {
    const count = row._count._all;
    const student = totals.get(row.studentId) ?? { present: 0, total: 0 };

    student.total += count;
    total += count;
    if (row.status === "PRESENT") {
      student.present += count;
      present += count;
    }
    totals.set(row.studentId, student);
  }

  const low = [...totals]
    .filter(([, value]) => isBelowTarget(value.present, value.total))
    .map(([studentId, value]) => ({
      studentId,
      ...value,
      percentage: attendancePercentage(value.present, value.total),
    }))
    .sort((a, b) => a.present / a.total - b.present / b.total);

  const shown = low.slice(0, LIST_SIZE);
  const students = await prisma.student.findMany({
    where: { id: { in: shown.map((student) => student.studentId) } },
    select: {
      id: true,
      rollNumber: true,
      department: true,
      semester: true,
      user: { select: { name: true } },
    },
  });

  return {
    total,
    percentage: attendancePercentage(present, total),
    lowCount: low.length,
    low: shown.flatMap(({ studentId, ...attendance }) => {
      const student = students.find((item) => item.id === studentId);
      return student ? [{ ...student, ...attendance }] : [];
    }),
  };
}

async function getRecentActivity() {
  const take = 5;
  const orderBy = { createdAt: "desc" as const };

  const [students, sessions, assignments, notices, placements] =
    await Promise.all([
      prisma.student.findMany({
        select: {
          id: true,
          createdAt: true,
          user: { select: { name: true } },
        },
        orderBy,
        take,
      }),
      prisma.attendanceSession.findMany({
        select: {
          id: true,
          updatedAt: true,
          subject: { select: { code: true } },
        },
        orderBy: { updatedAt: "desc" },
        take,
      }),
      prisma.assignment.findMany({
        select: {
          id: true,
          title: true,
          createdAt: true,
          subject: { select: { code: true } },
        },
        orderBy,
        take,
      }),
      prisma.notice.findMany({
        select: { id: true, title: true, createdAt: true },
        orderBy,
        take,
      }),
      prisma.placement.findMany({
        select: { id: true, company: true, createdAt: true },
        orderBy,
        take,
      }),
    ]);

  return [
    ...students.map((s) => ({
      id: s.id,
      at: s.createdAt,
      text: `${s.user.name} joined as a student`,
    })),
    ...sessions.map((s) => ({
      id: s.id,
      at: s.updatedAt,
      text: `Attendance saved for ${s.subject.code}`,
    })),
    ...assignments.map((a) => ({
      id: a.id,
      at: a.createdAt,
      text: `Assignment "${a.title}" added to ${a.subject.code}`,
    })),
    ...notices.map((n) => ({
      id: n.id,
      at: n.createdAt,
      text: `Notice published: ${n.title}`,
    })),
    ...placements.map((p) => ({
      id: p.id,
      at: p.createdAt,
      text: `Placement added: ${p.company}`,
    })),
  ]
    .sort((a, b) => b.at.getTime() - a.at.getTime())
    .slice(0, 8);
}

export default async function Statistics() {
  const waiting = await prisma.user.count({ where: { pendingApproval: true } });
  const [students, teachers, subjects, departments, attendance, activity] =
    await Promise.all([
      prisma.student.count({ where: activeUser }),
      prisma.teacher.count({ where: activeUser }),
      prisma.subject.count(),
      prisma.department.count(),
      getAttendance(),
      getRecentActivity(),
    ]);

  return (
    <>
      <PageHeader title="Statistics" description="The college at a glance." />

      {waiting > 0 && (
        <Alert tone="info">
          {waiting === 1 ? "1 account is" : `${waiting} accounts are`} waiting
          for approval.{" "}
          <Link href="/admin/requests" className="font-semibold underline">
            Review
          </Link>
        </Alert>
      )}

      <Stagger className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard label="Active students" value={students} />
        <StatCard label="Active teachers" value={teachers} />
        <StatCard label="Subjects" value={subjects} />
        <StatCard label="Departments" value={departments} />
        <StatCard
          label="Overall attendance"
          value={attendance.total ? `${attendance.percentage}%` : "—"}
          hint={
            attendance.total
              ? "Present marks of active students"
              : "No attendance recorded yet"
          }
        />
        <StatCard
          label={`Students below ${ATTENDANCE_TARGET}%`}
          value={attendance.lowCount}
        />
      </Stagger>

      <Card
        title="Lowest attendance"
        subtitle={`Active students below ${ATTENDANCE_TARGET}%, worst first.`}
        actions={
          <Link
            href="/admin/students"
            className="text-xs font-semibold text-brand-600 hover:underline"
          >
            All students
          </Link>
        }
      >
        <Table
          caption="Students with low attendance"
          rows={attendance.low}
          rowKey={(row) => row.id}
          empty={<EmptyState title="Nobody is below the target" />}
          columns={[
            { header: "Student", cell: (row) => row.user.name },
            { header: "Roll no.", cell: (row) => row.rollNumber },
            { header: "Department", cell: (row) => row.department },
            { header: "Semester", cell: (row) => row.semester },
            {
              header: "Attendance",
              cell: (row) => (
                <>
                  <span className="font-semibold text-rose-600">
                    {row.percentage}%
                  </span>
                  <span className="ml-2 text-xs text-slate-500">
                    {row.present}/{row.total}
                  </span>
                </>
              ),
            },
          ]}
        />
      </Card>

      <Card title="Recent activity">
        {activity.length === 0 ? (
          <EmptyState title="Nothing has happened yet" />
        ) : (
          <ul className="divide-y divide-slate-100">
            {activity.map((item) => (
              <li
                key={item.id}
                className="flex flex-col justify-between gap-1 py-3 text-sm sm:flex-row sm:gap-4"
              >
                <span className="min-w-0 break-words text-slate-700">
                  {item.text}
                </span>
                <span className="shrink-0 text-xs text-slate-500">
                  {formatDateTime(item.at)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
