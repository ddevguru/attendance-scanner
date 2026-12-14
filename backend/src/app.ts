import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import swaggerUi from "swagger-ui-express";
import { env } from "./config/env";
import { errorHandler } from "./middleware/errorHandler";
import adminRoutes from "./routes/adminRoutes";
import authRoutes from "./routes/authRoutes";
import birthdayRoutes from "./routes/birthdayRoutes";
import locationRoutes from "./routes/locationRoutes";
import matchBannerRoutes from "./routes/matchBannerRoutes";
import qrRoutes from "./routes/qrRoutes";
import reportRoutes from "./routes/reportRoutes";
import scanRoutes from "./routes/scanRoutes";
import userRoutes from "./routes/userRoutes";
import whatsappRoutes from "./routes/whatsappRoutes";

const openApiSpec = {
  openapi: "3.0.3",
  info: {
    title: "Smart QR Attendance & Geo-Fencing API (Node.js / Express)",
    version: "1.0.0",
    description:
      "Production REST API with PostgreSQL + PostGIS geofencing, Redis rate-limiting/QR caching, and JWT auth.",
  },
  servers: [{ url: "/api/v1" }],
  paths: {
    "/health": { get: { summary: "Health Check", responses: { "200": { description: "OK" } } } },
    "/auth/register": { post: { summary: "Register User", responses: { "201": { description: "Created" } } } },
    "/auth/login": { post: { summary: "Login", responses: { "200": { description: "OK" } } } },
    "/scans/submit": { post: { summary: "Submit QR + GPS Scan", responses: { "201": { description: "Recorded" } } } },
  },
};

export function createApp() {
  const app = express();

  app.set("trust proxy", 1);
  app.use(helmet());
  app.use(
    cors({
      origin: env.corsOrigins,
      credentials: true,
    })
  );
  app.use(express.json({ limit: "5mb" }));
  app.use(cookieParser());

  app.use("/apidocs", swaggerUi.serve, swaggerUi.setup(openApiSpec));

  app.get("/api/v1/health", (_req, res) => {
    res.json({ status: "ok", service: "smart-qr-attendance-api-node" });
  });

  app.use("/api/v1/auth", authRoutes);
  app.use("/api/v1/users", userRoutes);
  app.use("/api/v1/qr", qrRoutes);
  app.use("/api/v1/scans", scanRoutes);
  app.use("/api/v1/admin/locations", locationRoutes);
  app.use("/api/v1/admin", adminRoutes);
  app.use("/api/v1/admin", reportRoutes);
  app.use("/api/v1/admin/whatsapp", whatsappRoutes);
  app.use("/api/v1/admin/match-banners", matchBannerRoutes);
  app.use("/api/v1/admin/birthday-posters", birthdayRoutes);

  app.use(errorHandler);
  return app;
}

