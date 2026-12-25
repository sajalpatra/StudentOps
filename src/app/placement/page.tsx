import type { Metadata } from "next";
import Link from "next/link";
import { buttonClasses } from "@/components/ui/button";
import { Stagger } from "@/components/ui/motion";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { startOfToday } from "@/lib/dates";
import { requirePageRole } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Overview" };

export default async function PlacementOverviewPage() {
  const user = await requirePageRole("PLACEMENT");

  const registered = {
    registeredAt: { not: null },
    student: { user: { isActive: true } },
  };
  const [open, registrations, shortlisted, selected] = await Promise.all([
    prisma.placement.count({ where: { deadline: { gte: startOfToday() } } }),
    prisma.placementApplication.count({ where: registered }),
    prisma.placementApplication.count({
      where: { ...registered, result: "SHORTLISTED" },
    }),
    prisma.placementApplication.count({
      where: { ...registered, result: "SELECTED" },
    }),
  ]);

  return (
    <>
      <PageHeader
        title={`Welcome, ${user.name}`}
        description="Placement drives and the students who registered for them."
        actions={
          <Link href="/placement/drives" className={buttonClasses("primary")}>
            Manage drives
          </Link>
        }
      />

      <Stagger className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Open drives" value={open} />
        <StatCard label="Registrations" value={registrations} />
        <StatCard label="Shortlisted" value={shortlisted} />
        <StatCard label="Selected" value={selected} />
      </Stagger>
    </>
  );
}
