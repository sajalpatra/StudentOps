/* eslint-disable @typescript-eslint/no-require-imports -- plain CommonJS test code */

// Confirming an email address, and choosing a new password by email.

const assert = require("node:assert/strict");
const { afterEach, beforeEach, test } = require("node:test");
const { setImmediate: tick } = require("node:timers/promises");
const { call, cookieJar, COOKIE, db, load, signIn } = require("./helpers/setup.cjs");
const { insert } = require("./helpers/fake-prisma.cjs");
const { createWorld, PASSWORD } = require("./helpers/world.cjs");

const register = load("app/api/auth/register/route");
const login = load("app/api/auth/login/route");
const verify = load("app/api/auth/verify/route");
const resend = load("app/api/auth/verify/resend/route");
const forgot = load("app/api/auth/forgot-password/route");
const reset = load("app/api/auth/reset-password/route");
const changePassword = load("app/api/auth/password/route");
const teacherEdit = load("app/api/admin/teachers/[id]/route");
const { buildDigests } = load("lib/alerts");
const { startOfToday } = load("lib/dates");
const { getCurrentUser } = load("lib/auth");
const { resetRateLimit } = load("lib/rate-limit");

const EMAIL = "new@example.test";
const NEW_PASSWORD = "a-brand-new-password";
const realFetch = global.fetch;
const settings = ["NODE_ENV", "APP_URL", "BREVO_API_KEY", "EMAIL_FROM"];
const before = Object.fromEntries(settings.map((key) => [key, process.env[key]]));

let printed; // what a developer would see in the terminal
let emails; // what Brevo would be asked to send

beforeEach((t) => {
  createWorld();
  printed = [];
  emails = [];
  t.mock.method(console, "info", (line) => printed.push(line));
  t.mock.method(console, "error", () => {});
  global.fetch = async (_url, options) => {
    emails.push(JSON.parse(options.body));
    return Response.json({});
  };
  for (const email of [EMAIL, "asha@example.test", "nobody@example.test"]) {
    resetRateLimit(`link:VERIFY_EMAIL:${email}`);
    resetRateLimit(`link:RESET_PASSWORD:${email}`);
    resetRateLimit(`login:email:${email}`);
  }
});

afterEach(() => {
  global.fetch = realFetch;
  for (const key of settings) {
    if (before[key] === undefined) delete process.env[key];
    else process.env[key] = before[key];
  }
});

function realServer() {
  process.env.NODE_ENV = "production";
  process.env.APP_URL = "https://college.example.com";
  process.env.BREVO_API_KEY = "test-key";
  process.env.EMAIL_FROM = "office@college.example.com";
}

const post = (handler, body, extra) =>
  call(handler.POST, { method: "POST", body, ...extra });
const signUp = (extra = {}, options) =>
  post(
    register,
    {
      role: "STUDENT",
      name: "New Student",
      email: EMAIL,
      password: PASSWORD,
      rollNumber: "CSE-99",
      department: "CSE",
      batch: "2023-2027",
      semester: 1,
      ...extra,
    },
    options,
  );
const signInWith = (email, password = PASSWORD) => post(login, { email, password });
const tokenIn = (text) => /token=([\w-]{43})/.exec(text)[1];
const lastToken = () => tokenIn(printed.filter((l) => l.includes("token=")).at(-1));
const askReset = async (email = "asha@example.test") => {
  const response = await post(forgot, { email });
  // The email is sent after the answer.
  for (let i = 0; i < 5; i++) await tick();
  return response;
};
const setNew = (token, newPassword = NEW_PASSWORD) =>
  post(reset, { token, newPassword, confirmPassword: newPassword });
const userBy = (email) => db.user.find((user) => user.email === email);

test("a new student confirms the email before the first sign-in", async () => {
  const created = await signUp();
  assert.equal(created.status, 201);
  assert.deepEqual(created.body, { verify: true, sent: true });
  assert.equal(created.headers.get("set-cookie"), null);

  const early = await signInWith(EMAIL);
  assert.equal(early.status, 403);
  assert.deepEqual(early.body.details, { unverified: ["yes"] });
  // A wrong password learns nothing about that.
  assert.equal((await signInWith(EMAIL, "wrong-password")).status, 401);

  const token = lastToken();
  assert.ok(!JSON.stringify(db.accountToken).includes(token), "stored in plain text");
  assert.equal((await post(verify, { token })).status, 200);
  assert.equal((await signInWith(EMAIL)).status, 200);

  assert.equal((await post(verify, { token })).status, 400, "works twice");
});

test("made-up, expired and wrong-purpose links are refused", async () => {
  await signUp();
  const token = lastToken();

  assert.equal((await post(verify, { token: "x".repeat(43) })).status, 400);
  assert.equal((await setNew(token)).status, 400, "a confirm link reset a password");

  db.accountToken[0].expiresAt = new Date(Date.now() - 1000);
  assert.equal((await post(verify, { token })).status, 400);
  assert.equal(userBy(EMAIL).emailVerifiedAt, null);
});

test("a new link replaces the old one", async () => {
  await signUp();
  const first = lastToken();
  await post(resend, { email: EMAIL });
  for (let i = 0; i < 5; i++) await tick();
  const second = lastToken();

  assert.notEqual(first, second);
  assert.equal((await post(verify, { token: first })).status, 400);
  assert.equal((await post(verify, { token: second })).status, 200);
});

test("an unconfirmed account does not block its email or roll number", async () => {
  await signUp({ email: "tpyo@example.test" });
  const old = lastToken();
  // The same student, with the typing mistake corrected.
  assert.equal((await signUp()).status, 201);
  assert.equal(userBy("tpyo@example.test"), undefined);
  assert.equal((await post(verify, { token: old })).status, 400);

  await post(verify, { token: lastToken() });
  assert.equal((await signUp({ email: "thief@example.test" })).status, 409);
  assert.equal((await signUp({ rollNumber: "CSE-100" })).status, 409);
});

test("an unconfirmed account is kept if anything was recorded for it", async () => {
  await signUp({ email: "kept@example.test" });
  insert("enrollment", {
    studentId: db.student.find((s) => s.rollNumber === "CSE-99").id,
    subjectId: "s1",
  });

  assert.equal((await signUp()).status, 409);
  assert.ok(userBy("kept@example.test"));
});

test("a failed registration removes nothing", async () => {
  await signUp({ email: "first@example.test" });

  assert.equal((await signUp({ department: "NOPE" })).status, 400);
  assert.ok(userBy("first@example.test"));
});

test("a reset link changes the password once and ends every session", async () => {
  signIn("asha");
  const session = cookieJar.get(COOKIE);
  await askReset();
  const token = lastToken();

  assert.equal((await setNew(token, "short")).status, 400);
  assert.equal((await setNew(token)).status, 200);
  assert.equal((await setNew(token, "another-password")).status, 400);

  cookieJar.set(COOKIE, session);
  assert.equal(await getCurrentUser(), null, "the old session still works");
  assert.equal((await signInWith("asha@example.test")).status, 401);
  assert.equal((await signInWith("asha@example.test", NEW_PASSWORD)).status, 200);
});

test("one link used twice at the same moment works once", async () => {
  await askReset();
  const token = lastToken();
  const results = await Promise.all([
    setNew(token, "first-password"),
    setNew(token, "second-password"),
  ]);

  assert.deepEqual(results.map((r) => r.status).sort(), [200, 400]);
});

test("asking for a link never shows who has an account", async () => {
  const known = await askReset();
  const unknown = await askReset("nobody@example.test");
  assert.equal(known.status, 200);
  assert.deepEqual([unknown.status, unknown.body], [known.status, known.body]);
  assert.equal(db.accountToken.length, 1);

  // Limited per address, whether or not it exists.
  for (const email of ["asha@example.test", "nobody@example.test"]) {
    await askReset(email);
    await askReset(email);
    assert.equal((await askReset(email)).status, 429, email);
  }
});

test("a deactivated account gets no link, and cannot use an old one", async () => {
  await askReset();
  const token = lastToken();
  userBy("asha@example.test").isActive = false;

  assert.equal((await setNew(token)).status, 403);
  db.accountToken = [];
  await askReset();
  assert.equal(db.accountToken.length, 0);
});

test("a reset link stops working once the password or address changes", async () => {
  await askReset();
  const token = lastToken();
  signIn("asha");
  await call(changePassword.PUT, {
    method: "PUT",
    body: {
      currentPassword: PASSWORD,
      newPassword: NEW_PASSWORD,
      confirmPassword: NEW_PASSWORD,
    },
  });
  assert.equal((await setNew(token, "third-password")).status, 400);

  resetRateLimit("link:RESET_PASSWORD:teacher1@example.test");
  await askReset("teacher1@example.test");
  const teacherToken = lastToken();
  signIn("admin");
  const moved = await call(teacherEdit.PATCH, {
    method: "PATCH",
    params: { id: "t1" },
    body: { email: "moved@example.test" },
  });
  assert.equal(moved.status, 200);
  assert.equal((await setNew(teacherToken)).status, 400);
});

test("on a real server the link uses APP_URL and is not logged", async () => {
  realServer();
  const email = "real.person@college.example.org.in";
  const created = await signUp(
    { email },
    { path: "/api/auth/register", headers: { host: "evil.example.net" } },
  );

  assert.deepEqual(created.body, { verify: true, sent: true });
  assert.equal(emails.length, 1);
  assert.equal(emails[0].to[0].email, email);
  assert.match(
    emails[0].textContent,
    /https:\/\/college\.example\.com\/verify-email\?token=[\w-]{43}/,
  );
  assert.ok(!printed.join().includes("token="), "the token was logged");
});

test("if the email cannot be sent, the account is kept and says so", async () => {
  realServer();
  global.fetch = async () => new Response("", { status: 500 });
  const email = "real.person@college.example.org.in";

  assert.deepEqual((await signUp({ email })).body, { verify: true, sent: false });
  assert.ok(userBy(email));
});

test("a server without email signs new students in, as before", async () => {
  process.env.NODE_ENV = "production";
  for (const key of ["APP_URL", "BREVO_API_KEY", "EMAIL_FROM"]) delete process.env[key];

  const created = await signUp();
  assert.equal(created.body.user.email, EMAIL);
  assert.ok(created.headers.get("set-cookie"));
  assert.equal((await signInWith(EMAIL)).status, 200);
  assert.equal((await askReset()).status, 503);

  // That account may be in use, so nobody can replace it.
  assert.equal((await signUp()).status, 409);
});

test("alert emails go only to confirmed addresses", async () => {
  insert("assignment", {
    subjectId: "s1",
    title: "Soon",
    // Today in India, which for part of the night is not today in UTC.
    dueDate: startOfToday(),
  });
  const names = async () => (await buildDigests()).map((digest) => digest.name);
  assert.ok((await names()).includes("asha"));

  userBy("asha@example.test").emailVerifiedAt = null;
  assert.ok(!(await names()).includes("asha"));
});
