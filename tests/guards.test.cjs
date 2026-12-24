/* eslint-disable @typescript-eslint/no-require-imports -- plain CommonJS test code */

const assert = require("node:assert/strict");
const { beforeEach, test } = require("node:test");
const { call, cookieJar, COOKIE, db, load, signIn, RedirectError } = require("./helpers/setup.cjs");
const { createWorld } = require("./helpers/world.cjs");

const { authorize, requirePageRole } = load("lib/guards");
const { createSessionToken } = load("lib/auth");
const { route } = load("lib/api");

beforeEach(createWorld);

const redirectsTo = (url) => (error) =>
  error instanceof RedirectError && error.url === url;

test("a signed-out visitor is redirected from pages and gets 401 from APIs", async () => {
  await assert.rejects(requirePageRole("STUDENT"), redirectsTo("/login"));

  const { denied } = await authorize("STUDENT");
  assert.equal(denied.status, 401);
});

test("the wrong role is sent to its own home, or gets 403", async () => {
  signIn("asha");

  await assert.rejects(requirePageRole("ADMIN"), redirectsTo("/student"));
  await assert.rejects(requirePageRole("TEACHER"), redirectsTo("/student"));

  const { denied } = await authorize("TEACHER", "ADMIN");
  assert.equal(denied.status, 403);
});

test("the right role is let in, and no role list means any signed-in user", async () => {
  signIn("teacher1");

  assert.equal((await requirePageRole("TEACHER")).id, "teacher1");
  assert.equal((await authorize("TEACHER")).denied, null);
  assert.equal((await authorize()).user.id, "teacher1");
});

test("the role comes from the database, not from the token", async () => {
  const asha = db.user.find((user) => user.id === "asha");
  // A validly signed token that claims to be an admin.
  cookieJar.set(COOKIE, createSessionToken({ ...asha, role: "ADMIN" }, asha.password));

  const { denied } = await authorize("ADMIN");
  assert.equal(denied.status, 403);
});

test("a deactivated account is treated as signed out", async () => {
  signIn("asha");
  db.user.find((user) => user.id === "asha").isActive = false;

  assert.equal((await authorize()).denied.status, 401);
  await assert.rejects(requirePageRole("STUDENT"), redirectsTo("/login"));
});

test("writes from another website are refused", async () => {
  let ran = 0;
  const handler = route(async () => {
    ran += 1;
    return Response.json({ ok: true });
  });
  const post = (origin) => call(handler, { method: "POST", headers: { origin } });

  assert.equal((await post("https://evil.example")).status, 403);
  assert.equal((await post("null")).status, 403);
  assert.equal(ran, 0);

  assert.equal((await post("http://localhost:3000")).status, 200);
  assert.equal(ran, 1);
});

test("an unexpected error never shows its internal text", async (t) => {
  t.mock.method(console, "error", () => {}); // the server log, kept quiet here
  const handler = route(async () => {
    throw new Error("password column of table User");
  });

  const response = await call(handler);

  assert.equal(response.status, 500);
  assert.doesNotMatch(JSON.stringify(response.body), /password|User/);
});
