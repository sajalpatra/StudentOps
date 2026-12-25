/* eslint-disable @typescript-eslint/no-require-imports -- plain CommonJS test code */

// Joining a subject with the code its teacher shares.

const assert = require("node:assert/strict");
const { beforeEach, test } = require("node:test");
const { call, db, load, signIn, signOut } = require("./helpers/setup.cjs");
const { createWorld } = require("./helpers/world.cjs");
const { resetRateLimit } = load("lib/rate-limit");
const { createJoinCode } = load("lib/join-code");

const codes = load("app/api/teacher/subjects/[id]/join-code/route");
const joining = load("app/api/student/subjects/join/route");

beforeEach(() => {
  createWorld();
  for (const id of ["asha", "bina"]) resetRateLimit(`join:${id}`);
});

const makeCode = (id) => call(codes.POST, { method: "POST", params: { id } });
const turnOff = (id) => call(codes.DELETE, { method: "DELETE", params: { id } });
const join = (code, extra) =>
  call(joining.POST, { method: "POST", body: { code, ...extra } });
const enrolled = (studentId, subjectId) =>
  db.enrollment.filter(
    (row) => row.studentId === studentId && row.subjectId === subjectId,
  ).length;

test("a student joins with the teacher's code, only once", async () => {
  signIn("teacher2");
  const { joinCode } = (await makeCode("s2")).body;
  assert.match(joinCode, /^[A-Z2-9]{7}$/);

  signIn("asha");
  // Typed in small letters with a dash and spaces.
  const typed = ` ${joinCode.slice(0, 3)}-${joinCode.slice(3)} `.toLowerCase();
  const joined = await join(typed, { studentId: "st-bina" });
  assert.equal(joined.status, 201);
  assert.deepEqual(joined.body, { subject: { name: "s2" } });
  assert.equal(enrolled("st-asha", "s2"), 1);

  assert.equal((await join(joinCode)).status, 409);
  assert.equal(enrolled("st-asha", "s2"), 1);
});

test("only the subject's teacher can make or turn off its code", async () => {
  for (const [user, status] of [["teacher1", 404], ["asha", 403], ["admin", 403]]) {
    signIn(user);
    assert.equal((await makeCode("s2")).status, status, user);
    assert.equal((await turnOff("s2")).status, status, user);
  }
  assert.equal(db.subject.find((s) => s.id === "s2").joinCode ?? null, null);
});

test("an old or switched-off code stops working, and nobody is removed", async () => {
  signIn("teacher2");
  const first = (await makeCode("s2")).body.joinCode;
  signIn("asha");
  assert.equal((await join(first)).status, 201);

  signIn("teacher2");
  const second = (await makeCode("s2")).body.joinCode;
  await turnOff("s2");
  assert.equal(enrolled("st-asha", "s2"), 1);

  db.enrollment = db.enrollment.filter((row) => row.studentId !== "st-asha");
  signIn("asha");
  assert.equal((await join(first)).status, 404);
  assert.equal((await join(second)).status, 404);
  // A subject with no code cannot be joined by sending nothing.
  assert.equal((await join("  ")).status, 400);
  assert.equal((await join(null)).status, 400);
  assert.equal(enrolled("st-asha", "s2"), 0);
});

test("only students can join", async () => {
  signIn("teacher2");
  const { joinCode } = (await makeCode("s2")).body;

  assert.equal((await join(joinCode)).status, 403);
  signOut();
  assert.equal((await join(joinCode)).status, 401);
});

test("guessing codes is limited, but right ones do not count", async () => {
  signIn("teacher2");
  const { joinCode } = (await makeCode("s2")).body;

  signIn("bina");
  for (let i = 0; i < 15; i++) assert.equal((await join(joinCode)).status, 409);
  for (let i = 0; i < 10; i++) assert.equal((await join("WRONG22")).status, 404);
  assert.equal((await join("WRONG22")).status, 429);
  assert.equal((await join(joinCode)).status, 429);
});

test("codes have no letters that look alike", () => {
  const all = Array.from({ length: 500 }, createJoinCode);

  assert.ok(all.every((code) => /^[A-HJKMNP-Z2-9]{7}$/.test(code)));
  assert.equal(new Set(all).size, 500);
});
