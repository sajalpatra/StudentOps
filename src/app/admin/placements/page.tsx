import type { Metadata } from "next";
import PlacementManager from "@/components/admin/placement-manager";
import { requirePageRole } from "@/lib/guards";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Placements" };

export default async function PlacementManagerPage() {
  await requirePageRole("ADMIN");

  return <PlacementManager />;
}
