import { genPassword } from "./passwordUtil.js";
import { prisma } from "./prisma.js";

export const getAllFolders = () => prisma.folders.findMany();

export const getAllPublicFolders = () =>
  prisma.folders.findMany({
    where: { folderType: "Public" },
  });

export const folderAccessFilter = (userId) => ({
  OR: [
    { folderType: "Public" },
    ...(userId === null
      ? []
      : [{ ownerId: userId }, { sharedWith: { some: { id: userId } } }]),
  ],
});

export const getUserFolders = (id) =>
  prisma.folders.findMany({
    where: folderAccessFilter(id),
  });

export const getUserFiles = (folderId) =>
  prisma.files.findMany({
    where: { folderId },
  });
