"use strict";

// Profile pictures are served by the backend from backend/images/profilePictures
// (see the /images static route in app.js). To add more, drop N.jpg files into
// that folder (numbered consecutively) and re-run the seeders.
const PROFILE_PICTURE_COUNT = 5;

module.exports = {
  PROFILE_PICTURE_COUNT,

  up: (queryInterface, Sequelize) => {
    const pictures = [];
    for (let i = 1; i <= PROFILE_PICTURE_COUNT; i++) {
      pictures.push({
        imageLink: `/images/profilePictures/${i}.jpg`,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }
    return queryInterface.bulkInsert("ProfilePictures", pictures);
  },

  down: (queryInterface, Sequelize) => {
    return queryInterface.bulkDelete("ProfilePictures", null, {});
  },
};
