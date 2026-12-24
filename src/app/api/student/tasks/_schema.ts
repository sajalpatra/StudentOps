import { z } from "zod";
import { dateOnlySchema } from "@/lib/dates";

export const taskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Enter a title.")
    .max(120, "Keep the title under 120 characters."),
  description: z
    .string()
    .trim()
    .max(1000, "Keep the description under 1000 characters.")
    .transform((value) => value || null),
  /** "YYYY-MM-DD", or null for no due date. */
  dueDate: dateOnlySchema.nullable(),
  status: z.enum(["TODO", "IN_PROGRESS", "COMPLETED"]),
});
