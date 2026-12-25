// For Docker, the hosting service and uptime monitors: is the app running, and
// can it reach the database? It says nothing else, because anyone can open it.

import { NextResponse } from "next/server";
import { logger } from "@/lib/logger";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;

    return NextResponse.json({ ok: true });
  } catch (error) {
    logger.error("Health check failed", error);

    return NextResponse.json({ ok: false }, { status: 503 });
  }
}
