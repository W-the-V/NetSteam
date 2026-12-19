const express = require("express");
const { check } = require("express-validator");

const { handleValidationErrors } = require("../../utils/validation");
const { usernameProblem } = require("../../utils/accountRules");
const { httpError } = require("../../utils/errors");
const { loginLimiter } = require("../../utils/rateLimit");
const { setTokenCookie, restoreUser, requireAuth } = require("../../utils/auth");
const { User, ProfilePicture } = require("../../db/models");

const router = express.Router();

const validateLogin = [
  check("credential")
    .exists({ checkFalsy: true })
    .withMessage("Please provide a valid email or username."),
  check("password")
    .exists({ checkFalsy: true })
    .withMessage("Please provide a password."),
  handleValidationErrors,
];

// Log in
router.post("/", loginLimiter, validateLogin, async (req, res, next) => {
  const { credential, password } = req.body;
  const loggedIn = await User.login({ credential, password });

  if (!loggedIn) {
    return next(httpError(401, "Login failed", ["The provided credentials were invalid."]));
  }
  const user = await User.findOne({
    where: { id: loggedIn.id },
    include: ProfilePicture,
  });
  user.email = loggedIn.email;
  setTokenCookie(res, user);

  return res.json({ user });
});

// Edit the logged-in user's username and profile picture. Any user id sent in
// the body is ignored. Validation problems are returned as 200 + { errors }
// because that is what the frontend's Profile modal expects.
router.post("/edit", requireAuth, async (req, res) => {
  const { info } = req.body;
  const user = req.user;
  const username = typeof info?.username === "string" ? info.username.trim() : "";

  const problem = usernameProblem(username);
  if (problem) return res.json({ errors: problem });

  const renaming = username !== user.username;
  if (renaming && user.isDemo()) {
    return res.json({ errors: "The demo account's username can't be changed." });
  }
  if (renaming && (await User.findByUsername(username, { excludeId: user.id }))) {
    return res.json({ errors: "That username is already taken." });
  }

  const picture = await ProfilePicture.findByPk(Number(info.profilePictureId) || 0);
  if (!picture) {
    return res.json({ errors: "Please choose a valid profile picture" });
  }

  user.username = username;
  user.profilePictureId = picture.id;
  await user.save();
  return res.json({ user: user.toSafeObject() });
});

// Log out
router.delete("/", (_req, res) => {
  res.clearCookie("token");
  return res.json({ message: "success" });
});

// Restore session user
router.get("/", restoreUser, (req, res) => {
  const { user } = req;
  if (user) return res.json({ user: user.toSafeObject() });
  return res.json({});
});

module.exports = router;
