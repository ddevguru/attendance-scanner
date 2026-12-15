"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const db_1 = require("../config/db");
const authMiddleware_1 = require("../middleware/authMiddleware");
const whatsappWebClient_1 = require("../services/whatsappWebClient");
const router = (0, express_1.Router)();
const playerSchema = zod_1.z.object({
    id: zod_1.z.string().optional(),
    name: zod_1.z.string().min(1),
    area_city_name: zod_1.z.string().optional(),
    phone: zod_1.z.string().optional(),
    badge: zod_1.z.string().optional(), // e.g. "" | "✈" | "(C)" | "(WK)"
});
const bannerSchema = zod_1.z.object({
    banner_mode: zod_1.z.enum(["TWO_TEAM", "SINGLE_TEAM"]).default("TWO_TEAM"),
    club_name: zod_1.z.string().min(1).max(150),
    match_title: zod_1.z.string().min(1).max(150),
    team_a_name: zod_1.z.string().min(1).max(100),
    team_b_name: zod_1.z.string().max(100).default(""),
    match_date: zod_1.z.string().min(1).max(80),
    play_time: zod_1.z.string().min(1).max(80),
    report_by: zod_1.z.string().min(1).max(80),
    venue: zod_1.z.string().min(1).max(150),
    format: zod_1.z.string().min(1).max(100),
    dress_code: zod_1.z.string().min(1).max(120),
    footer_left: zod_1.z.string().max(150).default("www.cricclubs.com"),
    footer_right: zod_1.z.string().max(150).default("@devpurcricketclub"),
    team_a_players: zod_1.z.array(playerSchema).default([]),
    team_b_players: zod_1.z.array(playerSchema).default([]),
    style_config: zod_1.z.record(zod_1.z.unknown()).default({}),
});
router.get("/", (0, authMiddleware_1.rolesRequired)("SUPER_ADMIN", "ADMIN"), async (_req, res, next) => {
    try {
        const resDb = await db_1.pool.query(`SELECT * FROM match_banners ORDER BY created_at DESC LIMIT 50`);
        res.json({ success: true, items: resDb.rows });
    }
    catch (err) {
        next(err);
    }
});
router.post("/", (0, authMiddleware_1.rolesRequired)("SUPER_ADMIN", "ADMIN"), async (req, res, next) => {
    try {
        const data = bannerSchema.parse(req.body);
        const resDb = await db_1.pool.query(`INSERT INTO match_banners
         (banner_mode, club_name, match_title, team_a_name, team_b_name, match_date, play_time, report_by,
          venue, format, dress_code, footer_left, footer_right, team_a_players, team_b_players, style_config, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14::jsonb,$15::jsonb,$16::jsonb,$17)
       RETURNING *`, [
            data.banner_mode,
            data.club_name,
            data.match_title,
            data.team_a_name,
            data.team_b_name || "",
            data.match_date,
            data.play_time,
            data.report_by,
            data.venue,
            data.format,
            data.dress_code,
            data.footer_left,
            data.footer_right,
            JSON.stringify(data.team_a_players),
            JSON.stringify(data.team_b_players),
            JSON.stringify(data.style_config || {}),
            req.currentUser.id,
        ]);
        res.status(201).json({ success: true, banner: resDb.rows[0] });
    }
    catch (err) {
        next(err);
    }
});
router.delete("/:id", (0, authMiddleware_1.rolesRequired)("SUPER_ADMIN", "ADMIN"), async (req, res, next) => {
    try {
        await db_1.pool.query(`DELETE FROM match_banners WHERE id = $1`, [req.params.id]);
        res.json({ success: true, message: "Banner deleted." });
    }
    catch (err) {
        next(err);
    }
});
const sendMatchWhatsAppSchema = zod_1.z.object({
    banner_image_base64: zod_1.z.string().min(10),
    caption: zod_1.z.string().default("Match Squad Banner"),
    target_phones: zod_1.z.array(zod_1.z.string()).default([]),
    send_to_groups: zod_1.z.boolean().default(true),
});
router.post("/send-whatsapp", (0, authMiddleware_1.rolesRequired)("SUPER_ADMIN", "ADMIN"), async (req, res, next) => {
    try {
        const data = sendMatchWhatsAppSchema.parse(req.body);
        const base64Data = data.banner_image_base64.includes(",")
            ? data.banner_image_base64.split(",")[1]
            : data.banner_image_base64;
        const imgBuf = Buffer.from(base64Data, "base64");
        const targets = new Set(data.target_phones.map((p) => p.trim()).filter(Boolean));
        if (data.send_to_groups) {
            const grpRes = await db_1.pool.query(`SELECT target_id FROM whatsapp_recipients WHERE is_active = true AND channel = 'match_posters'`);
            for (const g of grpRes.rows) {
                targets.add(g.target_id);
            }
        }
        if (targets.size === 0) {
            return res.status(400).json({
                success: false,
                message: "No players with phone numbers or active WhatsApp groups found to send to.",
            });
        }
        let sent = 0;
        let failed = 0;
        for (const target of targets) {
            try {
                await whatsappWebClient_1.WhatsAppChannels.match_posters.sendImageMessage(target, imgBuf, data.caption);
                sent++;
            }
            catch (err) {
                failed++;
                console.warn(`Match banner WhatsApp send failed for ${target}:`, err);
            }
        }
        res.json({
            success: true,
            sent,
            failed,
            message: `Match banner processed via Match Posters WhatsApp: ${sent} sent, ${failed} failed.`,
        });
    }
    catch (err) {
        next(err);
    }
});
exports.default = router;
