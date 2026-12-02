"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.isPostgisAvailable = isPostgisAvailable;
exports.runMigrations = runMigrations;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const db_1 = require("../config/db");
async function isPostgisAvailable() {
    try {
        const res = await db_1.pool.query(`SELECT 1 FROM pg_available_extensions WHERE name = 'postgis' LIMIT 1`);
        return res.rows.length > 0;
    }
    catch {
        return false;
    }
}
async function runMigrations() {
    const distMigrations = path_1.default.join(__dirname, "migrations");
    const srcMigrations = path_1.default.resolve(__dirname, "../../src/db/migrations");
    const migrationsDir = fs_1.default.existsSync(distMigrations)
        ? distMigrations
        : srcMigrations;
    const hasPostgis = await isPostgisAvailable();
    const files = fs_1.default
        .readdirSync(migrationsDir)
        .filter((f) => f.endsWith(".sql"))
        .sort();
    for (const file of files) {
        let sql = fs_1.default.readFileSync(path_1.default.join(migrationsDir, file), "utf-8");
        if (!hasPostgis) {
            console.warn("PostGIS extension not available on this PostgreSQL instance; using Haversine geofencing mode.");
            sql = sql
                .replace(/CREATE EXTENSION IF NOT EXISTS postgis;/gi, "")
                .replace(/geofence GEOGRAPHY\(POINT, 4326\) NOT NULL,/gi, "geofence TEXT,")
                .replace(/CREATE INDEX IF NOT EXISTS idx_locations_geofence ON locations USING GIST \(geofence\);/gi, "");
        }
        await db_1.pool.query(sql);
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
