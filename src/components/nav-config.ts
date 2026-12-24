// The menu of each role. The first item is the role's home page.

import type { Role } from "@/lib/guards";

export type NavItem = { label: string; href: string; icon: string };

export const NAVIGATION: Record<Role, { title: string; items: NavItem[] }> = {
  STUDENT: {
    title: "Student workspace",
    items: [
      { label: "Overview", href: "/student", icon: "▦" },
      { label: "Attendance", href: "/student/attendance", icon: "◷" },
      { label: "Assignments", href: "/student/assignments", icon: "▤" },
      { label: "My tasks", href: "/student/tasks", icon: "✓" },
      { label: "Notices", href: "/student/notices", icon: "✦" },
      { label: "Placements", href: "/student/placements", icon: "↗" },
      { label: "Profile", href: "/student/profile", icon: "◉" },
    ],
  },
  TEACHER: {
    title: "Teacher workspace",
    items: [
      { label: "Overview", href: "/teacher", icon: "▦" },
      { label: "Students", href: "/teacher/students", icon: "◉" },
      { label: "Attendance", href: "/teacher/attendance", icon: "◷" },
      { label: "Assignments", href: "/teacher/assignments", icon: "▤" },
      { label: "Notices", href: "/teacher/notices", icon: "✦" },
    ],
  },
  ADMIN: {
    title: "Admin workspace",
    items: [
      { label: "Statistics", href: "/admin", icon: "▦" },
      { label: "Students", href: "/admin/students", icon: "◉" },
      { label: "Teachers", href: "/admin/teachers", icon: "◎" },
      { label: "Subjects", href: "/admin/subjects", icon: "▤" },
      { label: "Academics", href: "/admin/academics", icon: "◇" },
      { label: "Notices", href: "/admin/notices", icon: "✦" },
      { label: "Placements", href: "/admin/placements", icon: "↗" },
      { label: "Account", href: "/admin/account", icon: "◈" },
    ],
  },
};
