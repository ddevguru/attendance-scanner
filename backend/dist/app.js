"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createApp = createApp;
const cookie_parser_1 = __importDefault(require("cookie-parser"));
const cors_1 = __importDefault(require("cors"));
const express_1 = __importDefault(require("express"));
const helmet_1 = __importDefault(require("helmet"));
const swagger_ui_express_1 = __importDefault(require("swagger-ui-express"));
const env_1 = require("./config/env");
const errorHandler_1 = require("./middleware/errorHandler");
const adminRoutes_1 = __importDefault(require("./routes/adminRoutes"));
const authRoutes_1 = __importDefault(require("./routes/authRoutes"));
const birthdayRoutes_1 = __importDefault(require("./routes/birthdayRoutes"));
const locationRoutes_1 = __importDefault(require("./routes/locationRoutes"));
const matchBannerRoutes_1 = __importDefault(require("./routes/matchBannerRoutes"));
const qrRoutes_1 = __importDefault(require("./routes/qrRoutes"));
const reportRoutes_1 = __importDefault(require("./routes/reportRoutes"));
const scanRoutes_1 = __importDefault(require("./routes/scanRoutes"));
const userRoutes_1 = __importDefault(require("./routes/userRoutes"));
const whatsappRoutes_1 = __importDefault(require("./routes/whatsappRoutes"));
const openApiSpec = {
    openapi: "3.0.3",
    info: {
        title: "Smart QR Attendance & Geo-Fencing API (Node.js / Express)",
        version: "1.0.0",
        description: "Production REST API with PostgreSQL + PostGIS geofencing, Redis rate-limiting/QR caching, and JWT auth.",
    },
    servers: [{ url: "/api/v1" }],
    paths: {
        "/health": { get: { summary: "Health Check", responses: { "200": { description: "OK" } } } },
        "/auth/register": { post: { summary: "Register User", responses: { "201": { description: "Created" } } } },
        "/auth/login": { post: { summary: "Login", responses: { "200": { description: "OK" } } } },
        "/scans/submit": { post: { summary: "Submit QR + GPS Scan", responses: { "201": { description: "Recorded" } } } },
    },
};
function createApp() {
    const app = (0, express_1.default)();
    app.set("trust proxy", 1);
    app.use((0, helmet_1.default)());
    app.use((0, cors_1.default)({
        origin: env_1.env.corsOrigins,
        credentials: true,
    }));
    app.use(express_1.default.json({ limit: "5mb" }));
    app.use((0, cookie_parser_1.default)());
    app.use("/apidocs", swagger_ui_express_1.default.serve, swagger_ui_express_1.default.setup(openApiSpec));
    app.get("/api/v1/health", (_req, res) => {
        res.json({ status: "ok", service: "smart-qr-attendance-api-node" });
    });
    app.use("/api/v1/auth", authRoutes_1.default);
    app.use("/api/v1/users", userRoutes_1.default);
    app.use("/api/v1/qr", qrRoutes_1.default);
    app.use("/api/v1/scans", scanRoutes_1.default);
    app.use("/api/v1/admin/locations", locationRoutes_1.default);
    app.use("/api/v1/admin", adminRoutes_1.default);
    app.use("/api/v1/admin", reportRoutes_1.default);
    app.use("/api/v1/admin/whatsapp", whatsappRoutes_1.default);
    app.use("/api/v1/admin/match-banners", matchBannerRoutes_1.default);
    app.use("/api/v1/admin/birthday-posters", birthdayRoutes_1.default);
    app.use(errorHandler_1.errorHandler);
    return app;
}
