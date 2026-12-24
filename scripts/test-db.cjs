/* eslint-disable @typescript-eslint/no-require-imports -- plain CommonJS script */
const { existsSync } = require("node:fs");

if (existsSync(".env")) process.loadEnvFile();

const { PrismaClient } = require("@prisma/client");
const { PrismaPg } = require("@prisma/adapter-pg");

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is missing from .env");
  }

  const adapter = new PrismaPg({
    connectionString: process.env.DATABASE_URL,
  });

  const prisma = new PrismaClient({ adapter });

  try {
    const result = await prisma.$queryRaw`SELECT 1 AS connected`;
    console.log("Database connection successful:", result);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error("Database connection failed:", error.message);
  process.exitCode = 1;
});
