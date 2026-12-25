/* eslint-disable @typescript-eslint/no-require-imports -- plain CommonJS test code */

// Turning work in, grading it, and who may see it.

const assert = require("node:assert/strict");
const { beforeEach, test } = require("node:test");
const { call, db, load, signIn } = require("./helpers/setup.cjs");
const { insert } = require("./helpers/fake-prisma.cjs");
const { createWorld } = require("./helpers/world.cjs");

const work = load("app/api/student/assignments/[id]/submission/route");
const mine = load("app/api/student/assignments/route");
const download = load("app/api/submissions/[id]/file/route");
const teacherView = load("app/api/teacher/assignments/[id]/route");
const grading = load("app/api/teacher/assignments/[id]/submissions/[studentId]/route");

beforeEach(createWorld);

/** Sends the upload form the way the browser does. */
async function turnIn(id, { answer, name, content = "print(1)", removeFile } = {}) {
  const form = new FormData();
  if (answer) form.set("answer", answer);
  if (name) form.set("file", new File([content], name));
  if (removeFile) form.set("removeFile", "1");
  const request = new Request("http://localhost:3000/api", {
    method: "POST",
    headers: { host: "localhost:3000" },
    body: form,
  });
  const response = await work.POST(request, { params: Promise.resolve({ id }) });

  return response.status;
}

const unsubmit = () =>
  call(work.DELETE, { method: "DELETE", params: { id: "s1-work" } });
const grade = (value, feedback = "", studentId = "st-asha") =>
  call(grading.PUT, {
    method: "PUT",
    params: { id: "s1-work", studentId },
    body: { grade: value, feedback },
  });
const fetchFile = (id) =>
  download.GET(new Request("http://localhost:3000/api"), {
    params: Promise.resolve({ id }),
  });
const teacherSees = async () =>
  (await call(teacherView.GET, { params: { id: "s1-work" } })).body.students[0];
const saved = () => db.assignmentSubmission[0];

test("work can be turned in, but only for the student's own subjects", async () => {
  signIn("asha");

  assert.equal(await turnIn("s2-work", { answer: "x" }), 404);
  assert.equal(await turnIn("s1-work", { answer: "Done", name: "../a.py" }), 200);
  assert.equal(saved().studentId, "st-asha");
  assert.equal(saved().fileName, "a.py");
  assert.equal(await turnIn("s1-work", { answer: "again" }), 409);

  const [item] = (await call(mine.GET)).body.assignments;
  assert.equal(item.status, "COMPLETED");
  assert.equal(item.fileName, "a.py");
  assert.equal(item.fileData, undefined);
});

test("dangerous or oversized files are refused", async () => {
  signIn("asha");

  for (const name of ["page.html", "run.exe", "icon.svg", "noextension"]) {
    assert.equal(await turnIn("s1-work", { name }), 400, name);
  }
  const content = new Uint8Array(5 * 1024 * 1024 + 1);
  assert.equal(await turnIn("s1-work", { name: "big.zip", content }), 400);
  assert.equal(db.assignmentSubmission.length, 0);
});

test("a file is readable only by its student and that subject's teacher", async () => {
  signIn("asha");
  await turnIn("s1-work", { name: "a.py" });
  const { id } = saved();

  const own = await fetchFile(id);
  assert.equal(own.status, 200);
  assert.equal(await own.text(), "print(1)");
  assert.match(own.headers.get("content-disposition"), /^attachment/);

  signIn("teacher1");
  assert.equal((await fetchFile(id)).status, 200);
  for (const [user, status] of [["bina", 404], ["teacher2", 404], ["admin", 403]]) {
    signIn(user);
    assert.equal((await fetchFile(id)).status, status, user);
  }
});

test("a draft taken back is hidden from the teacher", async () => {
  signIn("asha");
  await turnIn("s1-work", { answer: "Draft", name: "a.py" });
  await unsubmit();

  signIn("teacher1");
  const seen = await teacherSees();
  assert.equal(seen.answer, null);
  assert.equal(seen.submissionId, null);
  assert.equal((await fetchFile(saved().id)).status, 404);
  assert.equal((await grade(90)).status, 409);

  // The student still has it, and can turn it in again with the same file.
  signIn("asha");
  assert.equal(await turnIn("s1-work", { answer: "Final" }), 200);
  assert.equal(saved().fileName, "a.py");
});

test("a grade locks the work and only the subject's teacher can give it", async () => {
  signIn("asha");
  await turnIn("s1-work", { answer: "Done" });
  assert.equal((await grade(100)).status, 403);

  signIn("teacher2");
  assert.equal((await grade(10)).status, 404);
  signIn("teacher1");
  assert.equal((await grade(101)).status, 400);
  assert.equal((await grade(80, "Good")).status, 200);

  signIn("asha");
  assert.equal((await unsubmit()).status, 409);
  assert.equal(await turnIn("s1-work", { answer: "Better" }), 409);
  const [item] = (await call(mine.GET)).body.assignments;
  assert.deepEqual([item.grade, item.feedback], [80, "Good"]);
});

test("work sent back can be changed and turned in again", async () => {
  signIn("asha");
  await turnIn("s1-work", { answer: "Done" });

  signIn("teacher1");
  assert.equal((await grade(null)).status, 400);
  assert.equal((await grade(null, "Add tests")).status, 200);

  signIn("asha");
  const [item] = (await call(mine.GET)).body.assignments;
  assert.deepEqual([item.status, item.feedback], ["IN_PROGRESS", "Add tests"]);
  assert.equal(await turnIn("s1-work", { answer: "With tests" }), 200);
  assert.equal(saved().feedback, null);
});

test("a student who left the subject cannot be graded", async () => {
  signIn("asha");
  await turnIn("s1-work", { answer: "Done" });
  insert("enrollment", { studentId: "st-bina", subjectId: "s1" });
  db.enrollment = db.enrollment.filter((e) => e.studentId !== "st-asha");

  signIn("teacher1");
  assert.equal((await grade(50)).status, 409);
});
