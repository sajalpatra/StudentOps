/* eslint-disable @typescript-eslint/no-require-imports -- plain CommonJS test code */

// The live change signal: what announces it, and who may listen.

const assert = require("node:assert/strict");
const { beforeEach, test } = require("node:test");
const { call, load, signIn, signOut } = require("./helpers/setup.cjs");
const { createWorld, PASSWORD } = require("./helpers/world.cjs");

const { onChange } = load("lib/live");
const events = load("app/api/events/route");
const tasks = load("app/api/student/tasks/route");
const alerts = load("app/api/student/alerts/route");
const login = load("app/api/auth/login/route");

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
  call(alerts.PATCH, { method: "PATCH", body });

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

test("only a signed-in user can listen, and hears changes", async (t) => {
  const connect = (abort) =>
    events.GET(
      new Request("http://localhost:3000/api/events", { signal: abort.signal }),
      { params: Promise.resolve({}) },
    );

  signOut();
  assert.equal((await connect(new AbortController())).status, 401);

  signIn("asha");
  const abort = new AbortController();
  const response = await connect(abort);
  assert.match(response.headers.get("content-type"), /^text\/event-stream/);

  // Aborting also clears the timers, so a failed check cannot hang the run.
  t.after(() => abort.abort());

  const reader = response.body.getReader();
  const read = async () => new TextDecoder().decode((await reader.read()).value);
  assert.equal(await read(), "retry: 3000\n\n");

  await save();
  assert.equal(await read(), "data: changed\n\n");

  // A closed connection must not break the next save.
  abort.abort();
  assert.equal((await save()).status, 200);
});
