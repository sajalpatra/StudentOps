import { z } from "zod";
import { noticeFields } from "@/lib/notice-fields";

export const noticeSchema = z.object({
  ...noticeFields,
  // null means the whole college.
  departmentCode: z.string().trim().min(1).max(80).nullable(),
});
