/* eslint-disable @typescript-eslint/no-require-imports -- plain CommonJS test code */

// Oversized requests are refused without reading all of them.

const assert = require("node:assert/strict");
const { beforeEach, test } = require("node:test");
const { db, load, signIn } = require("./helpers/setup.cjs");
const { createWorld } = require("./helpers/world.cjs");

const login = load("app/api/auth/login/route");
const work = load("app/api/student/assignments/[id]/submission/route");

beforeEach(createWorld);

const MB = 1024 * 1024;

/** Sends up to 50 MB with no Content-Length, and counts what was read. */
async function sendEndless(handler, { type, params = {} }) {
  let sent = 0;
  const body = new ReadableStream({
    pull(controller) {
      if (sent >= 50 * MB) return controller.close();
      sent += 64 * 1024;
      controller.enqueue(new Uint8Array(64 * 1024).fill(97));
    },
  });
  const request = new Request("http://localhost:3000/api/auth/login", {
    method: "POST",
    headers: { host: "localhost:3000", "content-type": type },
    body,
    duplex: "half",
  });
  assert.equal(request.headers.get("content-length"), null);
  const response = await handler(request, { params: Promise.resolve(params) });

  return { status: response.status, sent };
}

test("a huge JSON body is cut off early", async () => {
  const { status, sent } = await sendEndless(login.POST, {
    type: "application/json",
  });

  assert.equal(status, 413);
  assert.ok(sent < MB, `read ${sent} bytes`);
});

test("a huge upload without a length is cut off just past the limit", async () => {
  signIn("asha");
  const { status, sent } = await sendEndless(work.POST, {
    type: "multipart/form-data; boundary=x",
    params: { id: "s1-work" },
  });

  assert.equal(status, 413);
  assert.ok(sent < 6 * MB, `read ${sent} bytes`);
  assert.equal(db.assignmentSubmission.length, 0);
});

test("a declared length over the limit is refused without reading", async () => {
  const response = await login.POST(
    new Request("http://localhost:3000/api/auth/login", {
      method: "POST",
      headers: { host: "localhost:3000", "content-length": String(20 * MB) },
      body: "{}",
    }),
    { params: Promise.resolve({}) },
  );

  assert.equal(response.status, 413);
});

test("text in other languages still arrives intact", async () => {
  const { parseBody } = load("lib/api");
  const { z } = require("zod");
  const name = "সজল ₹ 🎓";
  const request = new Request("http://localhost:3000/api", {
    method: "POST",
    body: JSON.stringify({ name }),
  });

  assert.deepEqual(await parseBody(request, z.object({ name: z.string() })), { name });
});
