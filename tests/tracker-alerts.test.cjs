/* eslint-disable @typescript-eslint/no-require-imports -- plain CommonJS test code */

// The placement tracker and email alerts.

const assert = require("node:assert/strict");
const { afterEach, beforeEach, test } = require("node:test");
const { call, db, load, signIn, signOut } = require("./helpers/setup.cjs");
const { insert } = require("./helpers/fake-prisma.cjs");
const { createWorld, day } = require("./helpers/world.cjs");

const application = load("app/api/student/placements/[id]/application/route");
const placements = load("app/api/student/placements/route");
const adminPlacements = load("app/api/admin/placements/route");
const preference = load("app/api/student/alerts/route");
const alerts = load("app/api/admin/alerts/route");
const cron = load("app/api/cron/alerts/route");
const { todayDateOnly } = load("lib/dates");

const realFetch = global.fetch;
let outbox;

function addPlacement(id, extra = {}) {
  insert("placement", {
    id,
    company: id,
    role: "Intern",
    description: "Work",
    eligibility: null,
    minSemester: null,
    departmentCodes: [],
    deadline: day(todayDateOnly()),
    applyUrl: null,
    ...extra,
  });
}

const put = (id, status) =>
  call(application.PUT, { method: "PUT", params: { id }, body: { status } });

/** Turns on a pretend email service that only collects what it is given. */
function connectEmail(status = 201) {
  process.env.BREVO_API_KEY = "test-key";
  process.env.EMAIL_FROM = "office@college.dev";
  global.fetch = async (url, options) => {
    outbox.push(JSON.parse(options.body));
    return new Response("{}", { status });
  };
}

beforeEach(() => {
  createWorld();
  outbox = [];
});

afterEach(() => {
  delete process.env.BREVO_API_KEY;
  delete process.env.EMAIL_FROM;
  delete process.env.CRON_SECRET;
  global.fetch = realFetch;
});

test("a student sees only their own status, and admins see only counts", async () => {
  addPlacement("acme");
  signIn("asha");
  assert.equal((await put("acme", "APPLIED")).status, 200);
  assert.equal((await put("acme", "OFFER")).status, 200);
  assert.equal(db.placementApplication.length, 1);

  signIn("bina");
  const other = (await call(placements.GET)).body.placements[0];
  assert.equal(other.applicationStatus, null);
  // Removing "my" status must not remove Asha's.
  await call(application.DELETE, { method: "DELETE", params: { id: "acme" } });
  assert.equal(db.placementApplication.length, 1);

  signIn("admin");
  const [seen] = (await call(adminPlacements.GET)).body.placements;
  assert.deepEqual(seen.tracking, { OFFER: 1 });
  assert.equal(seen.applications, undefined);
});

test("a hidden or ineligible placement cannot be marked as applied", async () => {
  addPlacement("ece-only", { departmentCodes: ["ECE"] });
  addPlacement("senior", { minSemester: 8 });
  signIn("asha");

  assert.equal((await put("ece-only", "APPLIED")).status, 404);
  assert.equal((await put("senior", "APPLIED")).status, 409);
  assert.equal((await put("senior", "INTERESTED")).status, 200);
  assert.equal((await put("senior", "HIRED")).status, 400);
  assert.equal(db.placementApplication.length, 1);
});

test("without an email service the preview works and nothing is sent", async () => {
  addPlacement("acme");
  signIn("admin");

  const preview = (await call(alerts.GET)).body;
  assert.equal(preview.configured, false);
  assert.ok(preview.students.some((s) => s.name === "asha"));

  assert.equal((await call(alerts.POST, { method: "POST" })).status, 409);
  assert.equal(db.emailLog.length, 0);
});

test("each student is emailed once a day about their own things only", async () => {
  for (const user of db.user) user.email = `${user.id}@college.dev`;
  for (const work of db.assignment) work.dueDate = day(todayDateOnly());
  connectEmail();
  signIn("admin");

  const first = (await call(alerts.POST, { method: "POST" })).body;
  const second = (await call(alerts.POST, { method: "POST" })).body;

  assert.deepEqual(first, { sent: 2, failed: 0, skipped: 0 });
  assert.deepEqual(second, { sent: 0, failed: 0, skipped: 2 });
  const asha = outbox.find((m) => m.to[0].email === "asha@college.dev");
  assert.match(asha.textContent, /s1 work/);
  assert.doesNotMatch(asha.textContent, /s2 work|bina/);
});

test("opted-out students and demo addresses get nothing", async () => {
  for (const work of db.assignment) work.dueDate = day(todayDateOnly());
  signIn("asha");
  await call(preference.PATCH, { method: "PATCH", body: { enabled: false } });
  connectEmail();
  signIn("admin");

  // Bina still has a warning, but her address ends in .test.
  const result = (await call(alerts.POST, { method: "POST" })).body;

  assert.deepEqual(result, { sent: 0, failed: 0, skipped: 1 });
  assert.equal(outbox.length, 0);
});

test("a failed send is not recorded, so it can be retried", async () => {
  for (const user of db.user) user.email = `${user.id}@college.dev`;
  for (const work of db.assignment) work.dueDate = day(todayDateOnly());
  connectEmail(500);
  signIn("admin");

  const result = (await call(alerts.POST, { method: "POST" })).body;

  assert.equal(result.failed, 2);
  assert.equal(db.emailLog.length, 0);
});

test("sending is closed to students and to callers without the secret", async () => {
  connectEmail();
  signIn("asha");
  assert.equal((await call(alerts.GET)).status, 403);
  assert.equal((await call(alerts.POST, { method: "POST" })).status, 403);
  signOut();

  const run = (authorization) =>
    call(cron.POST, { method: "POST", headers: { authorization } });
  assert.equal((await run("Bearer ")).status, 401);
  process.env.CRON_SECRET = "a-long-enough-test-secret";
  assert.equal((await run("Bearer wrong")).status, 401);
  assert.equal((await run("Bearer a-long-enough-test-secret")).status, 200);
});
