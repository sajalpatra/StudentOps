import type { Metadata } from "next";
import PlacementManager from "@/components/admin/placement-manager";
import { requirePageRole } from "@/lib/guards";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Drives" };

export default async function DrivesPage() {
  await requirePageRole("PLACEMENT");

  return <PlacementManager />;
}
