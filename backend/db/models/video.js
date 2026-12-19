"use strict";
const { thumbnailURL, normalizeYoutubeURL } = require("../../utils/youtube");

module.exports = (sequelize, DataTypes) => {
  const Video = sequelize.define(
    "Video",
    {
      // A YouTube link. Stored in the canonical watch?v=ID form.
      embedURL: {
        type: DataTypes.TEXT,
        allowNull: false,
        set(value) {
          this.setDataValue("embedURL", normalizeYoutubeURL(value) || value);
        },
        validate: {
          isYoutubeLink(value) {
            if (!normalizeYoutubeURL(value)) throw new Error("embedURL must be a YouTube video link.");
          },
        },
      },
      title: DataTypes.STRING,
      about: DataTypes.TEXT,
      genreId: DataTypes.INTEGER,
      // The thumbnail, built from embedURL (not stored; see migration 9).
      imageURL: {
        type: DataTypes.VIRTUAL(DataTypes.TEXT, ["embedURL"]),
        get() {
          return thumbnailURL(this.getDataValue("embedURL"));
        },
      },
      developer: DataTypes.STRING,
      publisher: DataTypes.STRING,
      releaseDate: DataTypes.STRING,
    },
    {}
  );
  Video.associate = function (models) {
    Video.hasMany(models.UserList, { foreignKey: "videoId" });
    Video.hasMany(models.Review, { foreignKey: "videoId" });
    Video.belongsTo(models.Genre, { foreignKey: "genreId" });
  };
  return Video;
};
