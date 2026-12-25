-- CreateEnum
CREATE TYPE "DriveResult" AS ENUM ('SHORTLISTED', 'SELECTED', 'REJECTED');

-- AlterEnum
ALTER TYPE "UserRole" ADD VALUE 'PLACEMENT';

-- AlterTable
ALTER TABLE "PlacementApplication" ADD COLUMN     "registeredAt" TIMESTAMP(3),
ADD COLUMN     "result" "DriveResult";

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "pendingApproval" BOOLEAN NOT NULL DEFAULT false;

