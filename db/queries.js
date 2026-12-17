import { genPassword } from "./passwordUtil.js";
import { prisma } from "./prisma.js";

export const getAllFolders = () => prisma.folders.findMany();

export const getAllPublicFolders = () =>
  prisma.folders.findMany({
    where: { folderType: "Public" },
  });

export const getUserFolders = (id) =>
  prisma.folders.findMany({
    where: {
      OR: [
        { ownerId: id },
        { sharedWith: { some: { id } } },
        { folderType: "Public" },
      ],
    },
  });

export const getUserFiles = (folderId) =>
  prisma.files.findMany({
    where: { folderId },
  });
