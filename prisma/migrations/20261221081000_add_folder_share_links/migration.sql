ALTER TABLE "Folders" ADD COLUMN "shareToken" TEXT;

CREATE UNIQUE INDEX "Folders_shareToken_key" ON "Folders"("shareToken");
