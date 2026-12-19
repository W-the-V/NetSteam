// Small, fixed API payloads shaped like the backend's responses.
export const pictures = {
  1: { id: 1, imageLink: "/images/profilePictures/1.jpg" },
  2: { id: 2, imageLink: "/images/profilePictures/2.jpg" },
};

export const demoUser = { id: 1, username: "demoUser", email: "demo@demo.com", profilePictureId: 1 };
export const alice = { id: 2, username: "alice", email: "alice@example.com", profilePictureId: 2 };

export const genres = [
  { id: 1, type: "Action" },
  { id: 2, type: "RPG" },
];

// Shaped like GET /api/home: review totals, not review rows.
const video = (id, title, genreId, reviewCount, positiveCount) => ({
  id,
  title,
  genreId,
  embedURL: `https://www.youtube.com/watch?v=video${id}`,
  imageURL: `https://example.com/${id}.jpg`,
  about: `${title} about text`,
  developer: "Dev Co",
  publisher: "Pub Co",
  releaseDate: "Jan 1, 2020",
  Genre: genres.find((g) => g.id === genreId),
  reviewCount,
  positiveCount,
});

// Alpha Quest has 10 reviews (5 positive), so it shows in "Trending" (needs >= 10).
export const videoObj = {
  1: video(1, "Alpha Quest", 1, 10, 5),
  2: video(2, "Beta Saga", 2, 2, 1),
};

export const reviewObj = {
  501: {
    id: 501,
    score: 1,
    recommended: true,
    body: "Alice likes Alpha",
    userId: alice.id,
    videoId: 1,
    totalCount: 3,
    createdAt: "2026-03-04T15:30:00.000Z",
    updatedAt: "2026-03-04T15:30:00.000Z",
    User: { id: alice.id, username: "alice", profilePictureId: 2, ProfilePicture: pictures[2] },
  },
};
