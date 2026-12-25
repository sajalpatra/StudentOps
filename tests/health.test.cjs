/* eslint-disable @typescript-eslint/no-require-imports -- plain CommonJS test code */

const assert = require("node:assert/strict");
const { test } = require("node:test");
const { load } = require("./helpers/setup.cjs");
const { prisma } = require("./helpers/fake-prisma.cjs");

const health = load("app/api/health/route");

test("health follows the database and gives no details away", async (t) => {
  t.mock.method(console, "error", () => {});
  const query = t.mock.method(prisma, "$queryRaw", async () => [{}]);

  const up = await health.GET();
  assert.deepEqual([up.status, await up.json()], [200, { ok: true }]);

  query.mock.mockImplementation(async () => {
    throw new Error("secret-host refused the connection");
  });
  const down = await health.GET();
  assert.deepEqual([down.status, await down.json()], [503, { ok: false }]);
});
