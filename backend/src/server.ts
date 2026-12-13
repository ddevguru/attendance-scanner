import { createApp } from "./app";
import { env } from "./config/env";
import { runMigrations } from "./db/migrate";
import { seedIfNoAdminExists } from "./db/seed";
import { WhatsAppService } from "./services/whatsappService";

async function start() {
  try {
    await runMigrations();
    await seedIfNoAdminExists();
  } catch (err) {
    console.warn("Startup migration/seed check failed:", err);
  }

  const app = createApp();
  WhatsAppService.startAutoScheduler();
  app.listen(env.port, "0.0.0.0", () => {
    console.log(`SmartQR Attendance Express API listening on port ${env.port}`);
  });
}

start();
