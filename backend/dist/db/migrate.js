"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.runMigrations = runMigrations;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const db_1 = require("../config/db");
async function runMigrations() {
    const distMigrations = path_1.default.join(__dirname, "migrations");
    const srcMigrations = path_1.default.resolve(__dirname, "../../src/db/migrations");
    const migrationsDir = fs_1.default.existsSync(distMigrations)
        ? distMigrations
        : srcMigrations;
    const files = fs_1.default
        .readdirSync(migrationsDir)
        .filter((f) => f.endsWith(".sql"))
        .sort();
    for (const file of files) {
        const sql = fs_1.default.readFileSync(path_1.default.join(migrationsDir, file), "utf-8");
        await db_1.pool.query(sql);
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
