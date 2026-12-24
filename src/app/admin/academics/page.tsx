import type { Metadata } from "next";
import AcademicsManager from "@/components/admin/academics-manager";
import { requirePageRole } from "@/lib/guards";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Academics" };

export default async function AcademicsManagerPage() {
  await requirePageRole("ADMIN");

  return <AcademicsManager />;
}
