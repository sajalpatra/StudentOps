import AppShell from "@/components/app-shell";
import { requirePageRole } from "@/lib/guards";

export default async function PlacementLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requirePageRole("PLACEMENT");

  return (
    <AppShell role="PLACEMENT" userName={user.name}>
      {children}
    </AppShell>
  );
}
