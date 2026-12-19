/*
  Warnings:

  - A unique constraint covering the columns `[ownerId,name]` on the table `Folders` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `fileURL` to the `Files` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "Files" ADD COLUMN     "fileURL" TEXT NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "Folders_ownerId_name_key" ON "Folders"("ownerId", "name");
