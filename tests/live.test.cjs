/* eslint-disable @typescript-eslint/no-require-imports -- plain CommonJS test code */

// The live change signal: what announces it, and who may listen.

const assert = require("node:assert/strict");
const { beforeEach, test } = require("node:test");
const fs = require("node:fs");
const path = require("node:path");
const { call, load, signIn, signOut } = require("./helpers/setup.cjs");
const { createWorld, PASSWORD } = require("./helpers/world.cjs");

const { closeLiveConnections, onChange } = load("lib/live");
const { isListed, pageAffected, savedTopics, screenAffected } =
  load("lib/live-topics");
const events = load("app/api/events/route");
const tasks = load("app/api/student/tasks/route");
const alerts = load("app/api/student/alerts/route");
const login = load("app/api/auth/login/route");
const notices = load("app/api/admin/notices/route");
const work = load("app/api/teacher/assignments/[id]/route");

beforeEach(createWorld);

async function countSignals(work) {
  let signals = 0;
  const stop = onChange(() => signals++);
  try {
    await work();
  } finally {
    stop();
  }
  return signals;
}

const save = (body = { enabled: false }) =>
  call(alerts.PATCH, { method: "PATCH", path: "/api/student/alerts", body });

test("only a successful change is announced", async () => {
  signIn("asha");
  const read = () => call(tasks.GET);
  const refused = () => save({});
  const saved = () => save();

  assert.equal(await countSignals(read), 0);
  assert.equal(await countSignals(refused), 0);
  assert.equal(await countSignals(saved), 1);
});

test("signing in is not announced", async () => {
  const request = new Request("http://localhost:3000/api/auth/login", {
    method: "POST",
    headers: { host: "localhost:3000", "content-type": "application/json" },
    body: JSON.stringify({ email: "asha@example.test", password: PASSWORD }),
  });
  let status;
  const signals = await countSignals(async () => {
    status = (await login.POST(request, { params: Promise.resolve({}) })).status;
  });

  assert.equal(status, 200);
  assert.equal(signals, 0);
});

/** Opens the live connection as this user and returns what it hears. */
async function listen(t, userId) {
  signIn(userId);
  const abort = new AbortController();
  // Aborting also clears the timers, so a failed check cannot hang the run.
  t.after(() => abort.abort());
  const response = await events.GET(
    new Request("http://localhost:3000/api/events", { signal: abort.signal }),
    { params: Promise.resolve({}) },
  );
  assert.match(response.headers.get("content-type"), /^text\/event-stream/);

  const reader = response.body.getReader();
  const read = async () => new TextDecoder().decode((await reader.read()).value);
  assert.equal(await read(), "retry: 3000\n\n");

  return { read, abort };
}

test("only a signed-in user can listen, and hears what changed", async (t) => {
  signOut();
  assert.equal((await call(events.GET)).status, 401);

  const asha = await listen(t, "asha");
  await save();
  assert.equal(await asha.read(), 'data: ["alerts"]\n\n');

  // A closed connection must not break the next save.
  asha.abort.abort();
  assert.equal((await save()).status, 200);
});

test("live connections end when the server stops", async (t) => {
  const asha = await listen(t, "asha");
  closeLiveConnections();
  assert.equal(await asha.read(), "", "still open");

  // One that is already closed must not break the others.
  closeLiveConnections();
  assert.equal((await save()).status, 200);
});

test("students hear only about changes that concern them", async (t) => {
  const asha = await listen(t, "asha");
  const bina = await listen(t, "bina");
  const teacher = await listen(t, "teacher2");

  // Asha's subject, so Bina is not told.
  signIn("teacher1");
  const removed = await call(work.DELETE, {
    method: "DELETE",
    path: "/api/teacher/assignments/s1-work",
    params: { id: "s1-work" },
  });
  assert.equal(removed.status, 200);

  signIn("admin");
  const notice = { title: "Holiday", body: "Closed", departmentCode: null };
  const posted = await call(notices.POST, {
    method: "POST",
    path: "/api/admin/notices",
    body: notice,
  });
  assert.equal(posted.status, 201);

  assert.equal(await asha.read(), 'data: ["assignments"]\n\n');
  assert.equal(await asha.read(), 'data: ["notices"]\n\n');
  assert.equal(await teacher.read(), 'data: ["assignments"]\n\n');
  assert.equal(await bina.read(), 'data: ["notices"]\n\n');
});

test("only screens that show the change load again", () => {
  const saved = savedTopics("/api/admin/placements/p1");

  assert.equal(screenAffected("/api/student/placements", saved), true);
  assert.equal(screenAffected("/api/student/dashboard", saved), true);
  assert.equal(screenAffected("/api/student/tasks", saved), false);
  assert.equal(screenAffected("/api/admin/students?page=2", saved), false);
  assert.equal(pageAffected("/admin", saved), true);
  assert.equal(pageAffected("/student", saved), false);

  // After a lost connection anything may have changed.
  assert.equal(screenAffected("/api/student/tasks", null), true);
  assert.equal(pageAffected("/student", null), false);
  // A password reset changes nothing on any screen.
  const reset = savedTopics("/api/admin/students/x/password");
  assert.equal(screenAffected("/api/admin/alerts", reset), false);
});

test("every API is listed in lib/live-topics", () => {
  const root = path.resolve(__dirname, "../src/app/api");
  const routes = fs
    .readdirSync(root, { recursive: true })
    .filter((file) => path.basename(file) === "route.ts");
  assert.ok(routes.length > 40);

  // Not loaded by a screen that stays open.
  const notScreens = /^\/api\/(auth|events|health|submissions)\b/;

  for (const file of routes) {
    const code = fs.readFileSync(path.join(root, file), "utf8");
    const url = `/api/${path.dirname(file).replaceAll("\\", "/")}`.replace(
      /\[\w+\]/g,
      "some-id",
    );
    if (/export const (POST|PUT|PATCH|DELETE)\b/.test(code)) {
      assert.ok(isListed.save(url), `save: ${url}`);
    }
    if (/export const GET\b/.test(code) && !notScreens.test(url)) {
      assert.ok(isListed.screen(url), `screen: ${url}`);
    }
  }
});
