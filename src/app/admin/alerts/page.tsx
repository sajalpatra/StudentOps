import type { Metadata } from "next";
import AlertManager from "@/components/admin/alert-manager";
import { requirePageRole } from "@/lib/guards";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Email alerts" };

export default async function AlertsPage() {
  await requirePageRole("ADMIN");

  return <AlertManager />;
}
