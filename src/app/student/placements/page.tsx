import type { Metadata } from "next";
import PlacementList from "@/components/student/placement-list";
import { requirePageRole } from "@/lib/guards";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Placements" };

export default async function PlacementsPage() {
  await requirePageRole("STUDENT");

  return <PlacementList />;
}
