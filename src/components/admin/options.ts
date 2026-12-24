export const SEMESTERS = Array.from({ length: 12 }, (_, index) => index + 1);

/** Keeps a record's current value selectable even if it left the list. */
export function withCurrent(values: string[], current?: string | null) {
  return current && !values.includes(current) ? [current, ...values] : values;
}
