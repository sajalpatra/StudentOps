import { z } from "zod";
import { noticeFields } from "@/lib/notice-fields";

export const noticeSchema = z.object(noticeFields);
