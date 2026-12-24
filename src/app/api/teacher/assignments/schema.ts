import { z } from "zod";
import { ApiError } from "@/lib/api";
import { dateOnlySchema, isPastDay } from "@/lib/dates";

export const assignmentSchema = z.object({
  title: z.string().trim().min(1, "Enter a title.").max(120),
  description: z
    .string()
    .trim()
    .max(2000)
    .transform((text) => text || null),
  dueDate: dateOnlySchema,
});

export function assertNotPast(dueDate: Date) {
  if (!isPastDay(dueDate)) return;

  const message = "The deadline cannot be in the past.";
  throw new ApiError(400, message, { dueDate: [message] });
}
