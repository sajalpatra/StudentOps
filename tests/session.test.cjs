/* eslint-disable @typescript-eslint/no-require-imports -- plain CommonJS test code */

const assert = require("node:assert/strict");
const { beforeEach, test } = require("node:test");
const jwt = require("jsonwebtoken");
const { call, cookieJar, COOKIE, db, load, signIn, signOut } = require("./helpers/setup.cjs");
const { createWorld, PASSWORD } = require("./helpers/world.cjs");

const auth = load("lib/auth");
const login = load("app/api/auth/login/route");
const logout = load("app/api/auth/logout/route");
const password = load("app/api/auth/password/route");
const register = load("app/api/auth/register/route");

beforeEach((t) => {
  createWorld();
  t.mock.method(console, "info", () => {}); // the server log, kept quiet here
});

const tokenIn = (response) =>
  response.headers.get("set-cookie").split(";")[0].slice(`${COOKIE}=`.length);

const signInWith = (email, value = PASSWORD) =>
  call(login.POST, { method: "POST", body: { email, password: value } });

test("a valid token gives the user, never the password hash", async () => {
  signIn("asha");

  assert.deepEqual(await auth.getCurrentUser(), {
    id: "asha",
    email: "asha@example.test",
    name: "asha",
    role: "STUDENT",
  });
});

test("forged, tampered, expired and malformed tokens are rejected", async () => {
  const secret = process.env.AUTH_SECRET;
  signIn("asha");
  const good = cookieJar.get(COOKIE);
  const { pwd, sub } = jwt.decode(good);

  const bad = [
    "not-a-token",
    `${good.slice(0, -3)}abc`,
    jwt.sign({ pwd }, "another-secret-of-at-least-32-characters", { subject: sub }),
    jwt.sign({ pwd }, secret, { subject: sub, expiresIn: -10 }),
    jwt.sign({ pwd }, "", { subject: sub, algorithm: "none" }),
    jwt.sign({ pwd: "made-up" }, secret, { subject: sub }),
    jwt.sign({ pwd }, secret), // no user id
  ];

  for (const token of bad) {
    cookieJar.set(COOKIE, token);
    assert.equal(await auth.getCurrentUser(), null, token);
  }
});

test("a missing or short secret is an error, not a silent sign-out", async (t) => {
  signIn("asha");
  const secret = process.env.AUTH_SECRET;
  t.after(() => {
    process.env.AUTH_SECRET = secret;
  });
  process.env.AUTH_SECRET = "too-short";

  await assert.rejects(auth.getCurrentUser(), /AUTH_SECRET/);
});

test("the cookie is HttpOnly, and Secure in production", async (t) => {
  const cookieFor = () => {
    const response = new Response();
    auth.setSessionCookie(response, "token");
    return response.headers.get("set-cookie");
  };

  assert.match(cookieFor(), /HttpOnly/);
  assert.match(cookieFor(), /SameSite=Lax/);
  assert.doesNotMatch(cookieFor(), /Secure/);

  t.after(() => {
    process.env.NODE_ENV = "test";
  });
  process.env.NODE_ENV = "production";
  assert.match(cookieFor(), /Secure/);
});

test("sign-in sets a working cookie and returns no password", async () => {
  const response = await signInWith("  ASHA@example.test ");

  assert.equal(response.status, 200);
  assert.equal(response.body.user.id, "asha");
  assert.equal(response.body.user.password, undefined);

  cookieJar.set(COOKIE, tokenIn(response));
  assert.equal((await auth.getCurrentUser()).id, "asha");
});

test("a wrong password and an unknown email get the same answer", async () => {
  const wrong = await signInWith("asha@example.test", "not-the-password");
  const unknown = await signInWith("nobody@example.test");

  assert.equal(wrong.status, 401);
  assert.equal(unknown.status, 401);
  assert.deepEqual(wrong.body, unknown.body);
});

test("a deactivated account cannot sign in", async () => {
  db.user.find((user) => user.id === "asha").isActive = false;

  const response = await signInWith("asha@example.test");

  assert.equal(response.status, 403);
  assert.equal(response.headers.get("set-cookie"), null);
});

test("signing out clears the cookie", async () => {
  const response = await call(logout.POST, { method: "POST" });

  assert.match(response.headers.get("set-cookie"), /Max-Age=0/);
});

test("changing the password ends older sessions but keeps this one", async () => {
  signIn("asha");
  const oldToken = cookieJar.get(COOKIE);
  const newPassword = "a-different-password";

  const response = await call(password.PUT, {
    method: "PUT",
    body: {
      currentPassword: PASSWORD,
      newPassword,
      confirmPassword: newPassword,
    },
  });
  assert.equal(response.status, 200);

  assert.equal(await auth.getCurrentUser(), null, "the old token still works");
  assert.notEqual(tokenIn(response), oldToken);
  cookieJar.set(COOKIE, tokenIn(response));
  assert.equal((await auth.getCurrentUser()).id, "asha");

  signOut();
  assert.equal((await signInWith("asha@example.test")).status, 401);
});

test("public registration never creates an admin", async () => {
  const send = (extra) =>
    call(register.POST, {
      method: "POST",
      body: {
        name: "New Person",
        email: "new@example.test",
        password: "long-enough-password",
        rollNumber: "cse-99",
        department: "CSE",
        batch: "2023-2027",
        semester: 1,
        ...extra,
      },
    });

  assert.equal((await send({ role: "ADMIN" })).status, 400);
  assert.ok(db.user.every((user) => user.email !== "new@example.test"));

  const response = await send({ isActive: false, pendingApproval: true });
  assert.equal(response.status, 201);
  // No session yet: the email has to be confirmed first.
  assert.deepEqual(response.body, { verify: true, sent: true });

  const saved = db.user.find((user) => user.email === "new@example.test");
  assert.equal(saved.role, "STUDENT");
  assert.equal(saved.isActive, true);
  assert.equal(saved.pendingApproval, false);
  assert.notEqual(saved.password, "long-enough-password");
});
