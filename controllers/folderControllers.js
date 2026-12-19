import { body, matchedData, validationResult } from "express-validator";
import { folderAccessFilter, getUserFolders } from "../db/queries.js";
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
        const folders = await getUserFolders(req.user.id);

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
          const folders = await getUserFolders(req.user.id);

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
        ...folderAccessFilter(userId),
      },
      include: {
        files: { orderBy: { dateUploaded: "desc" } },
      },
    });

    if (!folder) return res.sendStatus(404);

    return res.render("folder", {
      title: `${folder.name} — FILEX`,
      folder,
      files: folder.files,
      folders: [folder],
    });
  } catch (error) {
    return next(error);
  }
};

export const deleteFolder = async (req, res, next) => {
  const folderId = Number(req.body("folderId"));
  try {
    if (folderId === 1) {
      return;
    }
    await prisma.folders.delete(folderId);
    res.redirect("/");
  } catch (dbErr) {
    return next(dbErr);
  }
};
