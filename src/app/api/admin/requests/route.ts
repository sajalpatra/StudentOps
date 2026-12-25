// Teacher and placement officer accounts waiting for approval, and the
// approved officers, so their access can be taken away again.

import { NextResponse } from "next/server";
import { route } from "@/lib/api";
import { authorize } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const GET = route(async () => {
  const { denied } = await authorize("ADMIN");
  if (denied) return denied;

  const [requests, officers] = await Promise.all([
    prisma.user.findMany({
      where: { pendingApproval: true },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
        emailVerifiedAt: true,
        teacher: { select: { employeeId: true, department: true } },
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.user.findMany({
      where: { role: "PLACEMENT", pendingApproval: false },
      select: { id: true, name: true, email: true, isActive: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return NextResponse.json({ requests, officers });
});
