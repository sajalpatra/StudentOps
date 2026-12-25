/* eslint-disable @typescript-eslint/no-require-imports -- plain CommonJS script */

// Creates one ADMIN account, e.g. the first one on a new server:
//   npm run create-admin
//
// It reads ADMIN_EMAIL, ADMIN_PASSWORD and (optional) ADMIN_NAME from the
// environment or .env. It never changes a user that already exists.

const { existsSync } = require("node:fs");

if (existsSync(".env")) process.loadEnvFile();

const { PrismaClient } = require("@prisma/client");
const { PrismaPg } = require("@prisma/adapter-pg");
const { hash, truncates } = require("bcryptjs");
const { z } = require("zod");

// The same email rule as sign-in, so the account can always be used.
const emailSchema = z.string().trim().toLowerCase().max(254).pipe(z.email());

function readInput() {
  const { DATABASE_URL, ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME } = process.env;

  if (!DATABASE_URL) throw new Error("DATABASE_URL is not set.");

  const email = emailSchema.safeParse(ADMIN_EMAIL);
  if (!email.success) throw new Error("Set ADMIN_EMAIL to a valid email address.");

  if (!ADMIN_PASSWORD || ADMIN_PASSWORD.length < 8 || truncates(ADMIN_PASSWORD)) {
    throw new Error("Set ADMIN_PASSWORD: at least 8 characters and at most 72 bytes.");
  }

  return {
    connectionString: DATABASE_URL,
    email: email.data,
    password: ADMIN_PASSWORD,
    name: ADMIN_NAME?.trim() || "Administrator",
  };
}

async function main() {
  const { connectionString, email, password, name } = readInput();
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
  });

  try {
    const existing = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (existing) {
      throw new Error("A user with this email already exists. Nothing was changed.");
    }

    await prisma.user.create({
      data: {
        email,
        name,
        role: "ADMIN",
        password: await hash(password, 12),
        emailVerifiedAt: new Date(),
      },
      select: { id: true },
    });
  } finally {
    await prisma.$disconnect();
  }

  console.log(`Admin account created for ${email}.`);
}

main().catch((error) => {
  console.error("Could not create the admin:", error.message);
  process.exitCode = 1;
});
