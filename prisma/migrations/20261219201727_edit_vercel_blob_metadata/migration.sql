-- AlterTable
ALTER TABLE "Files" ADD COLUMN     "mimeType" TEXT,
ADD COLUMN     "sizeBytes" BIGINT NOT NULL DEFAULT 0;
