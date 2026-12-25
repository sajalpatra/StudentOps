/* eslint-disable @typescript-eslint/no-require-imports -- plain CommonJS test code */

const assert = require("node:assert/strict");
const { test } = require("node:test");
const { load } = require("./helpers/setup.cjs");

const { contentSecurityPolicy } = load("lib/security-headers");

const rule = (policy, name) =>
  policy.split("; ").find((part) => part.startsWith(`${name} `));

test("only scripts with this page's nonce may run", () => {
  const scripts = rule(contentSecurityPolicy("abc", false), "script-src");

  assert.match(scripts, /'nonce-abc'/);
  assert.doesNotMatch(scripts, /unsafe|\*|https?:/);
});

test("nothing comes from other sites, and no site may frame a page", () => {
  const policy = contentSecurityPolicy("abc", false);

  assert.doesNotMatch(policy, /https?:|\*/);
  assert.equal(rule(policy, "frame-ancestors"), "frame-ancestors 'none'");
  assert.equal(rule(policy, "object-src"), "object-src 'none'");
});

test("the looser rules are for development only", () => {
  assert.match(contentSecurityPolicy("abc", true), /unsafe-eval/);
  assert.doesNotMatch(contentSecurityPolicy("abc", false), /unsafe-eval/);
});
