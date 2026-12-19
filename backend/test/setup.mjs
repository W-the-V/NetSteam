// Runs in each test file's process. Closes the Sequelize pool when the file
// is done so the test run can exit.
import { afterAll } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const db = require("../db/models");

afterAll(async () => {
  await db.sequelize.close();
});
