const router = require("express").Router();
const sessionRouter = require("./session.js");
const usersRouter = require("./users.js");
const homeRouter = require("./home.js");
const reviewsRouter = require("./reviews.js");

router.use(homeRouter);

router.use("/session", sessionRouter);

router.use("/users", usersRouter);

router.use("/reviews", reviewsRouter);

module.exports = router;
