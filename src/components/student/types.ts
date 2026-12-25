// What the /api/student/* routes return. Dates arrive as ISO strings.

import type {
  ApplicationStatus,
  AttendanceStatus,
  TaskStatus,
} from "@prisma/client";
import type { AttendanceSummary } from "@/lib/attendance";

export type { ApplicationStatus, AttendanceStatus, TaskStatus };

export type AttendanceTotals = AttendanceSummary & {
  /** Classes to attend in a row to reach the target. 0 when already there. */
  classesNeeded: number;
};

export type SubjectAttendance = AttendanceTotals & {
  id: string;
  code: string;
  name: string;
  credits: number;
  teacherName: string | null;
  /** False if there are old records for a subject you are no longer in. */
  enrolled: boolean;
};

export type SessionRow = {
  id: string;
  date: string;
  period: number;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  status: AttendanceStatus;
};

export type AttendanceData = {
  overall: AttendanceTotals;
  subjects: SubjectAttendance[];
  history: SessionRow[];
};

export type AssignmentItem = {
  id: string;
  title: string;
  description: string | null;
  dueDate: string;
  subjectCode: string;
  subjectName: string;
  status: TaskStatus;
  overdue: boolean;
  completedLate: boolean;
  submissionId: string | null;
  answer: string | null;
  fileName: string | null;
  fileSize: number | null;
  /** Out of 100. Null until the teacher grades it. */
  grade: number | null;
  feedback: string | null;
};

export type TaskItem = {
  id: string;
  title: string;
  description: string | null;
  dueDate: string | null;
  status: TaskStatus;
  overdue: boolean;
};

export type NoticeItem = {
  id: string;
  title: string;
  body: string;
  departmentCode: string | null;
  authorName: string | null;
  createdAt: string;
};

export type PlacementItem = {
  id: string;
  company: string;
  role: string;
  description: string;
  eligibility: string | null;
  minSemester: number | null;
  departmentCodes: string[];
  deadline: string;
  closed: boolean;
  semesterEligible: boolean;
  /** Where this student says they are. Null when they are not tracking it. */
  applicationStatus: ApplicationStatus | null;
  /** Registered through the college, so the placement cell can see them. */
  registered: boolean;
  result: "SHORTLISTED" | "SELECTED" | "REJECTED" | null;
  /** Only ever an http or https address. */
  applyUrl: string | null;
};

export type ProfileData = {
  name: string;
  email: string;
  rollNumber: string;
  department: string;
  departmentName: string | null;
  batch: string;
  semester: number;
  emailAlerts: boolean;
};

export type DashboardData = {
  name: string;
  student: {
    rollNumber: string;
    department: string;
    batch: string;
    semester: number;
  };
  overall: AttendanceTotals;
  subjects: SubjectAttendance[];
  pendingTaskCount: number;
  pendingAssignmentCount: number;
  tasks: TaskItem[];
  assignments: AssignmentItem[];
  notices: NoticeItem[];
  placements: PlacementItem[];
};
