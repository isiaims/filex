import { body, matchedData, validationResult } from "express-validator";
import { getAllPublicFolders } from "../db/queries.js";
import { genPassword } from "../db/passwordUtil.js";
import { prisma } from "../db/prisma.js";
import passport from "passport";

const getSafeReturnTo = (value) => {
  if (
    typeof value !== "string" ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.includes("\\")
  ) {
    return "/";
  }

  try {
    const target = new URL(value, "http://filex.local");
    if (target.origin !== "http://filex.local") return "/";
    return `${target.pathname}${target.search}${target.hash}`;
  } catch {
    return "/";
  }
};

export const signInUser = (req, res, next) => {
  passport.authenticate("local", async (err, user) => {
    if (err) return next(err);
    if (!user) {
      try {
        const folders = await getAllPublicFolders();
        return res.status(401).render("index", {
          title: "FILEX Homepage",
          folders,
          authModal: "signin",
          authErrorMsg: "Invalid username or password.",
          authErrors: [],
          authReturnTo: getSafeReturnTo(req.body.returnTo),
        });
      } catch (dbErr) {
        return next(dbErr);
      }
    }
    return req.login(user, (loginErr) => {
      if (loginErr) return next(loginErr);
      return res.redirect(getSafeReturnTo(req.body.returnTo));
    });
  })(req, res, next);
};

export const signOutUser = (req, res, next) => {
  req.logout((err) => {
    if (err) return next(err);
    return res.redirect("/");
  });
};

const validateUser = [
  body("username")
    .isString()
    .bail()
    .trim()
    .isLength({ min: 4, max: 25 })
    .withMessage("Username must be between 4 and 25 characters."),
  body("password")
    .isString()
    .bail()
    .isLength({ min: 8, max: 32 })
    .withMessage("Password must be between 8 and 32 characters")
    .bail()
    .custom((value) => Buffer.byteLength(value, "utf8") <= 72)
    .withMessage("Password must be 72 bytes at most."),
];

export const createNewUser = [
  validateUser,
  async (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      try {
        const folders = await getAllPublicFolders();
        return res.status(400).render("index", {
          title: "FILEX Homepage",
          folders,
          authModal: "signup",
          authErrors: errors.array(),
          authErrorMsg: null,
          authReturnTo: getSafeReturnTo(req.body.returnTo),
          modal: null,
        });
      } catch (dbErr) {
        return next(dbErr);
      }
    }
    const { username, password } = matchedData(req);
    try {
      const { hash } = await genPassword(password);
      const user = await prisma.users.create({
        data: { username, hash, is_admin: false },
        select: { id: true, username: true, is_admin: true },
      });
      req.login(user, (error) => {
        if (error) return next(error);
        res.redirect(getSafeReturnTo(req.body.returnTo));
      });
    } catch (error) {
      if (error.code === "P2002") {
        try {
          const folders = await getAllPublicFolders();
          return res.status(409).render("index", {
            title: "FILEX Homepage",
            folders,
            authModal: "signup",
            authErrors: [],
            authErrorMsg:
              "Username already exists, please pick a different one.",
            authReturnTo: getSafeReturnTo(req.body.returnTo),
            modal: null,
          });
        } catch (dbErr) {
          return next(dbErr);
        }
      }
      return next(error);
    }
  },
];
