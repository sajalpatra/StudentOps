import type { Metadata } from "next";
import Statistics from "@/components/admin/statistics";
import { requirePageRole } from "@/lib/guards";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Statistics" };

export default async function AdminPage() {
  await requirePageRole("ADMIN");

  return <Statistics />;
}
