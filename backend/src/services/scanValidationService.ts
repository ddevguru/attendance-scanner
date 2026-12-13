import crypto from "crypto";
import { Request } from "express";
import { pool, withTransaction } from "../config/db";
import { env } from "../config/env";
import { AuthenticatedUser } from "../middleware/authMiddleware";
import { hashDeviceId } from "../utils/security";
import { GeofenceService, LocationRow } from "./geofenceService";
import { QRService } from "./qrService";
import { ScanPolicyService } from "./scanPolicyService";
import { ScheduleService } from "./scheduleService";
import { WhatsAppWebClient } from "./whatsappWebClient";

export interface ScanPayload {
  qr_payload: string;
  latitude: number;
  longitude: number;
  gps_accuracy: number;
  location_permission_granted?: boolean;
  platform?: string;
  device_id?: string | null;
  device_integrity?: Record<string, unknown> | null;
}

export class ScanValidationService {
  private static async recordRejection(params: {
    userId: string | null;
    qrCodeId: string | null;
    locationId: string | null;
    payload: ScanPayload;
    rejectionCode: string;
    rejectionMessage: string;
    requestId: string;
  }) {
    await pool.query(
      `INSERT INTO scan_attempts
         (user_id, qr_code_id, location_id, attempted_at, latitude, longitude, gps_accuracy,
          rejection_code, rejection_message, platform, request_id, security_signals)
       VALUES ($1, $2, $3, NOW(), $4, $5, $6, $7, $8, $9, $10, $11::jsonb)`,
      [
        params.userId,
        params.qrCodeId,
        params.locationId,
        params.payload.latitude ?? null,
        params.payload.longitude ?? null,
        params.payload.gps_accuracy ?? null,
        params.rejectionCode,
        params.rejectionMessage,
        params.payload.platform || "WEB",
        params.requestId,
        JSON.stringify(params.payload.device_integrity || {}),
      ]
    );

    let statusCode = 400;
    if (
      ["ACCOUNT_INACTIVE", "MOCK_LOCATION_DETECTED", "DEVICE_INTEGRITY_FAILED"].includes(
        params.rejectionCode
      )
    ) {
      statusCode = 403;
    } else if (
      ["DUPLICATE_SCAN", "SCAN_LIMIT_REACHED", "SCAN_COOLDOWN_ACTIVE"].includes(
        params.rejectionCode
      )
    ) {
      statusCode = 409;
    } else if (
      [
        "OUTSIDE_GEOFENCE",
        "GPS_ACCURACY_INSUFFICIENT",
        "SCAN_WINDOW_NOT_OPEN",
        "SCAN_WINDOW_EXPIRED",
        "SCAN_DAY_NOT_ALLOWED",
      ].includes(params.rejectionCode)
    ) {
      statusCode = 422;
    }

    return {
      statusCode,
      body: {
        success: false,
        status: "REJECTED",
        error_code: params.rejectionCode,
        message: params.rejectionMessage,
        request_id: params.requestId,
      },
    };
  }

  static async processScan(
    user: AuthenticatedUser,
    payload: ScanPayload,
    req?: Request
  ) {
    const requestId = crypto.randomUUID();
    const now = new Date();
    const platform = payload.platform || "WEB";

    if (!user || !user.is_active) {
      return this.recordRejection({
        userId: user?.id || null,
        qrCodeId: null,
        locationId: null,
        payload,
        rejectionCode: "ACCOUNT_INACTIVE",
        rejectionMessage: "User account is inactive.",
        requestId,
      });
    }

    // Validate QR
    const qrCheck = await QRService.resolveQrPayload(payload.qr_payload);
    if (!qrCheck.valid || !qrCheck.qrCode) {
      return this.recordRejection({
        userId: user.id,
        qrCodeId: qrCheck.qrCode?.id || null,
        locationId: qrCheck.qrCode?.location_id || null,
        payload,
        rejectionCode: qrCheck.errorCode || "QR_INVALID",
        rejectionMessage: qrCheck.errorMessage || "QR code is invalid or expired.",
        requestId,
      });
    }

    // Validate Location
    const locRes = await pool.query(
      `SELECT id, name, latitude, longitude, radius_meters, gps_accuracy_threshold, is_active
       FROM locations WHERE id = $1 LIMIT 1`,
      [qrCheck.qrCode.location_id]
    );
    const location = locRes.rows[0] as LocationRow | undefined;
    if (!location || !location.is_active) {
      return this.recordRejection({
        userId: user.id,
        qrCodeId: qrCheck.qrCode.id,
        locationId: qrCheck.qrCode.location_id,
        payload,
        rejectionCode: "LOCATION_INACTIVE",
        rejectionMessage: "The location associated with this QR code is inactive.",
        requestId,
      });
    }

    // Validate Schedule (server time)
    const schedCheck = await ScheduleService.validateLocationSchedule(
      location.id,
      now
    );
    if (!schedCheck.ok) {
      return this.recordRejection({
        userId: user.id,
        qrCodeId: qrCheck.qrCode.id,
        locationId: location.id,
        payload,
        rejectionCode: schedCheck.errorCode || "SCAN_WINDOW_NOT_OPEN",
        rejectionMessage: schedCheck.errorMessage || "Scanning is not currently open.",
        requestId,
      });
    }

    // Validate Geofence & GPS accuracy
    const geoCheck = await GeofenceService.validateLocationAccess({
      location,
      latitude: payload.latitude,
      longitude: payload.longitude,
      gpsAccuracy: payload.gps_accuracy,
      locationPermissionGranted: payload.location_permission_granted ?? true,
    });
    if (!geoCheck.valid || geoCheck.distanceMeters === null) {
      return this.recordRejection({
        userId: user.id,
        qrCodeId: qrCheck.qrCode.id,
        locationId: location.id,
        payload,
        rejectionCode: geoCheck.errorCode || "OUTSIDE_GEOFENCE",
        rejectionMessage:
          geoCheck.errorMessage || "You are outside the authorized location.",
        requestId,
      });
    }

    // Android mock-location check
    if (
      platform === "ANDROID" &&
      payload.device_integrity?.is_mock_location === true
    ) {
      return this.recordRejection({
        userId: user.id,
        qrCodeId: qrCheck.qrCode.id,
        locationId: location.id,
        payload,
        rejectionCode: "MOCK_LOCATION_DETECTED",
        rejectionMessage:
          "Mock GPS location detected. Disable mock location apps to scan.",
        requestId,
      });
    }

    const tzName = schedCheck.schedule?.timezone || env.defaultTimezone;
    const fwd = req?.headers["x-forwarded-for"];
    const ipAddr =
      (Array.isArray(fwd) ? fwd[0] : fwd?.split(",")[0]?.trim()) ||
      req?.ip ||
      null;

    try {
      const saved = await withTransaction(async (client) => {
        // Row-level lock on user row prevents concurrent race conditions
        await client.query(`SELECT id FROM users WHERE id = $1 FOR UPDATE`, [
          user.id,
        ]);

        const freq = await ScanPolicyService.evaluateFrequency({
          client,
          userId: user.id,
          locationId: location.id,
          qrSessionId: qrCheck.session?.id || null,
          timeZone: tzName,
          now,
        });

        if (!freq.allowed) {
          return { rejected: freq };
        }

        const insertRes = await client.query(
          `INSERT INTO scan_records
             (user_id, qr_code_id, qr_session_id, location_id, scanned_at, latitude, longitude,
              gps_accuracy, distance_meters, platform, device_id_hash, ip_address, status, frequency_lock_key)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'SUCCESS', $13)
           RETURNING id, scanned_at, distance_meters`,
          [
            user.id,
            qrCheck.qrCode!.id,
            qrCheck.session?.id || null,
            location.id,
            now,
            payload.latitude,
            payload.longitude,
            payload.gps_accuracy,
            geoCheck.distanceMeters,
            platform,
            hashDeviceId(payload.device_id, env.jwtAccessSecret),
            ipAddr,
            freq.frequencyLockKey,
          ]
        );
        return { record: insertRes.rows[0] };
      });

      if ("rejected" in saved && saved.rejected) {
        return this.recordRejection({
          userId: user.id,
          qrCodeId: qrCheck.qrCode.id,
          locationId: location.id,
          payload,
          rejectionCode: saved.rejected.errorCode || "DUPLICATE_SCAN",
          rejectionMessage:
            saved.rejected.errorMessage || "Scan frequency limit reached.",
          requestId,
        });
      }

      // Non-blocking WhatsApp confirmation to the user from Admin's connected WhatsApp
      if (user.phone) {
        const timeStr = new Date(saved.record.scanned_at).toLocaleTimeString("en-IN", {
          timeZone: tzName,
          hour: "2-digit",
          minute: "2-digit",
          hour12: true,
        });
        const confirmText = `Hello ${user.full_name}, your attendance has been marked at ${location.name} (${timeStr}).`;
        WhatsAppWebClient.sendTextMessage(user.phone, confirmText).catch((waErr) => {
          console.warn("User WhatsApp confirmation skipped:", waErr?.message || waErr);
        });
      }

      return {
        statusCode: 201,
        body: {
          success: true,
          status: "SUCCESS",
          message: "Scan completed successfully",
          scan: {
            scan_id: saved.record.id,
            scanned_at: new Date(saved.record.scanned_at).toISOString(),
            location_name: location.name,
            distance_meters: Number(Number(saved.record.distance_meters).toFixed(2)),
          },
        },
      };
    } catch (err: unknown) {
      const pgErr = err as { code?: string };
      if (pgErr.code === "23505") {
        return this.recordRejection({
          userId: user.id,
          qrCodeId: qrCheck.qrCode.id,
          locationId: location.id,
          payload,
          rejectionCode: "DUPLICATE_SCAN",
          rejectionMessage: "You have already completed today's scan.",
          requestId,
        });
      }
      throw err;
    }
  }
}

