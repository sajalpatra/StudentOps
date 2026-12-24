import type { Metadata } from "next";
import TaskManager from "@/components/student/task-manager";
import { requirePageRole } from "@/lib/guards";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "My tasks" };

export default async function TasksPage() {
  await requirePageRole("STUDENT");

  return <TaskManager />;
}
