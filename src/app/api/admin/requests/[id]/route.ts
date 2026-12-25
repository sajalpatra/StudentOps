import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError, idSchema, parseBody, parseParams, route } from "@/lib/api";
import { authorize } from "@/lib/guards";
import { logger } from "@/lib/logger";
import { prisma } from "@/lib/prisma";

const bodySchema = z.object({ action: z.enum(["approve", "reject"]) });

export const PATCH = route<{ id: string }>(async (request, context) => {
  const { user, denied } = await authorize("ADMIN");
  if (denied) return denied;

  const { id } = await parseParams(context.params, z.object({ id: idSchema }));
  const { action } = await parseBody(request, bodySchema);

  // Only a waiting account matches, so this can never remove one in use.
  const where = { id, pendingApproval: true };
  const { count } =
    action === "approve"
      ? await prisma.user.updateMany({
          where,
          data: { isActive: true, pendingApproval: false },
        })
      : await prisma.user.deleteMany({ where });
  if (count === 0) throw new ApiError(404, "Request not found.");

  logger.info(`Account request: ${action}`, { userId: id, adminId: user.id });

  return NextResponse.json({ success: true });
});
