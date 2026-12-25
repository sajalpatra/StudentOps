// Student queries shared by more than one route. The "_" folder is not routed.
// Always pass the student found from the session, never an id from the browser.

import type { AttendanceStatus, Prisma } from "@prisma/client";
import type {
  AssignmentItem,
  AttendanceData,
  NoticeItem,
  PlacementItem,
  TaskItem,
} from "@/components/student/types";
import {
  classesNeeded,
  summarizeAttendance,
} from "@/lib/attendance";
import { isPastDay, toDateOnly } from "@/lib/dates";
import { prisma } from "@/lib/prisma";
import {
  assignmentVisibilityWhere,
  noticeVisibilityWhere,
  placementVisibilityWhere,
} from "@/lib/visibility";

// ---------- Attendance ----------

const subjectSelect = {
  id: true,
  code: true,
  name: true,
  credits: true,
  teacher: { select: { user: { select: { name: true } } } },
} satisfies Prisma.SubjectSelect;

function totalsFor(records: { status: AttendanceStatus }[]) {
  const summary = summarizeAttendance(records);

  return {
    ...summary,
    classesNeeded: classesNeeded(summary.present, summary.total),
  };
}

export async function getAttendance(
  studentId: string,
): Promise<AttendanceData> {
  const [enrollments, records] = await Promise.all([
    prisma.enrollment.findMany({
      where: { studentId },
      select: { subject: { select: subjectSelect } },
    }),
    prisma.attendanceRecord.findMany({
      where: { studentId },
      select: {
        id: true,
        status: true,
        session: {
          select: {
            sessionDate: true,
            period: true,
            subject: { select: subjectSelect },
          },
        },
      },
      orderBy: [
        { session: { sessionDate: "desc" } },
        { session: { period: "desc" } },
      ],
    }),
  ]);

  const enrolledIds = new Set(enrollments.map(({ subject }) => subject.id));

  // Subjects with records but no enrollment are kept, so the per-subject
  // numbers always add up to the overall one.
  const subjects = new Map(
    [
      ...records.map((record) => record.session.subject),
      ...enrollments.map((enrollment) => enrollment.subject),
    ].map((subject) => [subject.id, subject]),
  );

  return {
    overall: totalsFor(records),
    subjects: [...subjects.values()]
      .sort((a, b) => a.code.localeCompare(b.code))
      .map((subject) => ({
        id: subject.id,
        code: subject.code,
        name: subject.name,
        credits: subject.credits,
        teacherName: subject.teacher?.user.name ?? null,
        enrolled: enrolledIds.has(subject.id),
        ...totalsFor(
          records.filter((record) => record.session.subject.id === subject.id),
        ),
      })),
    history: records.map((record) => ({
      id: record.id,
      date: record.session.sessionDate.toISOString(),
      period: record.session.period,
      subjectId: record.session.subject.id,
      subjectCode: record.session.subject.code,
      subjectName: record.session.subject.name,
      status: record.status,
    })),
  };
}

// ---------- Assignments ----------

// The day in India on which something happened, as "YYYY-MM-DD".
function indiaDay(value: Date): string {
  return value.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
}

/** Assignments of enrolled subjects, earliest due date first. */
export async function getAssignments(
  studentId: string,
): Promise<AssignmentItem[]> {
  const assignments = await prisma.assignment.findMany({
    where: assignmentVisibilityWhere(studentId),
    select: {
      id: true,
      title: true,
      description: true,
      dueDate: true,
      subject: { select: { code: true, name: true } },
      submissions: {
        where: { studentId },
        select: {
          id: true,
          status: true,
          completedAt: true,
          answer: true,
          fileName: true,
          fileSize: true,
          grade: true,
          feedback: true,
        },
      },
    },
    orderBy: [{ dueDate: "asc" }, { createdAt: "asc" }],
  });

  return assignments.map((assignment) => {
    const submission = assignment.submissions[0];
    const status = submission?.status ?? "TODO";
    const completedAt = submission?.completedAt;

    return {
      id: assignment.id,
      title: assignment.title,
      description: assignment.description,
      dueDate: assignment.dueDate.toISOString(),
      subjectCode: assignment.subject.code,
      subjectName: assignment.subject.name,
      status,
      submissionId: submission?.id ?? null,
      answer: submission?.answer ?? null,
      fileName: submission?.fileName ?? null,
      fileSize: submission?.fileSize ?? null,
      grade: submission?.grade ?? null,
      feedback: submission?.feedback ?? null,
      overdue: status !== "COMPLETED" && isPastDay(assignment.dueDate),
      completedLate:
        status === "COMPLETED" &&
        completedAt != null &&
        indiaDay(completedAt) > toDateOnly(assignment.dueDate),
    };
  });
}

// ---------- Personal tasks ----------

export const taskSelect = {
  id: true,
  title: true,
  description: true,
  dueDate: true,
  status: true,
} satisfies Prisma.TaskSelect;

type TaskRow = Prisma.TaskGetPayload<{ select: typeof taskSelect }>;

export function toTaskItem(task: TaskRow): TaskItem {
  return {
    ...task,
    dueDate: task.dueDate?.toISOString() ?? null,
    overdue:
      task.status !== "COMPLETED" &&
      task.dueDate !== null &&
      isPastDay(task.dueDate),
  };
}

// ---------- Notices and placements ----------

export async function getNotices(
  department: string,
  take = 100,
): Promise<NoticeItem[]> {
  const notices = await prisma.notice.findMany({
    where: noticeVisibilityWhere(department),
    select: {
      id: true,
      title: true,
      body: true,
      departmentCode: true,
      createdAt: true,
      author: { select: { name: true } },
    },
    orderBy: { createdAt: "desc" },
    take,
  });

  return notices.map(({ author, createdAt, ...notice }) => ({
    ...notice,
    authorName: author?.name ?? null,
    createdAt: createdAt.toISOString(),
  }));
}

// Blocks javascript: and other schemes from ever becoming a link.
function webUrl(value: string | null): string | null {
  if (!value || !URL.canParse(value)) return null;

  const url = new URL(value);

  return url.protocol === "http:" || url.protocol === "https:"
    ? url.href
    : null;
}

/** Open placements first (nearest deadline), then closed ones (latest first). */
export async function getPlacements(student: {
  id: string;
  department: string;
  semester: number;
}): Promise<PlacementItem[]> {
  const placements = await prisma.placement.findMany({
    where: placementVisibilityWhere(student.department),
    select: {
      id: true,
      company: true,
      role: true,
      description: true,
      eligibility: true,
      minSemester: true,
      departmentCodes: true,
      deadline: true,
      applyUrl: true,
      // Only this student's own row.
      applications: {
        where: { studentId: student.id },
        select: { status: true, registeredAt: true, result: true },
      },
    },
    orderBy: { deadline: "asc" },
  });

  const items = placements.map(({ applications, ...placement }) => ({
    ...placement,
    applicationStatus: applications[0]?.status ?? null,
    registered: Boolean(applications[0]?.registeredAt),
    result: applications[0]?.result ?? null,
    deadline: placement.deadline.toISOString(),
    closed: isPastDay(placement.deadline),
    semesterEligible:
      placement.minSemester === null ||
      student.semester >= placement.minSemester,
    applyUrl: webUrl(placement.applyUrl),
  }));

  return [
    ...items.filter((item) => !item.closed),
    ...items.filter((item) => item.closed).reverse(),
  ];
}
