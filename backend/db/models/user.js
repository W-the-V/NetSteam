"use strict";
const bcrypt = require("bcryptjs");
const { Op, fn, col, where } = require("sequelize");
const { USERNAME_MIN, USERNAME_MAX } = require("../../utils/accountRules");

const BCRYPT_ROUNDS = 10;
// Compared against when no user matches, so a login for an unknown account
// takes as long as one with a wrong password (no account enumeration by timing).
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", BCRYPT_ROUNDS);

// The shared demo account. Anyone can log in as it, but its username and
// password can't be changed (see routes/api/session.js).
const DEMO_EMAIL = "demo@demo.com";

const lower = (column) => fn("lower", col(column));

module.exports = (sequelize, DataTypes) => {
  const User = sequelize.define(
    "User",
    {
      username: {
        type: DataTypes.STRING,
        allowNull: false,
        validate: {
          len: [USERNAME_MIN, USERNAME_MAX],
          noAtSign(value) {
            if (value.includes("@")) {
              throw new Error('Username cannot contain "@".');
            }
          },
        },
      },
      email: {
        type: DataTypes.STRING,
        allowNull: false,
        validate: {
          len: [3, 256],
          isEmail: true,
        },
      },
      hashedPassword: {
        type: DataTypes.STRING.BINARY,
        allowNull: false,
        validate: {
          len: [60, 60],
        },
      },
      profilePictureId: DataTypes.INTEGER,
    },
    {
      defaultScope: {
        attributes: {
          exclude: ["hashedPassword", "email", "createdAt", "updatedAt"],
        },
      },
      scopes: {
        currentUser: {
          attributes: { exclude: ["hashedPassword"] },
        },
        loginUser: {
          attributes: {},
        },
      },
    }
  );
  User.associate = function (models) {
    User.hasMany(models.UserList, { foreignKey: "userId" });
    User.hasMany(models.Review, { foreignKey: "userId" });
    User.belongsTo(models.ProfilePicture, { foreignKey: "profilePictureId" });
  };
  User.DEMO_EMAIL = DEMO_EMAIL;

  User.prototype.toSafeObject = function () {
    // remember, this cannot be an arrow function
    const { id, username, email, profilePictureId } = this; // context will be the User instance
    return { id, username, email, profilePictureId };
  };

  User.prototype.isDemo = function () {
    return this.email?.toLowerCase() === DEMO_EMAIL;
  };

  User.prototype.validatePassword = function (password) {
    return bcrypt.compare(password, this.hashedPassword.toString());
  };

  // Case-insensitive lookups, matching the unique lower() indexes (migration 7).
  User.findByUsername = function (username, { excludeId } = {}) {
    const conditions = [where(lower("username"), username.trim().toLowerCase())];
    if (excludeId) conditions.push({ id: { [Op.ne]: excludeId } });
    return User.findOne({ where: { [Op.and]: conditions } });
  };

  User.findByEmail = function (email) {
    return User.findOne({ where: where(lower("email"), email.trim().toLowerCase()) });
  };

  User.login = async function ({ credential, password }) {
    const normalized = String(credential).trim().toLowerCase();
    const user = await User.scope("loginUser").findOne({
      where: {
        [Op.or]: [
          where(lower("username"), normalized),
          where(lower("email"), normalized),
        ],
      },
    });
    if (!user) {
      await bcrypt.compare(password, DUMMY_HASH);
      return null;
    }
    if (await user.validatePassword(password)) {
      return await User.scope("currentUser").findByPk(user.id);
    }
    return null;
  };

  User.signup = async function ({ username, email, password }) {
    const hashedPassword = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const user = await User.create({
      username: username.trim(),
      email: email.trim().toLowerCase(),
      hashedPassword,
    });
    return await User.scope("currentUser").findByPk(user.id);
  };
  return User;
};
