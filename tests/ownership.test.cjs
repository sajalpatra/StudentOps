/* eslint-disable @typescript-eslint/no-require-imports -- plain CommonJS test code */

// Nobody can read or change what belongs to someone else.

const assert = require("node:assert/strict");
const { beforeEach, test } = require("node:test");
const { call, db, load, signIn } = require("./helpers/setup.cjs");
const { insert } = require("./helpers/fake-prisma.cjs");
const { createWorld, day } = require("./helpers/world.cjs");

const tasks = load("app/api/student/tasks/route");
const task = load("app/api/student/tasks/[id]/route");
const notices = load("app/api/student/notices/route");
const placements = load("app/api/student/placements/route");
const roster = load("app/api/teacher/attendance/route");
const sessions = load("app/api/teacher/attendance/sessions/route");
const session = load("app/api/teacher/attendance/sessions/[id]/route");
const history = load("app/api/teacher/attendance/sessions/[id]/history/route");
const assignments = load("app/api/teacher/assignments/route");
const assignment = load("app/api/teacher/assignments/[id]/route");
const subject = load("app/api/admin/subjects/[id]/route");

beforeEach(createWorld);

const snapshot = () => structuredClone(db);

/** The request is answered with `status` and nothing in the database changes. */
async function refused(handler, options, status = 404) {
  const before = snapshot();
  const response = await call(handler, options);

  assert.equal(response.status, status, JSON.stringify(response.body));
  assert.deepEqual(snapshot(), before);
}

test("a student cannot change or delete another student's task", async () => {
  signIn("bina");
  const params = { id: "asha-task" };

  await refused(task.PATCH, { method: "PATCH", params, body: { status: "COMPLETED" } });
  await refused(task.DELETE, { method: "DELETE", params });
  assert.deepEqual((await call(tasks.GET)).body.tasks, []);
});

test("a student can change their own task without losing other fields", async () => {
  signIn("asha");

  const response = await call(task.PATCH, {
    method: "PATCH",
    params: { id: "asha-task" },
    body: { status: "COMPLETED" },
  });

  assert.equal(response.status, 200);
  assert.equal(db.task[0].status, "COMPLETED");
  assert.equal(db.task[0].description, "Private notes");
});

test("a studentId sent by the browser is ignored", async () => {
  signIn("bina");

  const response = await call(tasks.POST, {
    method: "POST",
    body: {
      title: "Mine",
      description: "",
      dueDate: null,
      status: "TODO",
      studentId: "st-asha",
    },
  });

  assert.equal(response.status, 201);
  assert.equal(db.task.at(-1).studentId, "st-bina");
});

test("a student sees only college-wide and own-department notices and placements", async () => {
  for (const departmentCode of [null, "CSE", "ECE"]) {
    insert("notice", { title: String(departmentCode), body: "-", departmentCode });
    insert("placement", {
      company: String(departmentCode),
      role: "-",
      description: "-",
      departmentCodes: departmentCode ? [departmentCode] : [],
      minSemester: null,
      applyUrl: "javascript:alert(1)",
      deadline: day("2099-01-01"),
    });
  }
  signIn("asha");

  const seenNotices = (await call(notices.GET)).body.notices;
  const seenPlacements = (await call(placements.GET)).body.placements;

  assert.deepEqual(seenNotices.map((n) => n.title).sort(), ["CSE", "null"]);
  assert.deepEqual(seenPlacements.map((p) => p.company).sort(), ["CSE", "null"]);
  // A link that is not http(s) is never handed to the page.
  assert.ok(seenPlacements.every((p) => p.applyUrl === null));
});

test("a teacher cannot see or mark another teacher's subject", async () => {
  signIn("teacher2");
  const date = "2026-01-05";
  const records = [{ studentId: "st-asha", status: "PRESENT" }];

  await refused(roster.GET, { path: `/api?subjectId=s1&date=${date}&period=1` });
  await refused(sessions.GET, { path: "/api?subjectId=s1" });
  await refused(roster.POST, {
    method: "POST",
    body: { subjectId: "s1", date, period: 1, records },
  });
});

test("a teacher cannot edit or read the history of another teacher's class", async () => {
  insert("attendanceSession", { id: "class1", subjectId: "s1", sessionDate: day("2026-01-05") });
  signIn("teacher2");
  const params = { id: "class1" };

  await refused(session.PUT, {
    method: "PUT",
    params,
    body: { version: 0, records: [{ studentId: "st-asha", status: "ABSENT" }] },
  });
  await refused(history.GET, { params });
});

test("a teacher cannot touch another teacher's assignments", async () => {
  signIn("teacher2");
  const params = { id: "s1-work" };
  const body = { title: "Changed", description: "", dueDate: "2099-02-02" };

  await refused(assignment.GET, { params });
  await refused(assignment.PATCH, { method: "PATCH", params, body });
  await refused(assignment.DELETE, { method: "DELETE", params });
  await refused(assignments.POST, { method: "POST", body: { ...body, subjectId: "s1" } });

  const listed = (await call(assignments.GET)).body.assignments;
  assert.deepEqual(listed.map((a) => a.id), ["s2-work"]);
});

test("students and teachers cannot use admin or each other's APIs", async () => {
  const remove = { method: "DELETE", params: { id: "s1" } };

  signIn("teacher1");
  await refused(subject.DELETE, remove, 403);
  await refused(tasks.GET, {}, 403);

  signIn("asha");
  await refused(subject.DELETE, remove, 403);
  await refused(assignments.GET, {}, 403);
});

test("an admin cannot delete a subject that has academic records", async () => {
  signIn("admin");

  // s1 has an assignment.
  await refused(subject.DELETE, { method: "DELETE", params: { id: "s1" } }, 409);
});

test("classmates shows names and shared subjects, and nothing else", async () => {
  const classmates = load("app/api/student/classmates/route");
  insert("enrollment", { studentId: "st-bina", subjectId: "s1" });
  signIn("asha");

  const { status, body } = await call(classmates.GET);

  assert.equal(status, 200);
  // Bina shares s1. Her other subject, s2, and Asha herself are not listed.
  assert.deepEqual(body.classmates, [{ name: "bina", subjects: ["s1"] }]);
    const text = JSON.stringify(body);
  assert.ok(!text.includes("@") && !/rollNumber|password|email/.test(text), text);
});

test("classmates is for students only", async () => {
  const classmates = load("app/api/student/classmates/route");

  signIn("teacher1");
  assert.equal((await call(classmates.GET)).status, 403);
});
