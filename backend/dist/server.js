"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const app_1 = require("./app");
const env_1 = require("./config/env");
const migrate_1 = require("./db/migrate");
async function start() {
    try {
        await (0, migrate_1.runMigrations)();
    }
    catch (err) {
        console.warn("Startup migration check skipped or failed:", err);
    }
    const app = (0, app_1.createApp)();
    app.listen(env_1.env.port, "0.0.0.0", () => {
        console.log(`SmartQR Attendance Express API listening on port ${env_1.env.port}`);
    });
}
start();
