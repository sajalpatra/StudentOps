import AppShell from "@/components/app-shell";
import { requirePageRole } from "@/lib/guards";

export default async function TeacherLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requirePageRole("TEACHER");

  return (
    <AppShell role="TEACHER" userName={user.name}>
      {children}
    </AppShell>
  );
}
