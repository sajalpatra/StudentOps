import AppShell from "@/components/app-shell";
import { requirePageRole } from "@/lib/guards";

export default async function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requirePageRole("STUDENT");

  return (
    <AppShell role="STUDENT" userName={user.name}>
      {children}
    </AppShell>
  );
}
