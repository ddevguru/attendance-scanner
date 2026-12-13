"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const db_1 = require("../config/db");
const env_1 = require("../config/env");
const authMiddleware_1 = require("../middleware/authMiddleware");
const auditService_1 = require("../services/auditService");
const cloudinaryService_1 = require("../services/cloudinaryService");
const scheduleService_1 = require("../services/scheduleService");
const datetime_1 = require("../utils/datetime");
const router = (0, express_1.Router)();
router.get("/profile", authMiddleware_1.authRequired, async (req, res, next) => {
    try {
        const user = req.currentUser;
        const profRes = await db_1.pool.query(`SELECT profile_photo, additional_profile_fields FROM user_profiles WHERE user_id = $1 LIMIT 1`, [user.id]);
        const prof = profRes.rows[0] || {};
        res.json({
            success: true,
            profile: {
                ...user,
                profile_photo: prof.profile_photo || null,
                additional_profile_fields: prof.additional_profile_fields || {},
            },
        });
    }
    catch (err) {
        next(err);
    }
});
router.put("/profile", authMiddleware_1.authRequired, async (req, res, next) => {
    try {
        const user = req.currentUser;
        const data = zod_1.z
            .object({
            full_name: zod_1.z.string().min(2).max(150).optional(),
            phone: zod_1.z.string().min(7).max(20).optional(),
            profile_photo: zod_1.z.string().max(3_500_000).nullable().optional(),
            additional_profile_fields: zod_1.z.record(zod_1.z.unknown()).nullable().optional(),
        })
            .parse(req.body);
        if (data.full_name || data.phone) {
            await db_1.pool.query(`UPDATE users SET full_name = COALESCE($1, full_name), phone = COALESCE($2, phone), updated_at = NOW() WHERE id = $3`, [data.full_name?.trim() || null, data.phone?.trim() || null, user.id]);
        }
        if (data.profile_photo !== undefined ||
            data.additional_profile_fields !== undefined) {
            const storedPhoto = data.profile_photo !== undefined
                ? await cloudinaryService_1.CloudinaryService.uploadProfilePhoto(data.profile_photo)
                : undefined;
            await db_1.pool.query(`INSERT INTO user_profiles (user_id, profile_photo, additional_profile_fields)
         VALUES ($1, $2, $3::jsonb)
         ON CONFLICT (user_id) DO UPDATE
         SET profile_photo = COALESCE($2, user_profiles.profile_photo),
             additional_profile_fields = COALESCE($3::jsonb, user_profiles.additional_profile_fields),
             updated_at = NOW()`, [
                user.id,
                storedPhoto ?? null,
                data.additional_profile_fields
                    ? JSON.stringify(data.additional_profile_fields)
                    : null,
            ]);
        }
        await (0, auditService_1.logAuditEvent)({
            action: "PROFILE_UPDATED",
            entityType: "user",
            entityId: user.id,
            actorId: user.id,
            req,
        });
        const updated = await db_1.pool.query(`SELECT id, full_name, email, phone, role, is_active, email_verified, created_at, updated_at FROM users WHERE id = $1`, [user.id]);
        res.json({ success: true, message: "Profile updated.", user: updated.rows[0] });
    }
    catch (err) {
        next(err);
    }
});
router.get("/dashboard", authMiddleware_1.authRequired, async (req, res, next) => {
    try {
        const user = req.currentUser;
        const now = new Date();
        const localToday = (0, datetime_1.getLocalDateTimeParts)(now, env_1.env.defaultTimezone).dateStr;
        const [todayRes, totalRes, lastRes, recentRes, locsRes, profRes] = await Promise.all([
            db_1.pool.query(`SELECT COUNT(*)::int AS c FROM scan_records
         WHERE user_id = $1 AND status = 'SUCCESS'
           AND (scanned_at AT TIME ZONE $2)::date = $3::date`, [user.id, env_1.env.defaultTimezone, localToday]),
            db_1.pool.query(`SELECT COUNT(*)::int AS c FROM scan_records WHERE user_id = $1 AND status = 'SUCCESS'`, [user.id]),
            db_1.pool.query(`SELECT sr.id AS scan_id, sr.scanned_at, l.name AS location_name,
                ROUND(sr.distance_meters::numeric, 2)::float AS distance_meters,
                sr.platform, sr.status
         FROM scan_records sr
         JOIN locations l ON l.id = sr.location_id
         WHERE sr.user_id = $1 AND sr.status = 'SUCCESS'
         ORDER BY sr.scanned_at DESC LIMIT 1`, [user.id]),
            db_1.pool.query(`SELECT sr.id AS scan_id, sr.scanned_at, l.name AS location_name,
                ROUND(sr.distance_meters::numeric, 2)::float AS distance_meters,
                sr.platform, sr.status
         FROM scan_records sr
         JOIN locations l ON l.id = sr.location_id
         WHERE sr.user_id = $1
         ORDER BY sr.scanned_at DESC LIMIT 5`, [user.id]),
            db_1.pool.query(`SELECT id FROM locations WHERE is_active = true`),
            db_1.pool.query(`SELECT profile_photo, additional_profile_fields->>'area_city_name' AS area_city_name
         FROM user_profiles WHERE user_id = $1 LIMIT 1`, [user.id]),
        ]);
        const scansToday = todayRes.rows[0].c;
        let scanningOpen = false;
        let availabilityCode = "SCAN_WINDOW_NOT_OPEN";
        let availabilityMessage = "Scanning is not open yet.";
        if (scansToday > 0) {
            availabilityCode = "TODAY_COMPLETED";
            availabilityMessage = "You have already completed today's scan.";
        }
        else if (locsRes.rows.length > 0) {
            for (const loc of locsRes.rows) {
                const sched = await scheduleService_1.ScheduleService.validateLocationSchedule(loc.id, now);
                if (sched.ok) {
                    scanningOpen = true;
                    availabilityCode = "SCANNING_ACTIVE";
                    availabilityMessage = "Scanning is currently active.";
                    break;
                }
                availabilityCode = sched.errorCode || "SCAN_WINDOW_NOT_OPEN";
                availabilityMessage = sched.errorMessage || "Scanning is not open yet.";
            }
        }
        const prof = profRes.rows[0] || {};
        res.json({
            success: true,
            user: {
                ...user,
                profile_photo: prof.profile_photo || null,
                area_city_name: prof.area_city_name || null,
            },
            today_status: {
                completed: scansToday > 0,
                scans_today: scansToday,
                scanning_open: scanningOpen,
                availability_code: availabilityCode,
                availability_message: availabilityMessage,
            },
            stats: {
                total_successful_scans: totalRes.rows[0].c,
                last_successful_scan: lastRes.rows[0] || null,
            },
            recent_scans: recentRes.rows,
            server_time_utc: now.toISOString(),
        });
    }
    catch (err) {
        next(err);
    }
});
router.get("/scan-history", authMiddleware_1.authRequired, async (req, res, next) => {
    try {
        const user = req.currentUser;
        const page = Math.max(1, parseInt(String(req.query.page || "1"), 10));
        const perPage = Math.min(100, Math.max(1, parseInt(String(req.query.per_page || "20"), 10)));
        const offset = (page - 1) * perPage;
        const [itemsRes, countRes] = await Promise.all([
            db_1.pool.query(`SELECT sr.id AS scan_id, sr.scanned_at, l.name AS location_name,
                ROUND(sr.distance_meters::numeric, 2)::float AS distance_meters,
                sr.gps_accuracy, sr.platform, sr.status
         FROM scan_records sr
         JOIN locations l ON l.id = sr.location_id
         WHERE sr.user_id = $1
         ORDER BY sr.scanned_at DESC
         LIMIT $2 OFFSET $3`, [user.id, perPage, offset]),
            db_1.pool.query(`SELECT COUNT(*)::int AS c FROM scan_records WHERE user_id = $1`, [user.id]),
        ]);
        const total = countRes.rows[0].c;
        res.json({
            success: true,
            items: itemsRes.rows,
            pagination: {
                page,
                per_page: perPage,
                total,
                pages: Math.max(1, Math.ceil(total / perPage)),
            },
        });
    }
    catch (err) {
        next(err);
    }
});
router.get("/scan-history/:scanId", authMiddleware_1.authRequired, async (req, res, next) => {
    try {
        const resDb = await db_1.pool.query(`SELECT sr.id AS scan_id, sr.scanned_at, l.name AS location_name,
              sr.latitude, sr.longitude, sr.gps_accuracy, sr.distance_meters, sr.platform, sr.status
       FROM scan_records sr
       JOIN locations l ON l.id = sr.location_id
       WHERE sr.id = $1 AND sr.user_id = $2 LIMIT 1`, [req.params.scanId, req.currentUser.id]);
        if (resDb.rows.length === 0) {
            return res.status(404).json({
                success: false,
                error_code: "NOT_FOUND",
                message: "Scan record not found.",
            });
        }
        res.json({ success: true, scan: resDb.rows[0] });
    }
    catch (err) {
        next(err);
    }
});
exports.default = router;
