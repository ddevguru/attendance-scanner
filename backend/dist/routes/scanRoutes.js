"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
const zod_1 = require("zod");
const db_1 = require("../config/db");
const authMiddleware_1 = require("../middleware/authMiddleware");
const geofenceService_1 = require("../services/geofenceService");
const qrService_1 = require("../services/qrService");
const scanValidationService_1 = require("../services/scanValidationService");
const scheduleService_1 = require("../services/scheduleService");
const router = (0, express_1.Router)();
const scanLimiter = (0, express_rate_limit_1.default)({ windowMs: 60_000, max: 25 });
const submitSchema = zod_1.z.object({
    qr_payload: zod_1.z.string().min(4).max(512),
    latitude: zod_1.z.number(),
    longitude: zod_1.z.number(),
    gps_accuracy: zod_1.z.number().min(0).max(100000),
    location_permission_granted: zod_1.z.boolean().default(true),
    platform: zod_1.z.enum(["WEB", "ANDROID", "IOS"]).default("WEB"),
    device_id: zod_1.z.string().nullable().optional(),
    device_integrity: zod_1.z.record(zod_1.z.unknown()).nullable().optional(),
});
router.post("/prepare", authMiddleware_1.authRequired, scanLimiter, async (req, res, next) => {
    try {
        const data = zod_1.z
            .object({
            qr_payload: zod_1.z.string().min(4).max(512),
            latitude: zod_1.z.number().nullable().optional(),
            longitude: zod_1.z.number().nullable().optional(),
            gps_accuracy: zod_1.z.number().nullable().optional(),
        })
            .parse(req.body);
        const qrCheck = await qrService_1.QRService.resolveQrPayload(data.qr_payload);
        if (!qrCheck.valid || !qrCheck.qrCode) {
            return res.status(400).json({
                success: false,
                error_code: qrCheck.errorCode || "QR_INVALID",
                message: qrCheck.errorMessage || "QR code is invalid.",
            });
        }
        const locRes = await db_1.pool.query(`SELECT id, name, latitude, longitude, radius_meters, gps_accuracy_threshold, is_active
       FROM locations WHERE id = $1 LIMIT 1`, [qrCheck.qrCode.location_id]);
        const location = locRes.rows[0];
        if (!location || !location.is_active) {
            return res.status(400).json({
                success: false,
                error_code: "LOCATION_INACTIVE",
                message: "Location is inactive.",
            });
        }
        const sched = await scheduleService_1.ScheduleService.validateLocationSchedule(location.id);
        let geoInfo = null;
        if (data.latitude != null && data.longitude != null) {
            const g = await geofenceService_1.GeofenceService.validateLocationAccess({
                location,
                latitude: data.latitude,
                longitude: data.longitude,
                gpsAccuracy: data.gps_accuracy,
                locationPermissionGranted: true,
            });
            geoInfo = {
                within_geofence: g.valid,
                distance_meters: g.distanceMeters !== null ? Number(g.distanceMeters.toFixed(2)) : null,
                error_code: g.errorCode,
                message: g.errorMessage,
            };
        }
        res.json({
            success: true,
            location: {
                id: location.id,
                name: location.name,
                radius_meters: location.radius_meters,
                gps_accuracy_threshold: location.gps_accuracy_threshold,
            },
            schedule: {
                is_open: sched.ok,
                error_code: sched.errorCode,
                message: sched.errorMessage,
            },
            geofence: geoInfo,
        });
    }
    catch (err) {
        next(err);
    }
});
router.post("/submit", authMiddleware_1.authRequired, scanLimiter, async (req, res, next) => {
    try {
        const data = submitSchema.parse(req.body);
        const result = await scanValidationService_1.ScanValidationService.processScan(req.currentUser, data, req);
        res.status(result.statusCode).json(result.body);
    }
    catch (err) {
        next(err);
    }
});
router.get("/status", authMiddleware_1.authRequired, async (req, res, next) => {
    try {
        const resDb = await db_1.pool.query(`SELECT sr.id AS scan_id, sr.scanned_at, l.name AS location_name,
              ROUND(sr.distance_meters::numeric, 2)::float AS distance_meters, sr.status
       FROM scan_records sr
       JOIN locations l ON l.id = sr.location_id
       WHERE sr.user_id = $1 AND sr.status = 'SUCCESS'
       ORDER BY sr.scanned_at DESC LIMIT 1`, [req.currentUser.id]);
        res.json({
            success: true,
            last_scan: resDb.rows[0] || null,
            server_time_utc: new Date().toISOString(),
        });
    }
    catch (err) {
        next(err);
    }
});
exports.default = router;
