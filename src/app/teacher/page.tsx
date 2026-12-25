import type { Metadata } from "next";
import Link from "next/link";
import PasswordForm from "@/components/password-form";
import JoinCode from "@/components/teacher/join-code";
import { NoProfile, NoSubjects } from "@/components/teacher/no-access";
import { buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { Stagger } from "@/components/ui/motion";
import { StatCard } from "@/components/ui/stat-card";
import { startOfToday } from "@/lib/dates";
import { requirePageRole } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { getTeacherProfile } from "@/lib/teacher";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Teacher overview" };

const SUBJECT_LINKS = [
  { label: "Take attendance", path: "/teacher/attendance" },
  { label: "Students", path: "/teacher/students" },
  { label: "Assignments", path: "/teacher/assignments" },
];

export default async function TeacherPage() {
  const user = await requirePageRole("TEACHER");
  const teacher = await getTeacherProfile(user);

  if (!teacher) return <NoProfile />;

  const own = { teacherId: teacher.id };
  const [subjects, studentCount, classCount, openCount] = await Promise.all([
    prisma.subject.findMany({
      where: own,
      select: {
        id: true,
        code: true,
        name: true,
        credits: true,
        joinCode: true,
        _count: {
          select: {
            enrollments: { where: { student: { user: { isActive: true } } } },
            sessions: true,
          },
        },
      },
      orderBy: { code: "asc" },
    }),
    // Counts a student once, even if they take two of these subjects.
    prisma.student.count({
      where: {
        user: { isActive: true },
        enrollments: { some: { subject: own } },
      },
    }),
    prisma.attendanceSession.count({ where: { subject: own } }),
    prisma.assignment.count({
      where: { subject: own, dueDate: { gte: startOfToday() } },
    }),
  ]);

  const profile = [
    { label: "Name", value: user.name },
    { label: "Email", value: user.email },
    { label: "Employee ID", value: teacher.employeeId },
    { label: "Department", value: teacher.department },
  ];

  return (
    <>
      <PageHeader
        title={`Welcome, ${user.name}`}
        description="Your subjects and classes at a glance."
      />

      <Stagger className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Subjects" value={subjects.length} />
        <StatCard label="Students" value={studentCount} />
        <StatCard
          label="Classes recorded"
          value={classCount}
        />
        <StatCard
          label="Open assignments"
          value={openCount}
        />
      </Stagger>

      <div className="grid items-start gap-6 lg:grid-cols-3">
        <Card title="My subjects" className="lg:col-span-2">
          {subjects.length === 0 ? (
            <NoSubjects />
          ) : (
            <ul className="divide-y divide-slate-100">
              {subjects.map((subject) => (
                <li key={subject.id} className="py-4 first:pt-0 last:pb-0">
                  <p className="font-semibold text-slate-900">
                    {subject.code} - {subject.name}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {subject.credits} credits, {subject._count.enrollments}{" "}
                    students, {subject._count.sessions} classes recorded
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {SUBJECT_LINKS.map((link) => (
                      <Link
                        key={link.path}
                        href={`${link.path}?subject=${subject.id}`}
                        className={buttonClasses("secondary", "sm")}
                      >
                        {link.label}
                      </Link>
                    ))}
                  </div>
                  <JoinCode
                    subjectId={subject.id}
                    subjectName={subject.name}
                    joinCode={subject.joinCode}
                  />
                </li>
              ))}
            </ul>
          )}
        </Card>

        <div className="min-w-0 space-y-6">
          <Card title="Profile">
            <dl className="space-y-4">
              {profile.map((item) => (
                <div key={item.label}>
                  <dt className="text-xs font-semibold text-slate-500">
                    {item.label}
                  </dt>
                  <dd className="mt-1 break-words text-sm text-slate-900">
                    {item.value}
                  </dd>
                </div>
              ))}
            </dl>
          </Card>

          <PasswordForm />
        </div>
      </div>
    </>
  );
}
