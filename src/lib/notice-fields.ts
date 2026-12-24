// Shared by the admin and teacher notice APIs and their forms, so that an admin
// can always save a notice a teacher wrote.

import { z } from "zod";

export const NOTICE_TITLE_MAX = 150;
export const NOTICE_BODY_MAX = 5000;

export const noticeFields = {
  title: z.string().trim().min(1, "Enter a title.").max(NOTICE_TITLE_MAX),
  body: z.string().trim().min(1, "Enter a message.").max(NOTICE_BODY_MAX),
};
