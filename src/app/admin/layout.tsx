import AppShell from "@/components/app-shell";
import { requirePageRole } from "@/lib/guards";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requirePageRole("ADMIN");

  return (
    <AppShell role="ADMIN" userName={user.name}>
      {children}
    </AppShell>
  );
}
