// One place for username, email and password rules, used by sign up,
// profile edit and the User model.
const { check } = require("express-validator");

const USERNAME_MIN = 4;
const USERNAME_MAX = 30;
const PASSWORD_MIN = 8;
// bcrypt ignores everything after 72 bytes, so longer passwords would give a
// false sense of security.
const PASSWORD_MAX_BYTES = 72;

const MESSAGES = {
  usernameLength: `Username must be ${USERNAME_MIN} to ${USERNAME_MAX} characters.`,
  usernameAt: 'Username cannot contain "@".',
  email: "Please provide a valid email.",
  passwordLength: `Password must be at least ${PASSWORD_MIN} characters.`,
  passwordTooLong: `Password must be at most ${PASSWORD_MAX_BYTES} bytes.`,
};

// Returns the first problem with a username, or null if it's valid.
const usernameProblem = (username) => {
  if (typeof username !== "string") return MESSAGES.usernameLength;
  const trimmed = username.trim();
  if (trimmed.length < USERNAME_MIN || trimmed.length > USERNAME_MAX) return MESSAGES.usernameLength;
  if (trimmed.includes("@")) return MESSAGES.usernameAt;
  return null;
};

// express-validator chains.
const usernameCheck = () =>
  check("username")
    .trim()
    .custom((value) => {
      const problem = usernameProblem(value);
      if (problem) throw new Error(problem);
      return true;
    });

const emailCheck = () =>
  check("email").trim().isEmail().withMessage(MESSAGES.email).bail().toLowerCase();

const passwordCheck = () =>
  check("password")
    .isString()
    .withMessage(MESSAGES.passwordLength)
    .bail()
    .isLength({ min: PASSWORD_MIN })
    .withMessage(MESSAGES.passwordLength)
    .bail()
    .custom((value) => Buffer.byteLength(value, "utf8") <= PASSWORD_MAX_BYTES)
    .withMessage(MESSAGES.passwordTooLong);

module.exports = {
  USERNAME_MIN,
  USERNAME_MAX,
  PASSWORD_MIN,
  PASSWORD_MAX_BYTES,
  MESSAGES,
  usernameProblem,
  usernameCheck,
  emailCheck,
  passwordCheck,
};
