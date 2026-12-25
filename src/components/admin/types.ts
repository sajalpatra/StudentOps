// Shapes returned by the /api/admin routes. Dates arrive as ISO strings.

export type Student = {
  id: string;
  rollNumber: string;
  department: string;
  batch: string;
  semester: number;
  user: { name: string; email: string; isActive: boolean };
};

export type StudentPage = {
  students: Student[];
  total: number;
  page: number;
  pageSize: number;
};

export type Teacher = {
  id: string;
  employeeId: string;
  department: string;
  user: { name: string; email: string; isActive: boolean };
  _count: { subjects: number };
};

export type Subject = {
  id: string;
  code: string;
  name: string;
  credits: number;
  teacherId: string | null;
  teacher: { user: { name: string } } | null;
  _count: { enrollments: number; sessions: number; assignments: number };
};

export type Enrollment = {
  id: string;
  student: {
    rollNumber: string;
    department: string;
    semester: number;
    user: { name: string; isActive: boolean };
  };
};

export type Department = {
  id: string;
  code: string;
  name: string;
  students: number;
  teachers: number;
  notices: number;
  placements: number;
};

export type Batch = { id: string; name: string; students: number };

export type Academics = { departments: Department[]; batches: Batch[] };

export type Notice = {
  id: string;
  title: string;
  body: string;
  departmentCode: string | null;
  createdAt: string;
  author: { name: string } | null;
};

export type Placement = {
  id: string;
  company: string;
  role: string;
  description: string;
  eligibility: string | null;
  minSemester: number | null;
  departmentCodes: string[];
  deadline: string;
  applyUrl: string | null;
  /** Number of students at each step, by their own report. */
  tracking: Record<string, number>;
  /** Students who registered for the drive. */
  registered: number;
};
