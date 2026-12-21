import { randomBytes } from "node:crypto";
import { body, matchedData, validationResult } from "express-validator";
import { getAllPublicFolders } from "../db/queries.js";
import { prisma } from "../db/prisma.js";

const validateUsername = [
  body("username")
    .isString()
    .bail()
    .trim()
    .isLength({ min: 4, max: 25 })
    .withMessage("Enter a username between 4 and 25 characters."),
];

const getFolderId = (value) => {
  const folderId = Number(value);
  return Number.isSafeInteger(folderId) && folderId > 0 ? folderId : null;
};

const getToken = (value) =>
  typeof value === "string" && /^[A-Za-z0-9_-]{43}$/.test(value)
    ? value
    : null;

const canManageFolder = (folder, user) =>
  user.role === "admin" || folder.ownerId === user.id;

const shareRedirect = (folderId, status) =>
  `/folders/${folderId}?shareStatus=${encodeURIComponent(status)}#folderSharing`;

const findManagedFolder = async (folderId, user) => {
  const folder = await prisma.folders.findUnique({
    where: { id: folderId },
    select: { id: true, ownerId: true, folderType: true },
  });
  return folder && canManageFolder(folder, user) ? folder : null;
};

const renderSignInPrompt = async (req, res, returnTo) => {
  const folders = await getAllPublicFolders();
  return res.render("index", {
    title: "Sign in to open this FILEX link",
    folders,
    authModal: "signin",
    authReturnTo: returnTo,
    authPromptMsg: "Sign in or create an account to continue to this folder.",
    authErrors: [],
  });
};

export const shareFolderWithUser = [
  ...validateUsername,
  async (req, res, next) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    const folderId = getFolderId(req.params.folderId);
    if (!folderId) return res.sendStatus(400);

    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.redirect(shareRedirect(folderId, "invalid-username"));
    }

    const { username } = matchedData(req);

    try {
      const folder = await findManagedFolder(folderId, req.user);
      if (!folder) return res.sendStatus(404);

      const user = await prisma.users.findUnique({
        where: { username },
        select: { id: true },
      });
      if (!user) {
        return res.redirect(shareRedirect(folderId, "user-not-found"));
      }
      if (user.id === folder.ownerId) {
        return res.redirect(shareRedirect(folderId, "owner-already-has-access"));
      }

      const existingShare = await prisma.folders.findFirst({
        where: {
          id: folderId,
          sharedWith: { some: { id: user.id } },
        },
        select: { id: true },
      });
      if (existingShare) {
        return res.redirect(shareRedirect(folderId, "already-shared"));
      }

      await prisma.folders.update({
        where: { id: folderId },
        data: { sharedWith: { connect: { id: user.id } } },
      });

      return res.redirect(shareRedirect(folderId, "user-added"));
    } catch (error) {
      return next(error);
    }
  },
];

export const removeSharedUser = async (req, res, next) => {
  if (!req.isAuthenticated()) return res.sendStatus(401);

  const folderId = getFolderId(req.params.folderId);
  const userId = getFolderId(req.params.userId);
  if (!folderId || !userId) return res.sendStatus(400);

  try {
    const folder = await findManagedFolder(folderId, req.user);
    if (!folder) return res.sendStatus(404);

    await prisma.folders.update({
      where: { id: folderId },
      data: { sharedWith: { disconnect: { id: userId } } },
    });

    return res.redirect(shareRedirect(folderId, "user-removed"));
  } catch (error) {
    return next(error);
  }
};

export const createFolderShareLink = async (req, res, next) => {
  if (!req.isAuthenticated()) return res.sendStatus(401);

  const folderId = getFolderId(req.params.folderId);
  if (!folderId) return res.sendStatus(400);

  try {
    const folder = await findManagedFolder(folderId, req.user);
    if (!folder) return res.sendStatus(404);
    if (folder.folderType === "Public") {
      return res.redirect(shareRedirect(folderId, "public-link-ready"));
    }

    const shareToken = randomBytes(32).toString("base64url");
    await prisma.folders.updateMany({
      where: { id: folderId, shareToken: null },
      data: { shareToken },
    });

    return res.redirect(shareRedirect(folderId, "link-ready"));
  } catch (error) {
    return next(error);
  }
};

export const revokeFolderShareLink = async (req, res, next) => {
  if (!req.isAuthenticated()) return res.sendStatus(401);

  const folderId = getFolderId(req.params.folderId);
  if (!folderId) return res.sendStatus(400);

  try {
    const folder = await findManagedFolder(folderId, req.user);
    if (!folder) return res.sendStatus(404);

    await prisma.folders.update({
      where: { id: folderId },
      data: { shareToken: null },
    });

    return res.redirect(shareRedirect(folderId, "link-revoked"));
  } catch (error) {
    return next(error);
  }
};

export const viewShareInvitation = async (req, res, next) => {
  const token = getToken(req.params.token);
  if (!token) return res.sendStatus(404);

  try {
    const folder = await prisma.folders.findUnique({
      where: { shareToken: token },
      select: {
        id: true,
        name: true,
        ownerId: true,
        folderType: true,
        owner: { select: { username: true } },
      },
    });
    if (!folder) return res.sendStatus(404);
    if (folder.folderType === "Public") {
      return res.redirect(`/folders/${folder.id}`);
    }

    if (!req.isAuthenticated()) {
      return await renderSignInPrompt(req, res, req.originalUrl);
    }

    const alreadyHasAccess =
      req.user.role === "admin" ||
      folder.ownerId === req.user.id ||
      Boolean(
        await prisma.folders.findFirst({
          where: {
            id: folder.id,
            sharedWith: { some: { id: req.user.id } },
          },
          select: { id: true },
        }),
      );

    return res.render("share-invite", {
      title: `Folder invitation — ${folder.name}`,
      folder,
      token,
      alreadyHasAccess,
    });
  } catch (error) {
    return next(error);
  }
};

export const acceptShareInvitation = async (req, res, next) => {
  const token = getToken(req.params.token);
  if (!token) return res.sendStatus(404);

  try {
    const folder = await prisma.folders.findUnique({
      where: { shareToken: token },
      select: { id: true, ownerId: true, folderType: true },
    });
    if (!folder) return res.sendStatus(404);
    if (folder.folderType === "Public") {
      return res.redirect(`/folders/${folder.id}`);
    }
    if (!req.isAuthenticated()) {
      return res.redirect(`/share/${encodeURIComponent(token)}`);
    }

    if (req.user.role !== "admin" && folder.ownerId !== req.user.id) {
      const existingShare = await prisma.folders.findFirst({
        where: {
          id: folder.id,
          sharedWith: { some: { id: req.user.id } },
        },
        select: { id: true },
      });

      if (!existingShare) {
        await prisma.folders.update({
          where: { id: folder.id },
          data: { sharedWith: { connect: { id: req.user.id } } },
        });
      }
    }

    return res.redirect(`/folders/${folder.id}`);
  } catch (error) {
    return next(error);
  }
};
