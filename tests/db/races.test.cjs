/* eslint-disable @typescript-eslint/no-require-imports -- plain CommonJS test code */

// Things that go wrong only when two people act at the same moment. The
// stand-in database cannot show these: they depend on real locks and constraints.

const assert = require("node:assert/strict");
const { after, beforeEach, test } = require("node:test");
const { call, callAs, createWorld, load, PASSWORD, prisma, signIn } = require("./setup.cjs");

const drive = load("app/api/admin/placements/[id]/route");
const registration = load("app/api/student/placements/[id]/registration/route");
const joining = load("app/api/student/subjects/join/route");
const attendance = load("app/api/teacher/attendance/route");
const session = load("app/api/teacher/attendance/sessions/[id]/route");
const register = load("app/api/auth/register/route");
const reset = load("app/api/auth/reset-password/route");
const department = load("app/api/admin/departments/[id]/route");
const { sendAccountLink } = load("lib/account-links");

// Enough tries for the calls to meet at different points.
const ROUNDS = 15;

beforeEach(createWorld);
after(() => prisma.$disconnect());

const statuses = (results) => results.map((result) => result.status).sort();
const post = (handler, body) => call(handler.POST, { method: "POST", body });
const newStudent = (n, extra = {}) => ({
  role: "STUDENT",
  name: "New Student",
  email: `new${n}@example.test`,
  password: PASSWORD,
  rollNumber: "NEW-1",
  department: "CSE",
  batch: "2023-2027",
  semester: 1,
  ...extra,
});

test("a drive is never deleted while a student registers for it", async () => {
  let kept = 0;

  for (let i = 0; i < ROUNDS; i++) {
    await prisma.placement.deleteMany();
    await prisma.placement.create({
      data: {
        id: "drive",
        company: "Acme",
        role: "Engineer",
        description: "-",
        departmentCodes: [],
        deadline: new Date("2099-01-01"),
        // Already tracking it: this path changes a row instead of adding one.
        applications:
          i % 2
            ? { create: { studentId: "st-asha", status: "INTERESTED" } }
            : undefined,
      },
    });

    const params = { id: "drive" };
    const student = await callAs("asha", registration.PUT, { method: "PUT", params });
    const admin = await callAs("admin", drive.DELETE, { method: "DELETE", params });
    const [registered, removed] = await Promise.all([student.running, admin.running]);

    const saved = await prisma.placementApplication.count({
      where: { registeredAt: { not: null } },
    });
    assert.equal(registered.status === 200, saved === 1, "a registration was lost");
    assert.deepEqual(
      [registered.status, removed.status],
      saved ? [200, 409] : [404, 200],
    );
    kept += saved;
  }
  assert.ok(kept > 0, "the student never won, so nothing was tested");
});

test("joining twice at the same moment enrolls once", async () => {
  await prisma.subject.update({ where: { id: "s2" }, data: { joinCode: "ABCDEFG" } });
  await signIn("asha");

  const results = await Promise.all([
    post(joining, { code: "ABCDEFG" }),
    post(joining, { code: "ABCDEFG" }),
    post(joining, { code: "ABCDEFG" }),
  ]);

  assert.deepEqual(statuses(results), [201, 409, 409]);
  assert.equal(await prisma.enrollment.count({ where: { subjectId: "s2" } }), 2);
});

test("the same class saved twice at once is recorded once", async () => {
  await signIn("teacher1");
  const save = (status) =>
    post(attendance, {
      subjectId: "s1",
      date: "2026-01-05",
      period: 1,
      records: [{ studentId: "st-asha", status }],
    });

  const results = await Promise.all([save("PRESENT"), save("ABSENT")]);
  assert.deepEqual(statuses(results), [201, 409]);
  assert.equal(await prisma.attendanceRecord.count(), 1);
  assert.equal(await prisma.attendanceAudit.count(), 1);
});

test("of two corrections made from the same data, one is refused", async () => {
  await signIn("teacher1");
  const { body } = await post(attendance, {
    subjectId: "s1",
    date: "2026-01-05",
    period: 1,
    records: [{ studentId: "st-asha", status: "PRESENT" }],
  });
  const correct = (status) =>
    call(session.PUT, {
      method: "PUT",
      params: { id: body.session.id },
      body: { version: 0, records: [{ studentId: "st-asha", status }] },
    });

  const results = await Promise.all([correct("ABSENT"), correct("LATE")]);
  assert.deepEqual(statuses(results), [200, 409]);
  assert.equal(await prisma.attendanceAudit.count(), 2);
});

test("one password link used twice at once works once", async (t) => {
  t.mock.method(console, "info", () => {});
  const lines = console.info.mock;
  await sendAccountLink(
    new Request("http://localhost:3000/api"),
    { id: "asha", name: "asha", email: "asha@example.test" },
    "RESET_PASSWORD",
  );
  const token = /token=([\w-]+)/.exec(lines.calls.at(-1).arguments[0])[1];
  const use = (newPassword) =>
    post(reset, { token, newPassword, confirmPassword: newPassword });

  const results = await Promise.all([use("first-password"), use("second-password")]);
  assert.deepEqual(statuses(results), [200, 400]);
  assert.equal(await prisma.accountToken.count(), 0);
});

test("a roll number belongs to one account, even in a rush", async (t) => {
  t.mock.method(console, "info", () => {});
  const results = await Promise.all([1, 2, 3, 4].map((n) => post(register, newStudent(n))));

  assert.ok(results.some((result) => result.status === 201));
  assert.ok(results.every((result) => [201, 409].includes(result.status)));
  assert.equal(await prisma.student.count({ where: { rollNumber: "NEW-1" } }), 1);
  // Nothing half-made is left behind.
  const users = await prisma.user.count({ where: { role: "STUDENT" } });
  assert.equal(users, await prisma.student.count());
});

test("a department is never deleted while a student registers in it", async (t) => {
  t.mock.method(console, "info", () => {});

  for (let i = 0; i < 6; i++) {
    await prisma.department.create({ data: { id: `d-${i}`, code: `D${i}`, name: `D${i}` } });
    await signIn("admin");
    const [created, removed] = await Promise.all([
      post(register, newStudent(i, { rollNumber: `R-${i}`, department: `D${i}` })),
      call(department.DELETE, { method: "DELETE", params: { id: `d-${i}` } }),
    ]);

    assert.deepEqual(
      [created.status, removed.status],
      created.status === 201 ? [201, 409] : [400, 200],
    );
  }
});
