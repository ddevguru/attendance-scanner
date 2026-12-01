import fs from "fs";
import path from "path";
import { pool } from "../config/db";

export async function runMigrations() {
  const distMigrations = path.join(__dirname, "migrations");
  const srcMigrations = path.resolve(__dirname, "../../src/db/migrations");
  const migrationsDir = fs.existsSync(distMigrations)
    ? distMigrations
    : srcMigrations;

  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith(".sql"))
    .sort();

  for (const file of files) {
    const sql = fs.readFileSync(path.join(migrationsDir, file), "utf-8");
    await pool.query(sql);
    console.log(`Applied migration: ${file}`);
  }
}

if (require.main === module) {
  runMigrations()
    .then(() => {
      console.log("All PostgreSQL + PostGIS migrations completed.");
      process.exit(0);
    })
    .catch((err) => {
      console.error("Migration failed:", err);
      process.exit(1);
    });
}
