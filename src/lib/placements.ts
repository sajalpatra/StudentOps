// Row locks that stop a drive being deleted while a student registers for it.
// Call these inside prisma.$transaction: the lock lasts until it ends.

import type { Prisma } from "@prisma/client";

type Tx = Prisma.TransactionClient;

/** Before registering a student. False if the drive no longer exists. */
export async function holdPlacement(tx: Tx, id: string): Promise<boolean> {
  const rows = await tx.$queryRaw<unknown[]>`
    SELECT "id" FROM "Placement" WHERE "id" = ${id} FOR SHARE`;

  return rows.length > 0;
}

/** Before deleting: waits for registrations in progress. */
export async function lockPlacement(tx: Tx, id: string): Promise<boolean> {
  const rows = await tx.$queryRaw<unknown[]>`
    SELECT "id" FROM "Placement" WHERE "id" = ${id} FOR UPDATE`;

  return rows.length > 0;
}
