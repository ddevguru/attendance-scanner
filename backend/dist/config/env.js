"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.env = void 0;
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
exports.env = {
    nodeEnv: process.env.NODE_ENV || "development",
    port: parseInt(process.env.PORT || "5000", 10),
    jwtAccessSecret: process.env.JWT_ACCESS_SECRET || "dev-access-secret-change-in-production",
    jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || "dev-refresh-secret-change-in-production",
    databaseUrl: process.env.DATABASE_URL ||
        "postgresql://attendance_user:attendance_pass@localhost:5432/attendance_db",
    redisUrl: process.env.REDIS_URL || "redis://localhost:6379/0",
    jwtAccessExpiresSeconds: parseInt(process.env.JWT_ACCESS_EXPIRES_SECONDS || "900", 10),
    jwtRefreshExpiresSeconds: parseInt(process.env.JWT_REFRESH_EXPIRES_SECONDS || "604800", 10),
    maxFailedLoginAttempts: parseInt(process.env.MAX_FAILED_LOGIN_ATTEMPTS || "5", 10),
    accountLockoutSeconds: parseInt(process.env.ACCOUNT_LOCKOUT_SECONDS || "900", 10),
    cookieSecure: (process.env.COOKIE_SECURE || "false").toLowerCase() === "true",
    cookieSameSite: (process.env.COOKIE_SAMESITE || "lax"),
    corsOrigins: (process.env.CORS_ORIGINS || "http://localhost:3000,http://localhost:3001")
        .split(",")
        .map((o) => o.trim())
        .filter(Boolean),
    defaultTimezone: process.env.DEFAULT_TIMEZONE || "Asia/Kolkata",
    defaultScanStartTime: process.env.DEFAULT_SCAN_START_TIME || "06:30:00",
    defaultScanEndTime: process.env.DEFAULT_SCAN_END_TIME || "07:30:00",
    defaultGeofenceRadiusMeters: parseFloat(process.env.DEFAULT_GEOFENCE_RADIUS_METERS || "50"),
    defaultGpsAccuracyThresholdMeters: parseFloat(process.env.DEFAULT_GPS_ACCURACY_THRESHOLD_METERS || "50"),
    dynamicQrRotationSeconds: parseInt(process.env.DYNAMIC_QR_ROTATION_SECONDS || "20", 10),
    cloudinaryCloudName: process.env.CLOUDINARY_CLOUD_NAME || "",
    cloudinaryApiKey: process.env.CLOUDINARY_API_KEY || "",
    cloudinaryApiSecret: process.env.CLOUDINARY_API_SECRET || "",
};
