// The short code a teacher shares so that students can join a subject.

import { randomInt } from "node:crypto";

// Without 0, O, 1, I and L, which are easy to mix up on a whiteboard.
const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const LENGTH = 7;

export function createJoinCode(): string {
  return Array.from(
    { length: LENGTH },
    () => LETTERS[randomInt(LETTERS.length)],
  ).join("");
}

/** What the student typed, without spaces or dashes and in capitals. */
export function cleanJoinCode(input: string): string {
  return input.replace(/[\s-]/g, "").toUpperCase();
}
