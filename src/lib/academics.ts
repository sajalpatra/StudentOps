// Records store a department code or batch name as plain text (no foreign key).
// Row locks stop one being renamed or deleted while a record that uses it is
// being saved. Call these inside prisma.$transaction: the lock lasts until it ends.

import type { Prisma } from "@prisma/client";

type Tx = Prisma.TransactionClient;

/** Before saving a record with this code. False if there is no such department. */
export async function holdDepartment(tx: Tx, code: string): Promise<boolean> {
  const rows = await tx.$queryRaw<unknown[]>`
    SELECT "id" FROM "Department" WHERE "code" = ${code} FOR SHARE`;

  return rows.length > 0;
}

/** Before saving a record with this batch name. False if there is no such batch. */
export async function holdBatch(tx: Tx, name: string): Promise<boolean> {
  const rows = await tx.$queryRaw<unknown[]>`
    SELECT "id" FROM "Batch" WHERE "name" = ${name} FOR SHARE`;

  return rows.length > 0;
}

/** Before renaming or deleting: waits for saves in progress. */
export async function lockDepartment(tx: Tx, id: string) {
  const rows = await tx.$queryRaw<{ id: string; code: string }[]>`
    SELECT "id", "code" FROM "Department" WHERE "id" = ${id} FOR UPDATE`;

  return rows[0] ?? null;
}

export async function lockBatch(tx: Tx, id: string) {
  const rows = await tx.$queryRaw<{ id: string; name: string }[]>`
    SELECT "id", "name" FROM "Batch" WHERE "id" = ${id} FOR UPDATE`;

  return rows[0] ?? null;
}
