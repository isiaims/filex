import { Router } from "express";
import {
  createNewUser,
  signInUser,
  signOutUser,
} from "../controllers/userControllers.js";
import {
  createNewFolder,
  deleteFolder,
  viewFolder,
} from "../controllers/folderControllers.js";
import {
  acceptShareInvitation,
  createFolderShareLink,
  removeSharedUser,
  revokeFolderShareLink,
  shareFolderWithUser,
  viewShareInvitation,
} from "../controllers/sharingControllers.js";
import {
  deleteFile,
  downloadFile,
  parseUpload,
  serveFileContent,
  uploadFile,
  viewFile,
} from "../controllers/fileControllers.js";
import { getAllPublicFolders, getUserFolders } from "../db/queries.js";

const indexRouter = Router();

indexRouter.use((req, res, next) => {
  const user = req.user ?? null;
  res.locals.user = user;
  res.locals.isSignedIn = Boolean(user);
  res.locals.isAdmin = user?.role === "admin";
  res.locals.authModal = null;
  res.locals.authErrors = [];
  res.locals.authErrorMsg = null;
  res.locals.authPromptMsg = null;
  res.locals.authReturnTo = "/";
  res.locals.errors = [];
  next();
});

indexRouter.post("/signin", signInUser);

indexRouter.get("/signup", async (req, res, next) => {
  try {
    const folders = await getAllPublicFolders();
    return res.render("index", {
      title: "FILEX Homepage",
      folders,
      authModal: "signup",
    });
  } catch (error) {
    return next(error);
  }
});

indexRouter.post("/signup", createNewUser);

indexRouter.post("/signout", signOutUser);

indexRouter.get("/share/:token", viewShareInvitation);
indexRouter.post("/share/:token/accept", acceptShareInvitation);
indexRouter.post("/folders", createNewFolder);
indexRouter.post(
  "/upload",
  (req, res, next) => (req.isAuthenticated() ? next() : res.sendStatus(401)),
  parseUpload,
  uploadFile,
);
indexRouter.get("/folders/:folderId", viewFolder);
indexRouter.post(
  "/folders/:folderId/share/users",
  shareFolderWithUser,
);
indexRouter.post(
  "/folders/:folderId/share/users/:userId/remove",
  removeSharedUser,
);
indexRouter.post(
  "/folders/:folderId/share-link",
  createFolderShareLink,
);
indexRouter.post(
  "/folders/:folderId/share-link/revoke",
  revokeFolderShareLink,
);
indexRouter.get("/files/:fileId", viewFile);
indexRouter.get("/files/:fileId/download", downloadFile);
indexRouter.get("/files/:fileId/content", serveFileContent);
indexRouter.post(
  "/files/:fileId/delete",
  (req, res, next) => (req.isAuthenticated() ? next() : res.sendStatus(401)),
  deleteFile,
);
indexRouter.post(
  "/folders/:folderId/delete",
  (req, res, next) => (req.isAuthenticated() ? next() : res.sendStatus(401)),
  deleteFolder,
);

indexRouter.get("/", async (req, res, next) => {
  try {
    const folders = req.user
      ? await getUserFolders(req.user.id, req.user.role === "admin")
      : await getAllPublicFolders();

    return res.render("index", {
      title: "FILEX Homepage",
      folders,
    });
  } catch (error) {
    return next(error);
  }
});

indexRouter.get("/new-folder", async (req, res, next) => {
  try {
    const folders = req.user
      ? await getUserFolders(req.user.id, req.user.role === "admin")
      : await getAllPublicFolders();

    return res.render("index", {
      title: "FILEX Homepage",
      folders,
      folderModal: "create",
    });
  } catch (error) {
    return next(error);
  }
});

export default indexRouter;
