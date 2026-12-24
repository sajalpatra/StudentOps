/* eslint-disable @typescript-eslint/no-require-imports -- plain CommonJS test code */

const assert = require("node:assert/strict");
const { test } = require("node:test");
const { call, load, signIn } = require("./helpers/setup.cjs");
const { createWorld, PASSWORD } = require("./helpers/world.cjs");

const { hitRateLimit, refundRateLimit, resetRateLimit, clientIp } =
  load("lib/rate-limit");
const login = load("app/api/auth/login/route");
const password = load("app/api/auth/password/route");

const LIMIT = { limit: 2, windowMs: 10_000 };

test("blocks after the limit and says how long to wait", () => {
  assert.equal(hitRateLimit("a", LIMIT, 0), 0);
  assert.equal(hitRateLimit("a", LIMIT, 0), 0);
  assert.equal(hitRateLimit("a", LIMIT, 4_000), 6);
  // Another key has its own count.
  assert.equal(hitRateLimit("b", LIMIT, 4_000), 0);
});

test("the count starts again when the window ends", () => {
  hitRateLimit("c", LIMIT, 0);
  hitRateLimit("c", LIMIT, 0);

  assert.equal(hitRateLimit("c", LIMIT, 10_000), 0);
});

test("an attempt can be refunded, and a key reset", () => {
  hitRateLimit("d", LIMIT, 0);
  hitRateLimit("d", LIMIT, 0);
  refundRateLimit("d");
  assert.equal(hitRateLimit("d", LIMIT, 0), 0);
  assert.notEqual(hitRateLimit("d", LIMIT, 0), 0);

  resetRateLimit("d");
  assert.equal(hitRateLimit("d", LIMIT, 0), 0);
});

test("uses the address added by the nearest proxy", () => {
  const request = (value) =>
    new Request("http://localhost", {
      headers: value ? { "x-forwarded-for": value } : {},
    });

  assert.equal(clientIp(request("6.6.6.6, 10.0.0.1")), "10.0.0.1");
  assert.equal(clientIp(request()), "unknown");
});

test("sign-in locks an email after 5 wrong passwords, even for the right one", async () => {
  createWorld();
  const attempt = (value) =>
    call(login.POST, {
      method: "POST",
      body: { email: "bina@example.test", password: value },
    });

  for (let i = 0; i < 5; i++) {
    assert.equal((await attempt("wrong-password")).status, 401);
  }
  const blocked = await attempt(PASSWORD);

  assert.equal(blocked.status, 429);
  assert.ok(Number(blocked.headers.get("retry-after")) > 0);
});

test("guessing the current password on a signed-in session is limited too", async () => {
  createWorld();
  signIn("asha");
  const attempt = () =>
    call(password.PUT, {
      method: "PUT",
      body: {
        currentPassword: "wrong-password",
        newPassword: "a-different-password",
        confirmPassword: "a-different-password",
      },
    });

  for (let i = 0; i < 5; i++) assert.equal((await attempt()).status, 400);
  assert.equal((await attempt()).status, 429);
});
