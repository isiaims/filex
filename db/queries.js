import { prisma } from "./prisma.js";

export const getAllFolders = () => prisma.folders.findMany();

export const getAllPublicFolders = () =>
  prisma.folders.findMany({
    where: { folderType: "Public" },
  });

export const folderAccessFilter = (userId, isAdmin = false) => {
  if (isAdmin) return {};

  return {
    OR: [
      { folderType: "Public" },
      ...(userId === null
        ? []
        : [{ ownerId: userId }, { sharedWith: { some: { id: userId } } }]),
    ],
  };
};

export const getUserFolders = (id, isAdmin = false) =>
  prisma.folders.findMany({
    where: folderAccessFilter(id, isAdmin),
  });

export const getUserFiles = (folderId) =>
  prisma.files.findMany({
    where: { folderId },
  });
