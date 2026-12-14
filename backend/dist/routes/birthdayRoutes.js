"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const db_1 = require("../config/db");
const authMiddleware_1 = require("../middleware/authMiddleware");
const birthdayService_1 = require("../services/birthdayService");
const phone_1 = require("../utils/phone");
const router = (0, express_1.Router)();
// Candidates from Excel whitelist + their registered profile photo
router.get("/candidates", (0, authMiddleware_1.rolesRequired)("SUPER_ADMIN", "ADMIN"), async (_req, res, next) => {
    try {
        const approvedRes = await db_1.pool.query(`SELECT id, full_name, area_city_name, phone, phone_normalized
       FROM approved_registrations
       ORDER BY full_name ASC`);
        const usersRes = await db_1.pool.query(`SELECT u.phone, p.profile_photo
       FROM users u
       LEFT JOIN user_profiles p ON p.user_id = u.id`);
        const photoMap = new Map();
        for (const u of usersRes.rows) {
            const norm = (0, phone_1.normalizePhone)(u.phone);
            if (norm && u.profile_photo) {
                photoMap.set(norm, u.profile_photo);
            }
        }
        const items = approvedRes.rows.map((a) => ({
            id: a.id,
            full_name: a.full_name,
            area_city_name: a.area_city_name,
            phone: a.phone,
            profile_photo: photoMap.get(a.phone_normalized) || null,
        }));
        res.json({ success: true, items });
    }
    catch (err) {
        next(err);
    }
});
router.get("/", (0, authMiddleware_1.rolesRequired)("SUPER_ADMIN", "ADMIN"), async (_req, res, next) => {
    try {
        const resDb = await db_1.pool.query(`SELECT id, approved_user_id, recipient_name, recipient_phone, area_city_name,
              birth_date::text, template_id, club_name, wish_title, wish_message,
              photo_url, style_config, auto_send, send_to_groups, last_sent_year, created_at
       FROM birthday_posters
       ORDER BY created_at DESC LIMIT 100`);
        res.json({ success: true, items: resDb.rows });
    }
    catch (err) {
        next(err);
    }
});
router.post("/", (0, authMiddleware_1.rolesRequired)("SUPER_ADMIN", "ADMIN"), async (req, res, next) => {
    try {
        const data = zod_1.z
            .object({
            approved_user_id: zod_1.z.string().uuid(),
            recipient_name: zod_1.z.string().min(1).max(150),
            recipient_phone: zod_1.z.string().min(7).max(30),
            area_city_name: zod_1.z.string().max(150).nullable().optional(),
            birth_date: zod_1.z.string().min(8),
            template_id: zod_1.z.string().default("golden_celebration"),
            club_name: zod_1.z.string().min(1).max(150),
            wish_title: zod_1.z.string().min(1).max(150),
            wish_message: zod_1.z.string().min(1),
            photo_url: zod_1.z.string().nullable().optional(),
            poster_image_base64: zod_1.z.string().nullable().optional(),
            style_config: zod_1.z.record(zod_1.z.unknown()).default({}),
            auto_send: zod_1.z.boolean().default(true),
            send_to_groups: zod_1.z.boolean().default(true),
        })
            .parse(req.body);
        const resDb = await db_1.pool.query(`INSERT INTO birthday_posters
         (approved_user_id, recipient_name, recipient_phone, area_city_name, birth_date,
          template_id, club_name, wish_title, wish_message, photo_url, poster_image_base64,
          style_config, auto_send, send_to_groups, created_by)
       VALUES ($1,$2,$3,$4,$5::date,$6,$7,$8,$9,$10,$11,$12::jsonb,$13,$14,$15)
       RETURNING id, recipient_name, recipient_phone, birth_date::text, template_id, auto_send, created_at`, [
            data.approved_user_id,
            data.recipient_name,
            data.recipient_phone,
            data.area_city_name || null,
            data.birth_date,
            data.template_id,
            data.club_name,
            data.wish_title,
            data.wish_message,
            data.photo_url || null,
            data.poster_image_base64 || null,
            JSON.stringify(data.style_config),
            data.auto_send,
            data.send_to_groups,
            req.currentUser.id,
        ]);
        res.status(201).json({ success: true, poster: resDb.rows[0] });
    }
    catch (err) {
        next(err);
    }
});
router.post("/:id/send-now", (0, authMiddleware_1.rolesRequired)("SUPER_ADMIN", "ADMIN"), async (req, res, next) => {
    try {
        const result = await birthdayService_1.BirthdayService.sendPosterById(String(req.params.id));
        res.json({
            success: true,
            message: `Birthday poster sent: ${result.sent} delivered, ${result.failed} failed.`,
            ...result,
        });
    }
    catch (err) {
        next(err);
    }
});
router.delete("/:id", (0, authMiddleware_1.rolesRequired)("SUPER_ADMIN", "ADMIN"), async (req, res, next) => {
    try {
        await db_1.pool.query(`DELETE FROM birthday_posters WHERE id = $1`, [req.params.id]);
        res.json({ success: true, message: "Birthday poster deleted." });
    }
    catch (err) {
        next(err);
    }
});
exports.default = router;
