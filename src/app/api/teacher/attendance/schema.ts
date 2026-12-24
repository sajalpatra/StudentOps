import { z } from "zod";
import { idSchema } from "@/lib/api";
import { dateOnlySchema, todayDateOnly, toDateOnly } from "@/lib/dates";

export const dateSchema = dateOnlySchema.refine(
  (date) => toDateOnly(date) <= todayDateOnly(),
  "The date cannot be in the future.",
);

export const periodSchema = z.coerce.number().int().min(1).max(8);

export const recordsSchema = z
  .array(
    z.object({
      studentId: idSchema,
      status: z.enum(["PRESENT", "ABSENT", "LATE"]),
    }),
  )
  .min(1, "Mark at least one student.")
  .max(500)
  .refine(
    (records) =>
      new Set(records.map((record) => record.studentId)).size === records.length,
    "A student is listed twice.",
  );
