import type { Metadata } from "next";
import RequestManager from "@/components/admin/request-manager";
import { requirePageRole } from "@/lib/guards";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Approvals" };

export default async function RequestsPage() {
  await requirePageRole("ADMIN");

  return <RequestManager />;
}
