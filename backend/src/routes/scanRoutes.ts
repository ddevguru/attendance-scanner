import { Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { pool } from "../config/db";
import { authRequired } from "../middleware/authMiddleware";
import { GeofenceService, LocationRow } from "../services/geofenceService";
import { QRService } from "../services/qrService";
import { ScanValidationService } from "../services/scanValidationService";
import { ScheduleService } from "../services/scheduleService";

const router = Router();
const scanLimiter = rateLimit({ windowMs: 60_000, max: 25 });

const submitSchema = z.object({
  qr_payload: z.string().min(4).max(512),
  latitude: z.number(),
  longitude: z.number(),
  gps_accuracy: z.number().min(0).max(100000),
  location_permission_granted: z.boolean().default(true),
  platform: z.enum(["WEB", "ANDROID", "IOS"]).default("WEB"),
  device_id: z.string().nullable().optional(),
  device_integrity: z.record(z.unknown()).nullable().optional(),
});

router.post("/prepare", authRequired, scanLimiter, async (req, res, next) => {
  try {
    const data = z
      .object({
        qr_payload: z.string().min(4).max(512),
        latitude: z.number().nullable().optional(),
        longitude: z.number().nullable().optional(),
        gps_accuracy: z.number().nullable().optional(),
      })
      .parse(req.body);

    const qrCheck = await QRService.resolveQrPayload(data.qr_payload);
    if (!qrCheck.valid || !qrCheck.qrCode) {
      return res.status(400).json({
        success: false,
        error_code: qrCheck.errorCode || "QR_INVALID",
        message: qrCheck.errorMessage || "QR code is invalid.",
      });
    }

    const locRes = await pool.query(
      `SELECT id, name, latitude, longitude, radius_meters, gps_accuracy_threshold, is_active
       FROM locations WHERE id = $1 LIMIT 1`,
      [qrCheck.qrCode.location_id]
    );
    const location = locRes.rows[0] as LocationRow | undefined;
    if (!location || !location.is_active) {
      return res.status(400).json({
        success: false,
        error_code: "LOCATION_INACTIVE",
        message: "Location is inactive.",
      });
    }

    const sched = await ScheduleService.validateLocationSchedule(location.id);
    let geoInfo = null;
    if (data.latitude != null && data.longitude != null) {
      const g = await GeofenceService.validateLocationAccess({
        location,
        latitude: data.latitude,
        longitude: data.longitude,
        gpsAccuracy: data.gps_accuracy,
        locationPermissionGranted: true,
      });
      geoInfo = {
        within_geofence: g.valid,
        distance_meters:
          g.distanceMeters !== null ? Number(g.distanceMeters.toFixed(2)) : null,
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
  } catch (err) {
    next(err);
  }
});

router.post("/submit", authRequired, scanLimiter, async (req, res, next) => {
  try {
    const data = submitSchema.parse(req.body);
    const result = await ScanValidationService.processScan(
      req.currentUser!,
      data,
      req
    );
    res.status(result.statusCode).json(result.body);
  } catch (err) {
    next(err);
  }
});

router.get("/status", authRequired, async (req, res, next) => {
  try {
    const resDb = await pool.query(
      `SELECT sr.id AS scan_id, sr.scanned_at, l.name AS location_name,
              ROUND(sr.distance_meters::numeric, 2)::float AS distance_meters, sr.status
       FROM scan_records sr
       JOIN locations l ON l.id = sr.location_id
       WHERE sr.user_id = $1 AND sr.status = 'SUCCESS'
       ORDER BY sr.scanned_at DESC LIMIT 1`,
      [req.currentUser!.id]
    );
    res.json({
      success: true,
      last_scan: resDb.rows[0] || null,
      server_time_utc: new Date().toISOString(),
    });
  } catch (err) {
    next(err);
  }
});

export default router;

