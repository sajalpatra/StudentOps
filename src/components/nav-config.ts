// The menu of each role. The first item is the role's home page.

import type { Role } from "@/lib/guards";

export type NavItem = { label: string; href: string };

export const NAVIGATION: Record<Role, { title: string; items: NavItem[] }> = {
  STUDENT: {
    title: "Student workspace",
    items: [
      { label: "Overview", href: "/student" },
      { label: "Attendance", href: "/student/attendance" },
      { label: "Assignments", href: "/student/assignments" },
      { label: "My tasks", href: "/student/tasks" },
      { label: "Notices", href: "/student/notices" },
      { label: "Classmates", href: "/student/classmates" },
      { label: "Placements", href: "/student/placements" },
      { label: "Profile", href: "/student/profile" },
    ],
  },
  TEACHER: {
    title: "Teacher workspace",
    items: [
      { label: "Overview", href: "/teacher" },
      { label: "Students", href: "/teacher/students" },
      { label: "Attendance", href: "/teacher/attendance" },
      { label: "Assignments", href: "/teacher/assignments" },
      { label: "Notices", href: "/teacher/notices" },
    ],
  },
  PLACEMENT: {
    title: "Placement cell",
    items: [
      { label: "Overview", href: "/placement" },
      { label: "Drives", href: "/placement/drives" },
      { label: "Account", href: "/placement/account" },
    ],
  },
  ADMIN: {
    title: "Admin workspace",
    items: [
      { label: "Statistics", href: "/admin" },
      { label: "Approvals", href: "/admin/requests" },
      { label: "Students", href: "/admin/students" },
      { label: "Teachers", href: "/admin/teachers" },
      { label: "Subjects", href: "/admin/subjects" },
      { label: "Academics", href: "/admin/academics" },
      { label: "Notices", href: "/admin/notices" },
      { label: "Placements", href: "/admin/placements" },
      { label: "Email alerts", href: "/admin/alerts" },
      { label: "Account", href: "/admin/account" },
    ],
  },
};
