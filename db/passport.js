import passport from "passport";
import { Strategy as LocalStrategy } from "passport-local";
import pool from "./pool.js";
import { validPassword } from "./passwordUtil.js";

passport.use(
  new LocalStrategy(async (username, password, done) => {
    try {
      const result = await pool.query(
        `
          SELECT user_id, fullname, username, hash, member, is_admin 
          FROM users
          WHERE username = $1
        `,
        [username],
      );

      const user = result.rows[0];
      if (!user) return done(null, false);

      const isValid = await validPassword(password, user.hash);
      if (!isValid) return done(null, false);

      return done(null, {
        user_id: user.user_id,
        fullname: user.fullname,
        username: user.username,
        member: user.member,
        is_admin: user.is_admin,
        role: user.is_admin ? "admin" : user.member ? "member" : "user",
      });
    } catch (error) {
      return done(error);
    }
  }),
);

passport.serializeUser((user, done) => {
  done(null, user.user_id);
});

passport.deserializeUser(async (user_id, done) => {
  try {
    const result = await pool.query(
      `
        SELECT user_id, fullname, username, member, is_admin
        FROM users
        WHERE user_id = $1
      `,
      [user_id],
    );

    const user = result.rows[0];
    if (!user) return done(null, false);
    return done(null, {
      user_id: user.user_id,
      fullname: user.fullname,
      username: user.username,
      member: user.member,
      is_admin: user.is_admin,
      role: user.is_admin ? "admin" : user.member ? "member" : "user",
    });
  } catch (error) {
    return done(error);
  }
});
