import { createApp } from "./app";
import { env } from "./config/env";
import { runMigrations } from "./db/migrate";

async function start() {
  try {
    await runMigrations();
  } catch (err) {
    console.warn("Startup migration check skipped or failed:", err);
  }

  const app = createApp();
  app.listen(env.port, "0.0.0.0", () => {
    console.log(`SmartQR Attendance Express API listening on port ${env.port}`);
  });
}

start();

