// Runs once before all backend tests: makes sure the test database exists,
// then rebuilds its schema from the migrations (undo all, migrate). This
// also checks that every migration's `down` works.
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const backendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export default async function setup() {
  process.env.NODE_ENV = "test";
  const dbConfig = require(path.join(backendDir, "config/database.js")).test;
  const devDatabase = require(path.join(backendDir, "config/database.js")).development.database;

  if (!dbConfig.database || dbConfig.database === devDatabase) {
    throw new Error(
      `Refusing to run tests: the test database ("${dbConfig.database}") must be set and differ from the development database.`
    );
  }

  const { Client } = require("pg");
  const admin = new Client({
    user: dbConfig.username,
    password: dbConfig.password,
    host: dbConfig.host,
    database: "postgres",
  });
  await admin.connect();
  const { rowCount } = await admin.query("SELECT 1 FROM pg_database WHERE datname = $1", [dbConfig.database]);
  if (!rowCount) await admin.query(`CREATE DATABASE "${dbConfig.database}"`);
  await admin.end();

  const cli = require.resolve("sequelize-cli/lib/sequelize");
  for (const command of ["db:migrate:undo:all", "db:migrate"]) {
    const result = spawnSync(process.execPath, [cli, command], {
      cwd: backendDir,
      env: { ...process.env, NODE_ENV: "test" },
      encoding: "utf8",
    });
    if (result.status !== 0) {
      throw new Error(`sequelize ${command} failed:\n${result.stdout}\n${result.stderr}`);
    }
  }
}
