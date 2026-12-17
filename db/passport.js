import passport from "passport";
import { Strategy as LocalStrategy } from "passport-local";
import { validPassword } from "./passwordUtil.js";
import { prisma } from "./prisma.js";

passport.use(
  new LocalStrategy(async (username, password, done) => {
    try {
      const user = await prisma.users.findUnique({
        where: { username },
        select: { id: true, username: true, hash: true, is_admin: true },
      });

      if (!user) return done(null, false);

      const isValid = await validPassword(password, user.hash);
      if (!isValid) return done(null, false);

      return done(null, {
        id: user.id,
        username: user.username,
        role: user.is_admin ? "admin" : "user",
      });
    } catch (error) {
      return done(error);
    }
  }),
);

passport.serializeUser((user, done) => {
  done(null, user.id);
});

passport.deserializeUser(async (id, done) => {
  try {
    const user = await prisma.users.findUnique({
      where: { id },
      select: { id: true, username: true, is_admin: true },
    });

    if (!user) return done(null, false);
    return done(null, {
      id: user.id,
      username: user.username,
      role: user.is_admin ? "admin" : "user",
    });
  } catch (error) {
    return done(error);
  }
});
