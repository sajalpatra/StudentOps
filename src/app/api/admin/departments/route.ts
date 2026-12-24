import { NextResponse } from "next/server";
import { z } from "zod";
import { parseBody, route } from "@/lib/api";
import { authorize } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { assertDepartmentCodeFree, codeSchema, nameSchema } from "./_schema";

const createSchema = z.object({
  code: codeSchema.transform((code) => code.toUpperCase()),
  name: nameSchema,
});

export const POST = route(async (request) => {
  const { denied } = await authorize("ADMIN");
  if (denied) return denied;

  const data = await parseBody(request, createSchema);
  await assertDepartmentCodeFree(data.code);

  await prisma.department.create({ data, select: { id: true } });

  return NextResponse.json({ success: true }, { status: 201 });
});
