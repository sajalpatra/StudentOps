// The kinds of account, and what people call them. Safe to use in the browser.

export type Role = "STUDENT" | "TEACHER" | "PLACEMENT" | "ADMIN";

export const ROLE_LABELS: Record<Role, string> = {
  STUDENT: "Student",
  TEACHER: "Teacher",
  PLACEMENT: "Placement cell",
  ADMIN: "Admin",
};
