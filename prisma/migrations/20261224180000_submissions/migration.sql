-- AlterTable
ALTER TABLE "AssignmentSubmission" ADD COLUMN     "answer" TEXT,
ADD COLUMN     "feedback" TEXT,
ADD COLUMN     "fileData" BYTEA,
ADD COLUMN     "fileName" TEXT,
ADD COLUMN     "fileSize" INTEGER,
ADD COLUMN     "grade" INTEGER,
ADD COLUMN     "gradedAt" TIMESTAMP(3);

