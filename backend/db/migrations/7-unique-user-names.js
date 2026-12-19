"use strict";
// Usernames and emails are unique regardless of case (S3 in ACTION_PLAN.md).
// Login matches either one, so duplicates would make it ambiguous.
// This fails if the table already has case-insensitive duplicates; remove
// them first (or run `npm run db:reset`).
module.exports = {
  up: async (queryInterface) => {
    await queryInterface.sequelize.query(
      'CREATE UNIQUE INDEX users_username_lower_unique ON "Users" (lower("username"))'
    );
    await queryInterface.sequelize.query(
      'CREATE UNIQUE INDEX users_email_lower_unique ON "Users" (lower("email"))'
    );
  },
  down: async (queryInterface) => {
    await queryInterface.sequelize.query("DROP INDEX IF EXISTS users_email_lower_unique");
    await queryInterface.sequelize.query("DROP INDEX IF EXISTS users_username_lower_unique");
  },
};
