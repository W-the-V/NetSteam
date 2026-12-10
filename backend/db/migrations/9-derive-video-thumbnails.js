"use strict";
// Thumbnails are now built from each video's YouTube link (B1 in
// ACTION_PLAN.md), so the stored imageURL column, which pointed at a deleted
// S3 bucket, is dropped. Existing embed links are rewritten to the plain
// https://www.youtube.com/watch?v=ID form (B15); their old query strings were
// malformed ("...&ab_channel=IGN?rel=0&modestbranding=1").
//
// The id pattern is copied here on purpose so this migration keeps working
// if utils/youtube.js changes later.
const YOUTUBE_ID = /(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|shorts\/|v\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})(?![A-Za-z0-9_-])/;

module.exports = {
  up: async (queryInterface) => {
    const { sequelize } = queryInterface;
    await sequelize.transaction(async (transaction) => {
      const [videos] = await sequelize.query('SELECT id, "embedURL" FROM "Videos"', { transaction });
      for (const { id, embedURL } of videos) {
        const match = embedURL.match(YOUTUBE_ID);
        if (!match) continue;
        await sequelize.query('UPDATE "Videos" SET "embedURL" = :url WHERE id = :id', {
          replacements: { url: `https://www.youtube.com/watch?v=${match[1]}`, id },
          transaction,
        });
      }
      await queryInterface.removeColumn("Videos", "imageURL", { transaction });
    });
  },

  // Re-adds the column, filled with the YouTube thumbnails (the original S3
  // links no longer exist). The original embed query strings aren't restored.
  down: async (queryInterface, Sequelize) => {
    const { sequelize } = queryInterface;
    await sequelize.transaction(async (transaction) => {
      await queryInterface.addColumn("Videos", "imageURL", { type: Sequelize.TEXT, allowNull: true }, { transaction });
      const [videos] = await sequelize.query('SELECT id, "embedURL" FROM "Videos"', { transaction });
      for (const { id, embedURL } of videos) {
        const match = embedURL.match(YOUTUBE_ID);
        await sequelize.query('UPDATE "Videos" SET "imageURL" = :url WHERE id = :id', {
          replacements: { url: match ? `https://i.ytimg.com/vi/${match[1]}/hqdefault.jpg` : "", id },
          transaction,
        });
      }
      await queryInterface.changeColumn("Videos", "imageURL", { type: Sequelize.TEXT, allowNull: false }, { transaction });
    });
  },
};
