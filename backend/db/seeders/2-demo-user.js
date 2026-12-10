"use strict";
const { faker } = require("@faker-js/faker");
const bcrypt = require("bcryptjs");
const { PROFILE_PICTURE_COUNT } = require("./1-profilePictureSeeder");
const { USERNAME_MIN, USERNAME_MAX } = require("../../utils/accountRules");

const RANDOM_USER_COUNT = 19;

const randomPicture = () => Math.ceil(Math.random() * PROFILE_PICTURE_COUNT);

module.exports = {
  up: async (queryInterface, Sequelize) => {
    const hashedPassword = bcrypt.hashSync("password");
    const users = [
      {
        email: "demo@demo.com",
        username: "demoUser",
        hashedPassword,
        profilePictureId: randomPicture(),
      },
    ];
    // Usernames and emails must be unique ignoring case (migration 7) and
    // follow the sign-up rules, so skip any faker value that doesn't.
    const usernames = new Set(["demouser"]);
    const emails = new Set(["demo@demo.com"]);
    while (users.length <= RANDOM_USER_COUNT) {
      const username = faker.internet.username();
      const email = faker.internet.email().toLowerCase();
      const key = username.toLowerCase();
      if (
        username.length < USERNAME_MIN ||
        username.length > USERNAME_MAX ||
        username.includes("@") ||
        usernames.has(key) ||
        emails.has(email)
      ) {
        continue;
      }
      usernames.add(key);
      emails.add(email);
      users.push({ email, username, hashedPassword, profilePictureId: randomPicture() });
    }
    return queryInterface.bulkInsert("Users", users);
  },

  down: async (queryInterface) => {
    return queryInterface.bulkDelete("Users", null, {});
  },
};
