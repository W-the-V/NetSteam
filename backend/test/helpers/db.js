// Test data. resetDb() empties every table and inserts a small, fixed data
// set, so each test starts from the same known state.
const bcrypt = require("bcryptjs");
const db = require("../../db/models");

const PASSWORD = "password";
// Hashing is slow on purpose; hash once and reuse it for every user.
const HASHED_PASSWORD = bcrypt.hashSync(PASSWORD, 4);

const TABLES = ["Reviews", "UserLists", "Videos", "Genres", "Users", "ProfilePictures"];

const resetDb = async () => {
  const { sequelize, ProfilePicture, Genre, Video, User, Review } = db;
  await sequelize.query(
    `TRUNCATE ${TABLES.map((t) => `"${t}"`).join(", ")} RESTART IDENTITY CASCADE`
  );

  const pictures = await ProfilePicture.bulkCreate(
    [1, 2, 3].map((n) => ({ imageLink: `/images/profilePictures/${n}.jpg` }))
  );
  const [action, rpg] = await Genre.bulkCreate([{ type: "Action" }, { type: "RPG" }]);

  const videoDefaults = {
    about: "About text",
    developer: "Dev Co",
    publisher: "Pub Co",
    releaseDate: "Jan 1, 2020",
  };
  const [videoA, videoB] = await Video.bulkCreate([
    { ...videoDefaults, title: "Alpha Quest", genreId: action.id, embedURL: "https://www.youtube.com/watch?v=aaaaaaaaaaa" },
    { ...videoDefaults, title: "Beta Saga", genreId: rpg.id, embedURL: "https://www.youtube.com/watch?v=bbbbbbbbbbb" },
  ]);

  const [demo, alice, bob] = await User.bulkCreate([
    { username: "demoUser", email: "demo@demo.com", hashedPassword: HASHED_PASSWORD, profilePictureId: pictures[0].id },
    { username: "alice", email: "alice@example.com", hashedPassword: HASHED_PASSWORD, profilePictureId: pictures[1].id },
    { username: "bobby", email: "bob@example.com", hashedPassword: HASHED_PASSWORD, profilePictureId: pictures[2].id },
  ]);

  const [aliceReview, bobReview] = await Review.bulkCreate([
    { score: 1, recommended: true, body: "Alice likes Alpha", userId: alice.id, videoId: videoA.id },
    { score: 0, recommended: false, body: "Bob dislikes Alpha", userId: bob.id, videoId: videoA.id },
    { score: 1, recommended: true, body: "Alice likes Beta", userId: alice.id, videoId: videoB.id },
  ]);

  return {
    pictures,
    genres: { action, rpg },
    videos: { videoA, videoB },
    users: { demo, alice, bob },
    reviews: { aliceReview, bobReview },
  };
};

module.exports = { resetDb, PASSWORD };
