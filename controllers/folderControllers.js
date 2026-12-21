import { body, matchedData, validationResult } from "express-validator";
import { del } from "@vercel/blob";
import {
  folderAccessFilter,
  getAllPublicFolders,
  getUserFolders,
} from "../db/queries.js";
import { prisma } from "../db/prisma.js";

const validateFolder = [
  body("name")
    .isString()
    .bail()
    .trim()
    .isLength({ min: 4, max: 25 })
    .withMessage("Folder name must be between 4 and 25 characters."),
  body("folderType")
    .isIn(["Public", "Private"])
    .withMessage("Choose folder type"),
];

export const createNewFolder = [
  validateFolder,
  async (req, res, next) => {
    if (!req.isAuthenticated()) {
      return res.sendStatus(401);
    }

    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      try {
        const folders = await getUserFolders(
          req.user.id,
          req.user.role === "admin",
        );

        return res.status(400).render("index", {
          title: "FILEX Homepage",
          folders,
          folderModal: "create",
          folderErrors: errors.array(),
          folderErrorMsg: null,
        });
      } catch (dbErr) {
        return next(dbErr);
      }
    }

    const { name, folderType } = matchedData(req);
    try {
      await prisma.folders.create({
        data: {
          name,
          folderType,
          ownerId: req.user.id,
        },
      });
      return res.redirect("/");
    } catch (error) {
      if (error?.code === "P2002") {
        try {
          const folders = await getUserFolders(
            req.user.id,
            req.user.role === "admin",
          );

          return res.status(409).render("index", {
            title: "FILEX Homepage",
            folders,
            folderModal: "create",
            folderErrors: [],
            folderErrorMsg:
              "This folder name already exists, please pick a different one.",
          });
        } catch (dbErr) {
          return next(dbErr);
        }
      }
      return next(error);
    }
  },
];

export const viewFolder = async (req, res, next) => {
  const folderId = Number(req.params.folderId);
  if (!Number.isSafeInteger(folderId) || folderId <= 0) {
    return res.sendStatus(404);
  }

  try {
    const userId = req.isAuthenticated() ? req.user.id : null;
    const folder = await prisma.folders.findFirst({
      where: {
        id: folderId,
        ...folderAccessFilter(userId, req.user?.role === "admin"),
      },
      include: {
        files: { orderBy: { dateUploaded: "desc" } },
      },
    });

    if (!folder) {
      if (userId === null) {
        const privateFolder = await prisma.folders.findFirst({
          where: { id: folderId, folderType: "Private" },
          select: { id: true },
        });

        if (privateFolder) {
          const folders = await getAllPublicFolders();
          return res.render("index", {
            title: "Sign in to open this folder",
            folders,
            authModal: "signin",
            authReturnTo: req.originalUrl,
            authPromptMsg: "Sign in or create an account to access this folder.",
            authErrors: [],
          });
        }
      }
      return res.sendStatus(404);
    }

    const isFolderManager =
      req.user?.role === "admin" || folder.ownerId === req.user?.id;
    const sharedUsers = isFolderManager
      ? await prisma.users.findMany({
          where: { sharedFolders: { some: { id: folder.id } } },
          select: { id: true, username: true },
          orderBy: { username: "asc" },
        })
      : [];
    const shareMessages = {
      "invalid-username": {
        error: "Enter a username between 4 and 25 characters.",
      },
      "user-not-found": { error: "No registered user has that username." },
      "owner-already-has-access": {
        error: "The folder owner already has access.",
      },
      "already-shared": { error: "That user already has folder access." },
      "user-added": { message: "Folder access granted." },
      "user-removed": { message: "Folder access removed." },
      "link-ready": { message: "External invitation link is ready." },
      "public-link-ready": {
        message: "Anyone can open this public folder link without signing in.",
      },
      "link-revoked": {
        message: "The invitation link was revoked. Existing shared users keep access.",
      },
    };
    const shareFeedback = shareMessages[req.query.shareStatus] ?? {};

    return res.render("folder", {
      title: `${folder.name} — FILEX`,
      folder,
      files: folder.files,
      folders: [folder],
      isFolderManager,
      sharedUsers,
      shareLinkPath:
        isFolderManager && folder.folderType === "Public"
          ? `/folders/${folder.id}`
          : isFolderManager && folder.shareToken
            ? `/share/${encodeURIComponent(folder.shareToken)}`
          : null,
      shareModalOpen: Boolean(shareFeedback.message || shareFeedback.error),
      shareMessage: shareFeedback.message,
      shareError: shareFeedback.error,
    });
  } catch (error) {
    return next(error);
  }
};

export const deleteFolder = async (req, res, next) => {
  if (!req.isAuthenticated()) return res.sendStatus(401);

  const folderId = Number(req.params.folderId);
  if (!Number.isSafeInteger(folderId) || folderId <= 0) {
    return res.sendStatus(400);
  }

  const isAdmin = req.user.role === "admin";
  const where = {
    id: folderId,
    ...(isAdmin ? {} : { ownerId: req.user.id }),
  };

  try {
    const folder = await prisma.folders.findFirst({
      where,
      select: {
        id: true,
        files: { select: { fileURL: true } },
      },
    });

    if (!folder) return res.sendStatus(404);

    const blobUrls = folder.files.map((file) => file.fileURL);
    if (blobUrls.length > 0) {
      await del(blobUrls);
    }

    const deleted = await prisma.$transaction(async (tx) => {
      const currentFolder = await tx.folders.findFirst({
        where,
        select: { id: true },
      });

      if (!currentFolder) return false;

      await tx.files.deleteMany({ where: { folderId: folder.id } });
      const result = await tx.folders.deleteMany({ where });
      return result.count === 1;
    });

    if (!deleted) return res.sendStatus(404);
    return res.redirect("/");
  } catch (error) {
    return next(error);
  }
};
