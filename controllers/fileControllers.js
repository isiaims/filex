import { randomUUID } from "node:crypto";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { del, get, put } from "@vercel/blob";
import multer from "multer";
import { folderAccessFilter } from "../db/queries.js";
import { prisma } from "../db/prisma.js";

const MAX_FOLDER_BYTES = 50n * 1024n * 1024n;
const MAX_UPLOAD_BYTES = Number(MAX_FOLDER_BYTES);
const uploadSingleFile = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES },
}).single("file");

class FolderSizeLimitError extends Error {}

export const parseUpload = (req, res, next) => {
  uploadSingleFile(req, res, (error) => {
    if (
      error instanceof multer.MulterError &&
      error.code === "LIMIT_FILE_SIZE"
    ) {
      return res
        .status(413)
        .send("A file cannot exceed the 50 MB folder limit.");
    }
    if (error) return next(error);
    return next();
  });
};

export const uploadFile = async (req, res, next) => {
  if (!req.isAuthenticated()) return res.sendStatus(401);
  if (!req.file) return res.status(400).send("Choose a file to upload.");

  const folderId = Number(req.body.folderId);
  if (!Number.isSafeInteger(folderId) || folderId <= 0) {
    return res.sendStatus(400);
  }

  const fileSize = BigInt(req.file.size);

  try {
    const folder = await prisma.folders.findFirst({
      where: { id: folderId, ownerId: req.user.id },
      select: { id: true, totalSizeBytes: true },
    });

    if (!folder) return res.sendStatus(404);
    if (folder.totalSizeBytes + fileSize > MAX_FOLDER_BYTES) {
      return res
        .status(413)
        .send("This upload would exceed the folder's 50 MB limit.");
    }

    const extension = path
      .extname(req.file.originalname)
      .slice(1)
      .replace(/[^a-zA-Z0-9]/g, "")
      .toLowerCase();
    let baseName = path
      .basename(String(req.body.name ?? "").trim())
      .replace(/[\\/]/g, "_")
      .replace(/[^a-zA-Z0-9._-]/g, "_");

    if (extension && path.extname(baseName).toLowerCase() === `.${extension}`) {
      baseName = baseName.slice(0, -(extension.length + 1));
    }
    if (!baseName) return res.status(400).send("Enter a valid file name.");

    const name = extension ? `${baseName}.${extension}` : baseName;
    const pathname =
      `users/${req.user.id}/folders/${folder.id}/` + `${randomUUID()}-${name}`;
    const blob = await put(pathname, req.file.buffer, {
      access: "private",
      contentType: req.file.mimetype || "application/octet-stream",
    });

    try {
      await prisma.$transaction(async (tx) => {
        const reservation = await tx.folders.updateMany({
          where: {
            id: folder.id,
            ownerId: req.user.id,
            totalSizeBytes: { lte: MAX_FOLDER_BYTES - fileSize },
          },
          data: { totalSizeBytes: { increment: fileSize } },
        });

        if (reservation.count !== 1) {
          throw new FolderSizeLimitError("Folder size limit exceeded");
        }

        await tx.files.create({
          data: {
            name,
            extension,
            folderId: folder.id,
            ownerId: req.user.id,
            fileURL: blob.url,
            sizeBytes: fileSize,
            mimeType: req.file.mimetype || null,
          },
        });
      });
    } catch (error) {
      try {
        await del(blob.url);
      } catch (cleanupError) {
        console.error(
          "Could not remove the uploaded blob after database failure:",
          cleanupError,
        );
      }

      if (error instanceof FolderSizeLimitError) {
        return res
          .status(413)
          .send("This upload would exceed the folder's 50 MB limit.");
      }
      if (error?.code === "P2002") {
        return res
          .status(409)
          .send("A file with that name already exists in this folder.");
      }
      return next(error);
    }

    return res.redirect("/");
  } catch (error) {
    return next(error);
  }
};

const findAccessibleFile = (fileId, userId, isAdmin = false) =>
  prisma.files.findFirst({
    where: {
      id: fileId,
      folder: { is: folderAccessFilter(userId, isAdmin) },
    },
    include: {
      folder: true,
      owner: { select: { username: true } },
    },
  });

export const viewFile = async (req, res, next) => {
  const fileId = Number(req.params.fileId);
  if (!Number.isSafeInteger(fileId) || fileId <= 0) {
    return res.sendStatus(404);
  }

  try {
    const userId = req.isAuthenticated() ? req.user.id : null;
    const file = await findAccessibleFile(
      fileId,
      userId,
      req.user?.role === "admin",
    );
    if (!file) return res.sendStatus(404);

    return res.render("file", {
      title: `${file.name} — FILEX`,
      file,
      folder: file.folder,
      folders: [file.folder],
    });
  } catch (error) {
    return next(error);
  }
};

const streamFile = async (req, res, next, disposition) => {
  const fileId = Number(req.params.fileId);
  if (!Number.isSafeInteger(fileId) || fileId <= 0) {
    return res.sendStatus(404);
  }

  try {
    const userId = req.isAuthenticated() ? req.user.id : null;
    const file = await findAccessibleFile(
      fileId,
      userId,
      req.user?.role === "admin",
    );
    if (!file) return res.sendStatus(404);

    const blob = await get(file.fileURL, { access: "private" });
    if (!blob?.stream) return res.sendStatus(404);

    if (disposition === "attachment") {
      await prisma.files.update({
        where: { id: file.id },
        data: { downloadCount: { increment: 1 } },
      });
      res.attachment(file.name);
    } else {
      res.setHeader("Content-Disposition", "inline");
    }

    res.type(file.mimeType || "application/octet-stream");
    res.setHeader("X-Content-Type-Options", "nosniff");
    return await pipeline(Readable.fromWeb(blob.stream), res);
  } catch (error) {
    return next(error);
  }
};

export const downloadFile = (req, res, next) =>
  streamFile(req, res, next, "attachment");

export const serveFileContent = (req, res, next) =>
  streamFile(req, res, next, "inline");

export const deleteFile = async (req, res, next) => {
  if (!req.isAuthenticated()) return res.sendStatus(401);

  const fileId = Number(req.params.fileId);
  if (!Number.isSafeInteger(fileId) || fileId <= 0) {
    return res.sendStatus(400);
  }

  const isAdmin = req.user.role === "admin";
  const where = {
    id: fileId,
    ...(isAdmin ? {} : { ownerId: req.user.id }),
  };

  try {
    const file = await prisma.files.findFirst({
      where,
      select: { id: true, folderId: true, fileURL: true, sizeBytes: true },
    });

    if (!file) return res.sendStatus(404);

    await del(file.fileURL);

    const deleted = await prisma.$transaction(async (tx) => {
      const result = await tx.files.deleteMany({
        where,
      });

      if (result.count === 0) return false;

      await tx.folders.update({
        where: { id: file.folderId },
        data: { totalSizeBytes: { decrement: file.sizeBytes } },
      });

      return true;
    });
    if (!deleted) return res.sendStatus(404);
    return res.redirect(`/folders/${file.folderId}`);
  } catch (error) {
    return next(error);
  }
};
