/* eslint-disable @typescript-eslint/no-require-imports -- plain CommonJS test code */

// Lets node:test run the app's TypeScript with no extra packages:
//  - .ts files are compiled with the installed `typescript` package
//  - "@/..." imports point at src/
//  - Prisma and the Next.js modules are replaced by small fakes
// Require this file first in every test.

const fs = require("node:fs");
const Module = require("node:module");
const path = require("node:path");
const ts = require("typescript");
const fake = require("./fake-prisma.cjs");

const SRC = path.resolve(__dirname, "../../src");
const PRISMA_FILE = path.join(SRC, "lib", "prisma.ts");

// A value used by tests only. The real .env file is never read.
process.env.AUTH_SECRET = "test-only-secret-that-is-long-enough-123456";
process.env.NODE_ENV = "test";

// ---------- Fakes ----------

const cookieJar = new Map();

class RedirectError extends Error {
  constructor(url) {
    super(`Redirect to ${url}`);
    this.url = url;
  }
}

class NextResponse extends Response {
  static json(body, init = {}) {
    const headers = new Headers(init.headers);
    headers.set("content-type", "application/json");

    return new NextResponse(JSON.stringify(body), { ...init, headers });
  }
}

const STUBS = {
  "@/lib/prisma": { prisma: fake.prisma },
  "next/server": { NextResponse },
  "next/headers": {
    cookies: async () => ({
      get: (name) =>
        cookieJar.has(name) ? { name, value: cookieJar.get(name) } : undefined,
    }),
  },
  "next/navigation": {
    redirect: (url) => {
      throw new RedirectError(url);
    },
    unstable_rethrow: (error) => {
      if (error instanceof RedirectError) throw error;
    },
  },
};

for (const [name, exports] of Object.entries(STUBS)) {
  const id = `stub:${name}`;
  require.cache[id] = { id, filename: id, loaded: true, exports };
}

// ---------- Loading TypeScript ----------

const resolveFilename = Module._resolveFilename;

Module._resolveFilename = function (request, ...rest) {
  if (Object.hasOwn(STUBS, request)) return `stub:${request}`;

  const target = request.startsWith("@/")
    ? path.join(SRC, request.slice(2))
    : request;
  const resolved = resolveFilename.call(this, target, ...rest);

  // Also catches a relative import of the real client.
  return resolved === PRISMA_FILE ? "stub:@/lib/prisma" : resolved;
};

require.extensions[".ts"] = (module, filename) => {
  const { outputText } = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    fileName: filename,
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  });
  module._compile(outputText, filename);
};

/** load("lib/auth") or load("app/api/student/tasks/route") */
const load = (name) => require(path.join(SRC, `${name}.ts`));

// ---------- Helpers ----------

const COOKIE = "studentops_session";

/** Puts a real session token for this user (from the fake table) in the cookie jar. */
function signIn(userId) {
  const user = fake.tables.user.find((row) => row.id === userId);
  const { createSessionToken } = load("lib/auth");
  const { id, email, name, role } = user;

  cookieJar.set(COOKIE, createSessionToken({ id, email, name, role }, user.password));
}

function signOut() {
  cookieJar.clear();
}

/** Calls a route handler the way Next.js would. */
async function call(
  handler,
  { method = "GET", path: url = "/api", body, params = {}, headers = {} } = {},
) {
  const request = new Request(`http://localhost:3000${url}`, {
    method,
    headers: { host: "localhost:3000", ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const response = await handler(request, { params: Promise.resolve(params) });

  return {
    status: response.status,
    headers: response.headers,
    body: await response.json(),
  };
}

module.exports = {
  load,
  call,
  signIn,
  signOut,
  cookieJar,
  COOKIE,
  RedirectError,
  db: fake.tables,
};
