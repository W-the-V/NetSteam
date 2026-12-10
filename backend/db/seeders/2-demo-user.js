"use strict";
const { faker } = require("@faker-js/faker");
const bcrypt = require("bcryptjs");
const { PROFILE_PICTURE_COUNT } = require("./1-profilePictureSeeder");

module.exports = {
  up: async (queryInterface, Sequelize) => {
    const userFunc = () => {
      let users = [];
      for (let i = 1; i <= 20; i++) {
        if (i === 1) {
          users.push({
            email: "demo@demo.com",
            username: "demoUser",
            hashedPassword: bcrypt.hashSync("password"),
            profilePictureId: Math.ceil(Math.random() * PROFILE_PICTURE_COUNT),
          });
        } else {
          users.push({
            email: faker.internet.email(),
            username: faker.internet.username(),
            hashedPassword: bcrypt.hashSync("password"),
            profilePictureId: Math.ceil(Math.random() * PROFILE_PICTURE_COUNT),
          });
        }
      }
      return users;
    };
    let users = userFunc();
    return queryInterface.bulkInsert("Users", users);
  },

  down: async (queryInterface, Sequelize) => {
    const Op = Sequelize.Op;
    return queryInterface.bulkDelete("Users", null, {});
  },
};
