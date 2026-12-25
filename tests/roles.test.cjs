/* eslint-disable @typescript-eslint/no-require-imports -- plain CommonJS test code */

// Who can get which kind of account, and placement drive registration.

const assert = require("node:assert/strict");
const { beforeEach, test } = require("node:test");
const { call, db, load, signIn } = require("./helpers/setup.cjs");
const { insert } = require("./helpers/fake-prisma.cjs");
const { createWorld, PASSWORD } = require("./helpers/world.cjs");

const register = load("app/api/auth/register/route");
const login = load("app/api/auth/login/route");
const requests = load("app/api/admin/requests/route");
const decide = load("app/api/admin/requests/[id]/route");
const officer = load("app/api/admin/officers/[id]/route");
const teachers = load("app/api/admin/teachers/route");
const drives = load("app/api/admin/placements/route");
const drive = load("app/api/admin/placements/[id]/route");
const applicants = load("app/api/admin/placements/[id]/registrations/route");
const verdict = load("app/api/admin/placements/[id]/registrations/[studentId]/route");
const registration = load("app/api/student/placements/[id]/registration/route");
const tracking = load("app/api/student/placements/[id]/application/route");
const myDrives = load("app/api/student/placements/route");

beforeEach(createWorld);

const post = (handler, body) => call(handler, { method: "POST", body });
const account = (role, email, extra = {}) =>
  post(register.POST, {
    role,
    name: "New Person",
    email,
    password: "a-long-password",
    ...extra,
  });
const signInWith = (email, password, role) =>
  post(login.POST, { email, password, role });
const userBy = (email) => db.user.find((user) => user.email === email);
const review = (id, action) =>
  call(decide.PATCH, { method: "PATCH", params: { id }, body: { action } });

function addDrive(id, extra = {}) {
  insert("placement", {
    id,
    company: id,
    role: "Engineer",
    description: "-",
    eligibility: null,
    minSemester: null,
    departmentCodes: [],
    deadline: new Date(Date.now() + 5 * 86_400_000),
    applyUrl: null,
    ...extra,
  });
}

function addOfficer() {
  insert("user", {
    id: "officer",
    email: "officer@example.test",
    name: "officer",
    role: "PLACEMENT",
    password: db.user[0].password,
  });
}

test("a teacher signs in only when approved and the email is confirmed", async () => {
  const email = "new.teacher@example.test";
  const made = await account("TEACHER", email, { employeeId: "t9", department: "CSE" });
  assert.equal(made.status, 201);
  assert.equal(made.body.pending, true);
  assert.equal(userBy(email).isActive, false);

  assert.equal((await signInWith(email, "a-long-password", "TEACHER")).status, 403);
  signIn("admin");
  const listed = (await call(teachers.GET)).body.teachers;
  assert.ok(listed.every((t) => t.user.email !== email));
  assert.equal((await call(requests.GET)).body.requests.length, 1);

  assert.equal((await review(userBy(email).id, "approve")).status, 200);
  const unconfirmed = await signInWith(email, "a-long-password", "TEACHER");
  assert.equal(unconfirmed.status, 403);
  assert.ok(unconfirmed.body.details.unverified);

  userBy(email).emailVerifiedAt = new Date();
  assert.equal((await signInWith(email, "a-long-password", "TEACHER")).status, 200);
});

test("an admin account cannot be registered", async () => {
  assert.equal((await account("ADMIN", "boss@example.test")).status, 400);
  assert.equal(userBy("boss@example.test"), undefined);
});

test("only an admin decides, and only about waiting accounts", async () => {
  await account("PLACEMENT", "tpo@example.test");
  const { id } = userBy("tpo@example.test");

  for (const user of ["asha", "teacher1"]) {
    signIn(user);
    assert.equal((await review(id, "approve")).status, 403, user);
  }
  signIn("admin");
  assert.equal((await review("teacher1", "reject")).status, 404);
  assert.equal((await review(id, "reject")).status, 200);
  assert.equal(userBy("tpo@example.test"), undefined);
});

test("sign-in checks the chosen kind of account after the password", async () => {
  const wrong = await signInWith("asha@example.test", PASSWORD, "TEACHER");
  assert.equal(wrong.status, 403);
  assert.match(wrong.body.error, /student account/);

  // A wrong password says nothing about the kind of account.
  const guess = await signInWith("asha@example.test", "nope-nope", "TEACHER");
  assert.equal(guess.status, 401);
  assert.equal((await signInWith("asha@example.test", PASSWORD, "STUDENT")).status, 200);
});

test("a placement officer manages drives but no academic records", async () => {
  addOfficer();
  signIn("officer");

  assert.equal((await call(drives.GET)).status, 200);
  assert.equal((await call(teachers.GET)).status, 403);
  assert.equal((await call(requests.GET)).status, 403);

  signIn("admin");
  const body = { isActive: false };
  await call(officer.PATCH, { method: "PATCH", params: { id: "officer" }, body });
  signIn("officer");
  assert.equal((await call(drives.GET)).status, 401);
});

test("the officer sees only students who registered", async () => {
  addOfficer();
  addDrive("acme");
  signIn("bina");
  await call(tracking.PUT, {
    method: "PUT",
    params: { id: "acme" },
    body: { status: "APPLIED" },
  });
  signIn("asha");
  await call(registration.PUT, { method: "PUT", params: { id: "acme" } });

  signIn("officer");
  const seen = (await call(applicants.GET, { params: { id: "acme" } })).body.students;
  assert.deepEqual(seen.map((s) => s.name), ["asha"]);
  assert.equal((await call(drives.GET)).body.placements[0].registered, 1);

  const decideFor = (studentId) =>
    call(verdict.PUT, {
      method: "PUT",
      params: { id: "acme", studentId },
      body: { result: "SELECTED" },
    });
  assert.equal((await decideFor("st-bina")).status, 404);
  assert.equal((await decideFor("st-asha")).status, 200);

  signIn("asha");
  const [mine] = (await call(myDrives.GET)).body.placements;
  assert.deepEqual([mine.registered, mine.result], [true, "SELECTED"]);
  const gone = await call(registration.DELETE, { method: "DELETE", params: { id: "acme" } });
  assert.equal(gone.status, 409);
});

test("a drive with registrations cannot be deleted", async () => {
  addOfficer();
  addDrive("acme");
  const remove = () =>
    call(drive.DELETE, { method: "DELETE", params: { id: "acme" } });
  const register = (method) =>
    call(registration[method], { method, params: { id: "acme" } });

  signIn("asha");
  assert.equal((await register("PUT")).status, 200);
  signIn("officer");
  assert.equal((await remove()).status, 409);
  assert.equal(db.placement.length, 1);
  assert.equal(db.placementApplication.length, 1);

  // Withdrawn, so nothing is lost any more.
  signIn("asha");
  assert.equal((await register("DELETE")).status, 200);
  signIn("officer");
  assert.equal((await remove()).status, 200);
  assert.equal((await remove()).status, 404);

  signIn("asha");
  assert.equal((await register("PUT")).status, 404);
});

test("registration follows the drive's rules and can be withdrawn", async () => {
  addDrive("ece", { departmentCodes: ["ECE"] });
  addDrive("senior", { minSemester: 8 });
  addDrive("closed", { deadline: new Date("2020-01-01T00:00:00Z") });
  addDrive("open");
  signIn("asha");
  const put = (id) => call(registration.PUT, { method: "PUT", params: { id } });
  const del = (handler, id) => call(handler, { method: "DELETE", params: { id } });

  assert.equal((await put("ece")).status, 404);
  assert.equal((await put("senior")).status, 409);
  assert.equal((await put("closed")).status, 409);
  assert.equal((await put("open")).status, 200);

  // Clearing the private status must not silently undo a registration.
  assert.equal((await del(tracking.DELETE, "open")).status, 409);
  assert.equal((await del(registration.DELETE, "open")).status, 200);
  assert.equal((await del(tracking.DELETE, "open")).status, 200);
});
