/* eslint-disable @typescript-eslint/no-require-imports -- plain CommonJS test code */

// The same test helpers as tests/helpers, but on a real PostgreSQL.
//
// Every test starts by EMPTYING the database, so this uses only
// TEST_DATABASE_URL, never .env, and only a database whose name ends in "_test".

const { PrismaPg } = require("@prisma/adapter-pg");
const { PrismaClient } = require("@prisma/client");
const { hashSync } = require("bcryptjs");

const url = process.env.TEST_DATABASE_URL;
if (!url) {
  throw new Error("Set TEST_DATABASE_URL to an empty PostgreSQL database.");
}
if (!new URL(url).pathname.endsWith("_test")) {
  throw new Error('The name of the test database must end in "_test".');
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: url }),
});

const helpers = require("../helpers/setup.cjs");
// Before any route is loaded, so they all get the real client.
require.cache["stub:@/lib/prisma"].exports = { prisma };

const PASSWORD = "test-password-1";
const HASH = hashSync(PASSWORD, 4); // low cost only to keep tests fast

async function emptyDatabase() {
  const tables = await prisma.$queryRaw`
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  const names = tables.map(({ tablename }) => `"${tablename}"`).join(", ");

  await prisma.$executeRawUnsafe(`TRUNCATE ${names} CASCADE`);
}

const account = (id, role) => ({
  id,
  email: `${id}@example.test`,
  name: id,
  role,
  password: HASH,
  emailVerifiedAt: new Date(),
});

/** The same people and subjects as tests/helpers/world.cjs. */
async function createWorld() {
  helpers.signOut();
  await emptyDatabase();

  await prisma.department.createMany({
    data: [
      { id: "d-cse", code: "CSE", name: "Computer Science" },
      { id: "d-ece", code: "ECE", name: "Electronics" },
    ],
  });
  await prisma.batch.create({ data: { id: "b-1", name: "2023-2027" } });
  await prisma.user.create({ data: account("admin", "ADMIN") });
  await prisma.user.create({ data: account("officer", "PLACEMENT") });

  for (const [n, department, student] of [
    [1, "CSE", "asha"],
    [2, "ECE", "bina"],
  ]) {
    await prisma.user.create({
      data: {
        ...account(`teacher${n}`, "TEACHER"),
        teacher: { create: { id: `t${n}`, employeeId: `t${n}`, department } },
      },
    });
    await prisma.user.create({
      data: {
        ...account(student, "STUDENT"),
        student: {
          create: {
            id: `st-${student}`,
            rollNumber: `ST-${student.toUpperCase()}`,
            department,
            batch: "2023-2027",
            semester: 7,
          },
        },
      },
    });
    await prisma.subject.create({
      data: {
        id: `s${n}`,
        code: `S${n}`,
        name: `Subject ${n}`,
        credits: 3,
        teacherId: `t${n}`,
        enrollments: { create: { studentId: `st-${student}` } },
        assignments: {
          create: {
            id: `s${n}-work`,
            title: "Work",
            dueDate: new Date("2099-01-01"),
          },
        },
      },
    });
  }

  await prisma.placement.create({
    data: {
      id: "drive",
      company: "Acme",
      role: "Engineer",
      description: "-",
      departmentCodes: [],
      deadline: new Date("2099-01-01"),
    },
  });
}

/** Puts a real session for this user in the cookie jar. */
async function signIn(userId) {
  const { id, email, name, role, password } =
    await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  const { createSessionToken } = helpers.load("lib/auth");

  helpers.cookieJar.set(
    helpers.COOKIE,
    createSessionToken({ id, email, name, role }, password),
  );
}

/**
 * Calls a route as this user. The cookie is read as soon as the call starts, so
 * two calls by different people can run at the same moment.
 */
async function callAs(userId, handler, options) {
  await signIn(userId);
  return { running: helpers.call(handler, options) };
}

module.exports = { ...helpers, callAs, createWorld, PASSWORD, prisma, signIn };
