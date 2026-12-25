// Shapes of the /api/teacher responses. Dates arrive as ISO strings.

export type Status = "PRESENT" | "ABSENT" | "LATE";
export type TaskStatus = "TODO" | "IN_PROGRESS" | "COMPLETED";

export type SubjectOption = { id: string; code: string; name: string };

export type StudentRow = {
  id: string;
  rollNumber: string;
  name: string;
  email: string;
  semester: number;
  batch: string;
  attendance: { total: number; present: number; percentage: number };
  completedAssignments: number;
};

export type StudentsResponse = {
  students: StudentRow[];
  totalAssignments: number;
};

export type Roster = {
  session: { id: string; version: number } | null;
  students: {
    id: string;
    rollNumber: string;
    name: string;
    status: Status | null;
  }[];
};

export type SessionSummary = {
  id: string;
  sessionDate: string;
  period: number;
  total: number;
  present: number;
  absent: number;
  late: number;
};

export type HistoryEntry = {
  id: string;
  rollNumber: string;
  studentName: string;
  oldStatus: Status | null;
  newStatus: Status;
  changedBy: string | null;
  changedAt: string;
};

export type AssignmentRow = {
  id: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  title: string;
  description: string | null;
  dueDate: string;
  completed: number;
  studentCount: number;
};

export type AssignmentProgress = {
  students: {
    id: string;
    rollNumber: string;
    name: string;
    status: TaskStatus;
    completedAt: string | null;
    submissionId: string | null;
    answer: string | null;
    fileName: string | null;
    fileSize: number | null;
    grade: number | null;
    feedback: string | null;
  }[];
};

export type NoticeRow = {
  id: string;
  title: string;
  body: string;
  departmentCode: string | null;
  authorName: string | null;
  createdAt: string;
  canEdit: boolean;
  canDelete: boolean;
};

export type NoticesResponse = { department: string; notices: NoticeRow[] };
