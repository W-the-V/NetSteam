const express = require("express");
const { check } = require("express-validator");
const asyncHandler = require("express-async-handler");

const { handleValidationErrors } = require("../../utils/validation");
const {
  setTokenCookie,
  restoreUser,
  requireAuth,
} = require("../../utils/auth");
const { User, Video, ProfilePicture } = require("../../db/models");

const router = express.Router();

const validateLogin = [
  check("credential")
    .exists({ checkFalsy: true })
    .notEmpty()
    .withMessage("Please provide a valid email or username."),
  check("password")
    .exists({ checkFalsy: true })
    .withMessage("Please provide a password."),
  handleValidationErrors,
];

const validateEdit = [
  check("username")
    .exists({ checkFalsy: true })
    .isLength({ min: 4 })
    .withMessage("Please provide a username with at least 4 characters."),
  check("username").not().isEmail().withMessage("Username cannot be an email."),
  handleValidationErrors,
];

// Log in
router.post(
  "/",
  validateLogin,
  asyncHandler(async (req, res, next) => {
    const { credential, password } = req.body;
    let user = await User.login({ credential, password });

    if (!user) {
      const err = new Error("Login failed");
      err.status = 401;
      err.title = "Login failed";
      err.errors = ["The provided credentials were invalid."];
      return next(err);
    }
    const oldUser = user;
    user = await User.findOne({
      where: { id: user.id },
      include: ProfilePicture,
    });
    user["email"] = oldUser.email;
    await setTokenCookie(res, user);

    return res.json({
      user,
    });
  })
);

// Edit the logged-in user's username and profile picture. Any user id sent in
// the body is ignored. Validation problems are returned as 200 + { errors }
// because that is what the frontend's Profile modal expects.
router.post(
  "/edit",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { info } = req.body;
    const username = typeof info?.username === "string" ? info.username : "";
    if (username.length < 5) {
      return res.json({ errors: "Username must be more than 4 characters" });
    }
    if (username.includes("@")) {
      return res.json({ errors: "Username cannot be an email" });
    }
    const picture = await ProfilePicture.findByPk(info.profilePictureId);
    if (!picture) {
      return res.json({ errors: "Please choose a valid profile picture" });
    }

    const user = req.user;
    user.username = username;
    user.profilePictureId = picture.id;
    await user.save();
    return res.json({ user: user.toSafeObject() });
  })
);

// Log out
router.delete("/", (_req, res) => {
  res.clearCookie("token");
  return res.json({ message: "success" });
});

// Restore session user
router.get(
  "/",
  restoreUser,
  asyncHandler(async (req, res, next) => {
    let { user } = req;
    if (user) {
      user = user.toSafeObject();
      return res.json({
        user,
      });
    } else return res.json({});
  })
);

module.exports = router;
