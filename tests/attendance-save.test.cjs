/* eslint-disable @typescript-eslint/no-require-imports -- plain CommonJS test code */

// Saving attendance: one class per date and period, and no save from stale data.

const assert = require("node:assert/strict");
const { beforeEach, test } = require("node:test");
const { call, db, load, signIn } = require("./helpers/setup.cjs");
const { insert } = require("./helpers/fake-prisma.cjs");
const { createWorld } = require("./helpers/world.cjs");

const roster = load("app/api/teacher/attendance/route");
const session = load("app/api/teacher/attendance/sessions/[id]/route");

beforeEach(() => {
  createWorld();
  signIn("teacher1");
});

const mark = (status) => [{ studentId: "st-asha", status }];

const create = (changes = {}) =>
  call(roster.POST, {
    method: "POST",
    body: {
      subjectId: "s1",
      date: "2026-01-05",
      period: 1,
      records: mark("PRESENT"),
      ...changes,
    },
  });

const save = (id, version, records) =>
  call(session.PUT, { method: "PUT", params: { id }, body: { version, records } });

test("a new class is stored at midnight UTC with an audit entry", async () => {
  const response = await create();

  assert.equal(response.status, 201);
  assert.equal(response.body.session.version, 0);
  assert.equal(db.attendanceSession[0].sessionDate.toISOString(), "2026-01-05T00:00:00.000Z");
  assert.equal(db.attendanceAudit.length, 1);
  assert.equal(db.attendanceAudit[0].changedById, "teacher1");
});

test("the same date and period cannot be recorded twice", async () => {
  await create();

  const again = await create({ records: mark("ABSENT") });

  assert.equal(again.status, 409);
  assert.equal(db.attendanceSession.length, 1);
  assert.equal(db.attendanceRecord[0].status, "PRESENT");
  // Another period of the same day is fine.
  assert.equal((await create({ period: 2 })).status, 201);
});

test("a future date and a student list that does not match are refused", async () => {
  assert.equal((await create({ date: "2999-01-01" })).status, 400);
  assert.equal(
    (await create({ records: [{ studentId: "st-bina", status: "PRESENT" }] })).status,
    409,
  );
  assert.equal(db.attendanceSession.length, 0);
});

test("a save from an old version is rejected and changes nothing", async () => {
  const { id } = (await create()).body.session;

  const first = await save(id, 0, mark("ABSENT"));
  assert.equal(first.status, 200);
  assert.equal(first.body.version, 1);

  const stale = await save(id, 0, mark("LATE"));
  assert.equal(stale.status, 409);
  assert.equal(db.attendanceRecord[0].status, "ABSENT");
  assert.equal(db.attendanceSession[0].version, 1);
  // Only the creation and the first edit are in the history.
  assert.deepEqual(
    db.attendanceAudit.map((a) => [a.oldStatus ?? null, a.newStatus]),
    [[null, "PRESENT"], ["PRESENT", "ABSENT"]],
  );
});

test("of two saves made at the same moment, only one wins", async () => {
  const { id } = (await create()).body.session;

  const results = await Promise.all([
    save(id, 0, mark("ABSENT")),
    save(id, 0, mark("LATE")),
  ]);

  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
  assert.equal(db.attendanceSession[0].version, 1);
  assert.equal(db.attendanceAudit.length, 2);
});

test("a failed save does not use up the version", async () => {
  const { id } = (await create()).body.session;
  insert("user", { id: "other", email: "other@example.test", password: "-" });

  const bad = await save(id, 0, [{ studentId: "st-bina", status: "PRESENT" }]);

  assert.equal(bad.status, 400);
  assert.equal(db.attendanceSession[0].version, 0);
  assert.equal((await save(id, 0, mark("LATE"))).status, 200);
});
