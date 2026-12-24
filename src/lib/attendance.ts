// The only place attendance percentages are calculated.

import type { AttendanceStatus } from "@prisma/client";

export const ATTENDANCE_TARGET = 75;

export type AttendanceSummary = {
  total: number;
  present: number;
  absent: number;
  late: number;
  percentage: number;
};

/** Whole number 0-100. Returns 0 when there are no classes, so check total too. */
export function attendancePercentage(present: number, total: number): number {
  return total === 0 ? 0 : Math.round((present / total) * 100);
}

/**
 * The one "below target" rule. It uses the exact counts: 41 of 55 is 74.5%,
 * which shows as 75% but is still below.
 */
export function isBelowTarget(present: number, total: number): boolean {
  return total > 0 && present * 100 < ATTENDANCE_TARGET * total;
}

/** Only PRESENT counts towards the percentage; LATE does not. */
export function summarizeAttendance(
  records: { status: AttendanceStatus }[],
): AttendanceSummary {
  const count = (status: AttendanceStatus) =>
    records.filter((record) => record.status === status).length;

  const present = count("PRESENT");

  return {
    total: records.length,
    present,
    absent: count("ABSENT"),
    late: count("LATE"),
    percentage: attendancePercentage(present, records.length),
  };
}
