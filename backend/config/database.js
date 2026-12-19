const config = require('./index');

const db = config.db;
const username = db.username;
const password = db.password;
const database = db.database;
const host = db.host;

module.exports = {
  development: {
    username,
    password,
    database,
    host,
    dialect: 'postgres',
    seederStorage: 'sequelize'
  },
  // Used by the automated tests (NODE_ENV=test). Same server and login as
  // development, but a separate database that the tests wipe and re-create.
  test: {
    username,
    password,
    database: process.env.DB_TEST_DATABASE || 'netsteam_test',
    host,
    dialect: 'postgres',
    seederStorage: 'sequelize',
    logging: false
  },
  production: {
    use_env_variable: 'DATABASE_URL',
    dialect: 'postgres',
    dialectOptions: {
      ssl: {
        require: true,
        rejectUnauthorized: false
      }
    },
    seederStorage: 'sequelize'
  }
};
