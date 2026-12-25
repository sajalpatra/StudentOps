/* eslint-disable @typescript-eslint/no-require-imports -- plain CommonJS test code */

// Every API that loads a screen, run against real PostgreSQL. A query that the
// database refuses would otherwise be noticed only by a user.

const assert = require("node:assert/strict");
const { after, before, test } = require("node:test");
const { call, createWorld, load, prisma, signIn } = require("./setup.cjs");

const get = (route, options) => call(load(`app/api/${route}/route`).GET, options);
const FILE = Uint8Array.from({ length: 3000 }, (_, i) => i % 256);

before(async () => {
  await createWorld();
  await prisma.attendanceSession.create({
    data: {
      id: "class",
      subjectId: "s1",
      sessionDate: new Date("2026-01-05"),
      createdById: "teacher1",
      records: {
        create: {
          studentId: "st-asha",
          status: "PRESENT",
          changes: { create: { changedById: "teacher1", newStatus: "PRESENT" } },
        },
      },
    },
  });
  await prisma.placementApplication.create({
    data: {
      studentId: "st-asha",
      placementId: "drive",
      status: "APPLIED",
      registeredAt: new Date(),
    },
  });
  await prisma.notice.create({
    data: { title: "Hello", body: "-", authorId: "admin" },
  });
  await prisma.task.create({ data: { studentId: "st-asha", title: "Read" } });
  await prisma.assignmentSubmission.create({
    data: {
      id: "sub",
      assignmentId: "s1-work",
      studentId: "st-asha",
      status: "COMPLETED",
      fileName: "work.zip",
      fileSize: FILE.length,
      fileData: FILE,
    },
  });
});
after(() => prisma.$disconnect());

const id = (value) => ({ params: { id: value } });
const SCREENS = {
  admin: [
    ["admin/academics"],
    ["admin/alerts"],
    ["admin/notices"],
    ["admin/placements"],
    ["admin/placements/[id]/registrations", id("drive")],
    ["admin/requests"],
    ["admin/students", { path: "/api?search=ash&status=active&notInSubject=s2" }],
    ["admin/subjects"],
    ["admin/subjects/[id]/enrollments", id("s1")],
    ["admin/teachers"],
  ],
  asha: [
    ["student/assignments"],
    ["student/attendance"],
    ["student/classmates"],
    ["student/dashboard"],
    ["student/notices"],
    ["student/placements"],
    ["student/profile"],
    ["student/tasks"],
  ],
  teacher1: [
    ["teacher/assignments"],
    ["teacher/assignments/[id]", id("s1-work")],
    ["teacher/attendance", { path: "/api?subjectId=s1&date=2026-01-05&period=1" }],
    ["teacher/attendance/sessions", { path: "/api?subjectId=s1" }],
    ["teacher/attendance/sessions/[id]/history", id("class")],
    ["teacher/notices"],
    ["teacher/students", { path: "/api?subjectId=s1" }],
  ],
};

for (const [user, screens] of Object.entries(SCREENS)) {
  for (const [route, options] of screens) {
    test(`${route} loads`, async () => {
      await signIn(user);
      const { status, body } = await get(route, options);

      assert.equal(status, 200, JSON.stringify(body));
      assert.doesNotMatch(JSON.stringify(body), /\$2[aby]\$|fileData|joinCode/);
    });
  }
}

test("search ignores capitals and the filters combine", async () => {
  await signIn("admin");
  const find = async (query) =>
    (await get("admin/students", { path: `/api?${query}` })).body.students.map(
      (student) => student.id,
    );

  assert.deepEqual(await find("search=AsHa"), ["st-asha"]);
  assert.deepEqual(await find("search=st-&department=ECE"), ["st-bina"]);
  assert.deepEqual(await find("search=a&notInSubject=s1"), ["st-bina"]);
});

test("an uploaded file comes back byte for byte", async () => {
  await signIn("teacher1");
  const response = await load("app/api/submissions/[id]/file/route").GET(
    new Request("http://localhost:3000/api"),
    { params: Promise.resolve({ id: "sub" }) },
  );

  assert.deepEqual(new Uint8Array(await response.arrayBuffer()), FILE);
});

test("the health check reaches the database", async () => {
  assert.equal((await load("app/api/health/route").GET()).status, 200);
});
