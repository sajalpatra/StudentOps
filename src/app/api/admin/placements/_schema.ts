import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { holdDepartment } from "@/lib/academics";
import { ApiError } from "@/lib/api";
import { dateOnlySchema } from "@/lib/dates";

export const placementSchema = z.object({
  company: z.string().trim().min(1, "Enter the company.").max(120),
  role: z.string().trim().min(1, "Enter the job role.").max(120),
  description: z.string().trim().min(1, "Enter a description.").max(4000),
  eligibility: z.string().trim().max(500).nullable(),
  minSemester: z.number().int().min(1).max(12).nullable(),
  // [] means every department. Required, so it is never stored as NULL.
  departmentCodes: z
    .array(z.string().trim().min(1).max(80))
    .max(50)
    .transform((codes) => [...new Set(codes)]),
  deadline: dateOnlySchema,
  // Only web links: a "javascript:" URL would run code when a student clicks it.
  applyUrl: z
    .url({ protocol: /^https?$/, error: "Enter a full http(s) link." })
    .max(500)
    .nullable(),
});

/** Call in the transaction that saves the placement. */
export async function assertDepartments(
  tx: Prisma.TransactionClient,
  codes: string[],
) {
  for (const code of codes) {
    if (!(await holdDepartment(tx, code))) {
      throw new ApiError(400, "Choose departments from the list.", {
        departmentCodes: ["Unknown department."],
      });
    }
  }
}
