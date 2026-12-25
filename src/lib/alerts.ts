// What each student should be warned about, and the sending of it. A student
// gets at most one email a day, and none if they switched alerts off.

import { Prisma } from "@prisma/client";
import {
  ATTENDANCE_TARGET,
  attendancePercentage,
  classesNeeded,
  isBelowTarget,
} from "@/lib/attendance";
import { formatDate, startOfToday } from "@/lib/dates";
import { emailSettings, isReservedAddress, sendEmail } from "@/lib/email";
import { logger } from "@/lib/logger";
import { prisma } from "@/lib/prisma";

/** "Soon" means today or within this many days. */
export const ALERT_DAYS = 3;

export type Digest = {
  userId: string;
  name: string;
  email: string;
  sections: { title: string; lines: string[] }[];
};

export async function buildDigests(): Promise<Digest[]> {
  const from = startOfToday();
  const until = new Date(from.getTime() + (ALERT_DAYS + 1) * 86_400_000);
  const soon = { gte: from, lt: until };

  const [students, assignments, placements] = await Promise.all([
    prisma.student.findMany({
      where: {
        // Never write to an address that nobody has confirmed.
        user: {
          isActive: true,
          emailAlerts: true,
          emailVerifiedAt: { not: null },
        },
      },
      select: {
        id: true,
        department: true,
        semester: true,
        user: { select: { id: true, name: true, email: true } },
        enrollments: {
          select: { subjectId: true, subject: { select: { name: true } } },
        },
        attendance: {
          select: { status: true, session: { select: { subjectId: true } } },
        },
      },
    }),
    prisma.assignment.findMany({
      where: { dueDate: soon },
      select: {
        title: true,
        dueDate: true,
        subjectId: true,
        submissions: { select: { studentId: true, status: true } },
      },
      orderBy: { dueDate: "asc" },
    }),
    prisma.placement.findMany({
      where: { deadline: soon },
      select: {
        company: true,
        role: true,
        deadline: true,
        minSemester: true,
        departmentCodes: true,
        applications: { select: { studentId: true, status: true } },
      },
      orderBy: { deadline: "asc" },
    }),
  ]);

  return students.flatMap((student) => {
    const attendance = student.enrollments.flatMap(({ subjectId, subject }) => {
      const records = student.attendance.filter(
        (record) => record.session.subjectId === subjectId,
      );
      const present = records.filter((r) => r.status === "PRESENT").length;

      if (!isBelowTarget(present, records.length)) return [];

      return `${subject.name}: ${attendancePercentage(present, records.length)}% (${present} of ${records.length}). Attend the next ${classesNeeded(present, records.length)} to reach ${ATTENDANCE_TARGET}%.`;
    });

    const enrolled = new Set(student.enrollments.map((e) => e.subjectId));
    const due = assignments
      .filter(
        (assignment) =>
          enrolled.has(assignment.subjectId) &&
          !assignment.submissions.some(
            (s) => s.studentId === student.id && s.status === "COMPLETED",
          ),
      )
      .map((a) => `${a.title}, due ${formatDate(a.dueDate)}`);

    // Only openings they can still apply for and have not applied to.
    const closing = placements
      .filter(
        (placement) =>
          (placement.departmentCodes.length === 0 ||
            placement.departmentCodes.includes(student.department)) &&
          (placement.minSemester === null ||
            student.semester >= placement.minSemester) &&
          placement.applications.every(
            (a) => a.studentId !== student.id || a.status === "INTERESTED",
          ),
      )
      .map((p) => `${p.company} (${p.role}), apply by ${formatDate(p.deadline)}`);

    const sections = [
      { title: `Attendance below ${ATTENDANCE_TARGET}%`, lines: attendance },
      { title: "Assignments due soon", lines: due },
      { title: "Placements closing soon", lines: closing },
    ].filter((section) => section.lines.length > 0);

    if (sections.length === 0) return [];

    const { id: userId, name, email } = student.user;
    return [{ userId, name, email, sections }];
  });
}

function emailText({ name, sections }: Digest): string {
  return [
    `Hello ${name},`,
    ...sections.map(
      ({ title, lines }) =>
        `${title}:\n${lines.map((line) => `- ${line}`).join("\n")}`,
    ),
    "You can switch these emails off on your StudentOps profile page.",
  ].join("\n\n");
}

/** User ids already emailed today. */
export async function emailedToday(): Promise<Set<string>> {
  const rows = await prisma.emailLog.findMany({
    where: { sentOn: startOfToday() },
    select: { userId: true },
  });

  return new Set(rows.map((row) => row.userId));
}

export type AlertResult = { sent: number; failed: number; skipped: number };

/** Returns null, and records nothing, when no email service is set up. */
export async function sendAlerts(): Promise<AlertResult | null> {
  const settings = emailSettings();
  if (!settings) return null;

  const [digests, done] = await Promise.all([buildDigests(), emailedToday()]);
  const result = { sent: 0, failed: 0, skipped: 0 };
  const sentOn = startOfToday();

  for (const digest of digests) {
    const { userId, email, name } = digest;

    if (done.has(userId) || isReservedAddress(email)) {
      result.skipped += 1;
      continue;
    }

    // Recorded before sending: two runs at once cannot both email someone.
    try {
      await prisma.emailLog.create({
        data: { userId, sentOn },
        select: { id: true },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        result.skipped += 1;
        continue;
      }
      throw error;
    }

    try {
      await sendEmail(settings, {
        to: email,
        name,
        subject: "StudentOps: things that need your attention",
        text: emailText(digest),
      });
      result.sent += 1;
    } catch (error) {
      logger.error("Alert email failed", error);
      // So the next run tries this student again.
      await prisma.emailLog.deleteMany({ where: { userId, sentOn } });
      result.failed += 1;
    }
  }

  return result;
}
