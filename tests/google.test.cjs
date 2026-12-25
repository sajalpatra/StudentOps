/* eslint-disable @typescript-eslint/no-require-imports -- plain CommonJS test code */

// Sign in with Google. Google itself is pretended.

const assert = require("node:assert/strict");
const { afterEach, beforeEach, test } = require("node:test");
const jwt = require("jsonwebtoken");
const { call, cookieJar, COOKIE, db, load, signIn, signOut } = require("./helpers/setup.cjs");
const { createWorld, PASSWORD } = require("./helpers/world.cjs");

const start = load("app/api/auth/google/route");
const callback = load("app/api/auth/google/callback/route");
const connect = load("app/api/auth/google/connect/route");
const teacher = load("app/api/admin/teachers/[id]/route");
const { getCurrentUser } = load("lib/auth");

const CLIENT = "123-test.apps.googleusercontent.com";
const realFetch = global.fetch;

/** What Google would answer for this person. */
function googleSays(claims = {}) {
  global.fetch = async () =>
    Response.json({
      id_token: jwt.sign(
        {
          iss: "https://accounts.google.com",
          aud: CLIENT,
          sub: "google-asha",
          email: "asha@example.test",
          email_verified: true,
          exp: Math.floor(Date.now() / 1000) + 300,
          ...claims,
        },
        "not-checked",
      ),
    });
}

/** Comes back from Google and keeps the cookies the server sets. */
async function comeBack(state = "s1") {
  cookieJar.set("studentops_google_state", "s1.verifier");
  const response = await callback.GET(
    new Request(`http://localhost:3000/api/auth/google/callback?code=c&state=${state}`),
  );
  for (const line of response.headers.getSetCookie()) {
    const [name, value] = line.split(";")[0].split("=");
    if (value) cookieJar.set(name, value);
  }

  return response.headers.get("location");
}

const giveAshaGoogle = () => {
  db.user.find((u) => u.id === "asha").googleId = "google-asha";
};
const connectWith = (password) =>
  call(connect.POST, { method: "POST", body: { password } });

beforeEach(() => {
  createWorld();
  process.env.GOOGLE_CLIENT_ID = CLIENT;
  process.env.GOOGLE_CLIENT_SECRET = "test-secret";
  googleSays();
});

afterEach(() => {
  delete process.env.GOOGLE_CLIENT_ID;
  delete process.env.GOOGLE_CLIENT_SECRET;
  global.fetch = realFetch;
});

test("the trip to Google carries a state and a PKCE challenge", async () => {
  const response = await start.GET(new Request("http://localhost:3000/api/auth/google"));
  const url = new URL(response.headers.get("location"));

  assert.equal(url.host, "accounts.google.com");
  assert.equal(url.searchParams.get("redirect_uri"), "http://localhost:3000/api/auth/google/callback");
  assert.equal(url.searchParams.get("code_challenge_method"), "S256");
  const cookie = response.headers.get("set-cookie");
  assert.match(cookie, new RegExp(`=${url.searchParams.get("state")}\\.`));
  assert.match(cookie, /HttpOnly; SameSite=Lax/);
});

test("a connected account signs in, unless it is deactivated", async () => {
  giveAshaGoogle();

  assert.equal(await comeBack(), "/");
  assert.equal((await getCurrentUser()).id, "asha");

  signOut();
  db.user.find((u) => u.id === "asha").isActive = false;
  assert.equal(await comeBack(), "/login?google=deactivated");
  assert.equal(cookieJar.has(COOKIE), false);
});

test("a forged or untrusted answer signs nobody in", async () => {
  giveAshaGoogle();

  assert.equal(await comeBack("wrong"), "/login?google=failed");
  for (const claims of [
    { email_verified: false },
    { aud: "someone-else" },
    { iss: "https://evil.example" },
    { exp: 1 },
  ]) {
    googleSays(claims);
    assert.equal(await comeBack(), "/login?google=failed", JSON.stringify(claims));
  }
  assert.equal(cookieJar.has(COOKIE), false);
});

test("a matching email alone is not enough: the password is asked once", async () => {
  assert.equal(await comeBack(), "/login/connect-google");
  assert.equal(cookieJar.has(COOKIE), false);

  assert.equal((await connectWith("wrong-password")).status, 401);
  assert.equal(db.user.find((u) => u.id === "asha").googleId, null);

  assert.equal((await connectWith(PASSWORD)).status, 200);
  assert.equal(db.user.find((u) => u.id === "asha").googleId, "google-asha");
});

test("an unknown email is sent to sign-up, and the waiting token is no session", async () => {
  googleSays({ email: "new@example.test", sub: "google-new" });
  assert.equal(await comeBack(), "/register?google=none");

  googleSays();
  await comeBack();
  cookieJar.set(COOKIE, cookieJar.get("studentops_google_link"));
  assert.equal(await getCurrentUser(), null);

  signOut();
  assert.equal((await connectWith(PASSWORD)).status, 400);
});

test("changing a teacher's email disconnects their Google account", async () => {
  const account = db.user.find((u) => u.id === "teacher1");
  account.googleId = "google-teacher";
  signIn("admin");
  const patch = (body) =>
    call(teacher.PATCH, { method: "PATCH", params: { id: "t1" }, body });

  await patch({ email: "teacher1@example.test" });
  assert.equal(db.user.find((u) => u.id === "teacher1").googleId, "google-teacher");

  await patch({ email: "someone.new@example.test" });
  assert.equal(db.user.find((u) => u.id === "teacher1").googleId, null);
});
