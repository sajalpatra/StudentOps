// Public: the lists offered by the registration form. No personal data here.

import { NextResponse } from "next/server";
import { route } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export const GET = route(async () => {
  const [departments, batches] = await Promise.all([
    prisma.department.findMany({
      select: { code: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.batch.findMany({
      select: { name: true },
      orderBy: { name: "desc" },
    }),
  ]);

  return NextResponse.json({ departments, batches });
});
