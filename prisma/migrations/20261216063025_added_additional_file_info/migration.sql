/*
  Warnings:

  - You are about to drop the column `email` on the `Users` table. All the data in the column will be lost.
  - You are about to drop the column `name` on the `Users` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[folderId,name]` on the table `Files` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[username]` on the table `Users` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `extension` to the `Files` table without a default value. This is not possible if the table is not empty.
  - Added the required column `username` to the `Users` table without a default value. This is not possible if the table is not empty.

*/
-- DropIndex
DROP INDEX "Users_email_key";

-- AlterTable
ALTER TABLE "Files" ADD COLUMN     "dateUploaded" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "extension" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "Folders" ADD COLUMN     "totalSizeBytes" BIGINT NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "Users" DROP COLUMN "email",
DROP COLUMN "name",
ADD COLUMN     "username" TEXT NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "Files_folderId_name_key" ON "Files"("folderId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "Users_username_key" ON "Users"("username");
