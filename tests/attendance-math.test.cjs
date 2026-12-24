/* eslint-disable @typescript-eslint/no-require-imports -- plain CommonJS test code */

const assert = require("node:assert/strict");
const { beforeEach, test } = require("node:test");
const { load } = require("./helpers/setup.cjs");
const { insert } = require("./helpers/fake-prisma.cjs");
const { createWorld, day } = require("./helpers/world.cjs");

const {
  attendancePercentage,
  isBelowTarget,
  summarizeAttendance,
} = load("lib/attendance");
const { getAttendance } = load("app/api/student/_lib/data");
const { parseDateOnly, isPastDay, todayDateOnly } = load("lib/dates");

beforeEach(createWorld);

const marks = (text) =>
  [...text].map((letter) => ({
    status: { P: "PRESENT", A: "ABSENT", L: "LATE" }[letter],
  }));

test("the percentage is a whole number, and 0 when there are no classes", () => {
  assert.equal(attendancePercentage(0, 0), 0);
  assert.equal(attendancePercentage(3, 4), 75);
  assert.equal(attendancePercentage(2, 3), 67);
});

test("only PRESENT counts; LATE does not", () => {
  assert.deepEqual(summarizeAttendance(marks("PLLA")), {
    total: 4,
    present: 1,
    absent: 1,
    late: 2,
    percentage: 25,
  });
});

test("below target uses the exact counts, not the rounded percentage", () => {
  assert.equal(isBelowTarget(3, 4), false); // exactly 75%
  assert.equal(attendancePercentage(41, 55), 75); // 74.5% is shown as 75%
  assert.equal(isBelowTarget(41, 55), true);
  assert.equal(isBelowTarget(0, 0), false);
});

test("classes needed is the smallest number that reaches the target", async () => {
  // 1 present out of 4: (1 + 8) / (4 + 8) is exactly 75%.
  marks("PAAL").forEach(({ status }, index) => {
    const session = insert("attendanceSession", {
      subjectId: "s1",
      sessionDate: day(`2026-01-0${index + 1}`),
    });
    insert("attendanceRecord", { sessionId: session.id, studentId: "st-asha", status });
  });

  const { overall, subjects } = await getAttendance("st-asha");

  assert.equal(overall.percentage, 25);
  assert.equal(overall.classesNeeded, 8);
  assert.equal(subjects.length, 1);
});

test("calendar days are midnight UTC, and impossible dates are refused", () => {
  assert.equal(parseDateOnly("2026-12-24").toISOString(), "2026-12-24T00:00:00.000Z");
  assert.equal(parseDateOnly("2026-02-30"), null);
  assert.equal(parseDateOnly("24/12/2026"), null);
  // Something due today is not overdue yet.
  assert.equal(isPastDay(parseDateOnly(todayDateOnly())), false);
});
