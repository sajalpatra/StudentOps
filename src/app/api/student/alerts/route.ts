import { NextResponse } from "next/server";
import { z } from "zod";
import { parseBody, route } from "@/lib/api";
import { authorize } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

const bodySchema = z.object({ enabled: z.boolean() });

/** The student's own choice; the account comes from the session. */
export const PATCH = route(async (request) => {
  const { user, denied } = await authorize("STUDENT");
  if (denied) return denied;

  const { enabled } = await parseBody(request, bodySchema);

  await prisma.user.update({
    where: { id: user.id },
    data: { emailAlerts: enabled },
    select: { id: true },
  });

  return NextResponse.json({ success: true });
});
