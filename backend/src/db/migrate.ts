import fs from "fs";
import path from "path";
import { pool } from "../config/db";

export async function isPostgisAvailable(): Promise<boolean> {
  try {
    const res = await pool.query(
      `SELECT 1 FROM pg_available_extensions WHERE name = 'postgis' LIMIT 1`
    );
    return res.rows.length > 0;
  } catch {
    return false;
  }
}

export async function runMigrations() {
  const distMigrations = path.join(__dirname, "migrations");
  const srcMigrations = path.resolve(__dirname, "../../src/db/migrations");
  const migrationsDir = fs.existsSync(distMigrations)
    ? distMigrations
    : srcMigrations;

  const hasPostgis = await isPostgisAvailable();

  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith(".sql"))
    .sort();

  for (const file of files) {
    let sql = fs.readFileSync(path.join(migrationsDir, file), "utf-8");
    if (!hasPostgis) {
      console.warn(
        "PostGIS extension not available on this PostgreSQL instance; using Haversine geofencing mode."
      );
      sql = sql
        .replace(/CREATE EXTENSION IF NOT EXISTS postgis;/gi, "")
        .replace(/geofence GEOGRAPHY\(POINT, 4326\) NOT NULL,/gi, "geofence TEXT,")
        .replace(
          /CREATE INDEX IF NOT EXISTS idx_locations_geofence ON locations USING GIST \(geofence\);/gi,
          ""
        );
    }
    await pool.query(sql);
    console.log(`Applied migration: ${file}`);
  }
}

if (require.main === module) {
  runMigrations()
    .then(() => {
      console.log("All PostgreSQL migrations completed.");
      process.exit(0);
    })
    .catch((err) => {
      console.error("Migration failed:", err);
      process.exit(1);
    });
}
