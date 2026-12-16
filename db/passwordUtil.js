import bcrypt from "bcryptjs";

const SALT_ROUNDS = 12;
const MAX_PASSWORD_BYTES = 72;

export async function validPassword(password, hash) {
  if (
    typeof password !== "string" ||
    Buffer.byteLength(password, "utf8") > MAX_PASSWORD_BYTES ||
    typeof hash !== "string"
  ) {
    return false;
  }
  return bcrypt.compare(password, hash);
}

export async function genPassword(password) {
  if (
    typeof password !== "string" ||
    password.length === 0 ||
    Buffer.byteLength(password, "utf8") > MAX_PASSWORD_BYTES
  ) {
    throw new TypeError("Password cannot be empty");
  }
  return { hash: await bcrypt.hash(password, SALT_ROUNDS) };
}
