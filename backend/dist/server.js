"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const app_1 = require("./app");
const env_1 = require("./config/env");
const migrate_1 = require("./db/migrate");
const seed_1 = require("./db/seed");
const birthdayService_1 = require("./services/birthdayService");
const whatsappService_1 = require("./services/whatsappService");
const whatsappWebClient_1 = require("./services/whatsappWebClient");
async function start() {
    try {
        await (0, migrate_1.runMigrations)();
        await (0, seed_1.seedIfNoAdminExists)();
    }
    catch (err) {
        console.warn("Startup migration/seed check failed:", err);
    }
    const app = (0, app_1.createApp)();
    whatsappWebClient_1.WhatsAppWebClient.autoReconnectIfSaved().catch(() => { });
    whatsappService_1.WhatsAppService.startAutoScheduler();
    birthdayService_1.BirthdayService.startAutoScheduler();
    app.listen(env_1.env.port, "0.0.0.0", () => {
        console.log(`SmartQR Attendance Express API listening on port ${env_1.env.port}`);
    });
}
start();
