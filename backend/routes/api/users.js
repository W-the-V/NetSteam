const express = require("express");

const { handleValidationErrors } = require("../../utils/validation");
const { usernameCheck, emailCheck, passwordCheck } = require("../../utils/accountRules");
const { httpError } = require("../../utils/errors");
const { signupLimiter } = require("../../utils/rateLimit");
const { setTokenCookie } = require("../../utils/auth");
const { User, ProfilePicture } = require("../../db/models");

const router = express.Router();

const validateSignup = [emailCheck(), usernameCheck(), passwordCheck(), handleValidationErrors];

// Sign up
router.post("/", signupLimiter, validateSignup, async (req, res, next) => {
  const { email, password, username } = req.body;

  // Friendly messages for the common case; the unique indexes still catch
  // races between two sign-ups (handled as 409 in utils/errors.js).
  const problems = [];
  if (await User.findByEmail(email)) problems.push("An account with that email already exists.");
  if (await User.findByUsername(username)) problems.push("That username is already taken.");
  if (problems.length) return next(httpError(409, "Conflict", problems));

  const user = await User.signup({ email, username, password });
  setTokenCookie(res, user);
  return res.json({ user });
});

router.get("/profile", async (_req, res) => {
  const picturesArr = await ProfilePicture.findAll();
  const pictures = {};
  picturesArr.forEach((picture) => {
    pictures[picture.id] = picture.dataValues;
  });
  return res.json({ pictures });
});

module.exports = router;
