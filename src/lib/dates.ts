// Calendar days (sessionDate, dueDate, deadline) are stored as midnight UTC.
// "Today" and everything shown on screen use Indian time.

import { z } from "zod";

const TIME_ZONE = "Asia/Kolkata";
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

/** The YYYY-MM-DD part, e.g. for the value of <input type="date">. */
export function toDateOnly(value: Date | string): string {
  return new Date(value).toISOString().slice(0, 10);
}

/** "2026-12-24" -> midnight UTC of that day. Returns null if it is not a real date. */
export function parseDateOnly(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;

  const date = new Date(`${value}T00:00:00.000Z`);

  // new Date() turns 30 February into 2 March, so compare it back.
  if (Number.isNaN(date.getTime()) || toDateOnly(date) !== value) return null;

  return date;
}

/** Zod field: accepts "YYYY-MM-DD" and outputs a Date at midnight UTC. */
export const dateOnlySchema = z.string().transform((value, context) => {
  const date = parseDateOnly(value);

  if (!date) {
    context.addIssue({ code: "custom", message: "Enter a valid date." });
    return z.NEVER;
  }

  return date;
});

export function todayDateOnly(): string {
  return toDateOnly(new Date(Date.now() + IST_OFFSET_MS));
}

/** For queries: { deadline: { gte: startOfToday() } } keeps today's items. */
export function startOfToday(): Date {
  return new Date(`${todayDateOnly()}T00:00:00.000Z`);
}

/** True once the whole day is over: something due today is not overdue. */
export function isPastDay(value: Date | string): boolean {
  return toDateOnly(value) < todayDateOnly();
}

/** 24 Dec 2026 */
export function formatDate(value: Date | string): string {
  return new Date(value).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: TIME_ZONE,
  });
}

/** 24 Dec 2026, 3:15 pm. For timestamps such as createdAt, not calendar days. */
export function formatDateTime(value: Date | string): string {
  return new Date(value).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: TIME_ZONE,
  });
}
