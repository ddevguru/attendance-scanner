"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const db_1 = require("../config/db");
const authMiddleware_1 = require("../middleware/authMiddleware");
const whatsappService_1 = require("../services/whatsappService");
const whatsappWebClient_1 = require("../services/whatsappWebClient");
const router = (0, express_1.Router)();
router.get("/settings", (0, authMiddleware_1.rolesRequired)("SUPER_ADMIN", "ADMIN"), async (_req, res, next) => {
    try {
        const settings = await whatsappService_1.WhatsAppService.getOrCreateSettings();
        const { api_token: token, ...safe } = settings;
        res.json({
            success: true,
            settings: { ...safe, has_token: Boolean(token) },
        });
    }
    catch (err) {
        next(err);
    }
});
router.put("/settings", (0, authMiddleware_1.rolesRequired)("SUPER_ADMIN", "ADMIN"), async (req, res, next) => {
    try {
        const data = zod_1.z
            .object({
            is_enabled: zod_1.z.boolean(),
            provider: zod_1.z.enum(["BUILTIN_WA", "GATEWAY_WEBHOOK", "META_CLOUD"]),
            api_url: zod_1.z.string().max(512).nullable().optional(),
            phone_number_id: zod_1.z.string().max(128).nullable().optional(),
            api_token: zod_1.z.string().nullable().optional(),
            send_time: zod_1.z.string().min(5),
            timezone: zod_1.z.string().default("Asia/Kolkata"),
        })
            .parse(req.body);
        const current = await whatsappService_1.WhatsAppService.getOrCreateSettings();
        const updated = await db_1.pool.query(`UPDATE whatsapp_settings
       SET is_enabled = $1, provider = $2, api_url = $3, phone_number_id = $4,
           api_token = COALESCE($5, api_token), send_time = $6, timezone = $7, updated_at = NOW()
       WHERE id = $8
       RETURNING id, is_enabled, provider, api_url, phone_number_id, send_time::text, timezone, last_sent_date::text`, [
            data.is_enabled,
            data.provider,
            data.api_url || null,
            data.phone_number_id || null,
            data.api_token && data.api_token.trim() ? data.api_token.trim() : null,
            data.send_time,
            data.timezone,
            current.id,
        ]);
        res.json({ success: true, settings: updated.rows[0] });
    }
    catch (err) {
        next(err);
    }
});
router.get("/recipients", (0, authMiddleware_1.rolesRequired)("SUPER_ADMIN", "ADMIN"), async (_req, res, next) => {
    try {
        const resDb = await db_1.pool.query(`SELECT id, label, recipient_type, target_id, is_active, created_at
       FROM whatsapp_recipients ORDER BY created_at DESC`);
        res.json({ success: true, items: resDb.rows });
    }
    catch (err) {
        next(err);
    }
});
router.post("/recipients", (0, authMiddleware_1.rolesRequired)("SUPER_ADMIN", "ADMIN"), async (req, res, next) => {
    try {
        const data = zod_1.z
            .object({
            label: zod_1.z.string().min(2).max(150),
            recipient_type: zod_1.z.enum(["USER", "GROUP"]),
            target_id: zod_1.z.string().min(5).max(150),
        })
            .parse(req.body);
        const resDb = await db_1.pool.query(`INSERT INTO whatsapp_recipients (label, recipient_type, target_id, is_active)
       VALUES ($1, $2, $3, true) RETURNING *`, [data.label.trim(), data.recipient_type, data.target_id.trim()]);
        res.status(201).json({ success: true, item: resDb.rows[0] });
    }
    catch (err) {
        next(err);
    }
});
router.delete("/recipients/:id", (0, authMiddleware_1.rolesRequired)("SUPER_ADMIN", "ADMIN"), async (req, res, next) => {
    try {
        await db_1.pool.query(`DELETE FROM whatsapp_recipients WHERE id = $1`, [req.params.id]);
        res.json({ success: true, message: "Recipient deleted." });
    }
    catch (err) {
        next(err);
    }
});
router.post("/send-now", (0, authMiddleware_1.rolesRequired)("SUPER_ADMIN", "ADMIN"), async (req, res, next) => {
    try {
        const dateStr = req.body?.date ? String(req.body.date) : undefined;
        const result = await whatsappService_1.WhatsAppService.sendCombinedReport(dateStr);
        res.json({ success: true, ...result });
    }
    catch (err) {
        next(err);
    }
});
// Free external cron trigger (e.g. cron-job.org at 09:00 AM IST)
router.get("/cron-trigger", async (req, res, next) => {
    try {
        const secret = String(req.query.secret || "");
        const expected = process.env.CRON_SECRET || process.env.CSRF_SECRET || "";
        if (!expected || secret !== expected) {
            return res.status(401).json({ success: false, message: "Invalid cron secret." });
        }
        const settings = await whatsappService_1.WhatsAppService.getOrCreateSettings();
        if (!settings.is_enabled) {
            return res.json({ success: true, skipped: true, message: "WhatsApp auto-reports disabled." });
        }
        const result = await whatsappService_1.WhatsAppService.sendCombinedReport();
        res.json({ success: true, ...result });
    }
    catch (err) {
        next(err);
    }
});
router.get("/session", (0, authMiddleware_1.rolesRequired)("SUPER_ADMIN", "ADMIN"), (_req, res) => {
    res.json({ success: true, ...whatsappWebClient_1.WhatsAppWebClient.getStatus() });
});
router.post("/session/connect", (0, authMiddleware_1.rolesRequired)("SUPER_ADMIN", "ADMIN"), async (_req, res, next) => {
    try {
        const state = await whatsappWebClient_1.WhatsAppWebClient.connect();
        res.json({ success: true, ...state });
    }
    catch (err) {
        next(err);
    }
});
router.post("/session/disconnect", (0, authMiddleware_1.rolesRequired)("SUPER_ADMIN", "ADMIN"), async (_req, res, next) => {
    try {
        const state = await whatsappWebClient_1.WhatsAppWebClient.disconnect();
        res.json({ success: true, ...state });
    }
    catch (err) {
        next(err);
    }
});
router.get("/groups", (0, authMiddleware_1.rolesRequired)("SUPER_ADMIN", "ADMIN"), async (_req, res, next) => {
    try {
        const groups = await whatsappWebClient_1.WhatsAppWebClient.listGroups();
        res.json({ success: true, items: groups });
    }
    catch (err) {
        next(err);
    }
});
router.get("/logs", (0, authMiddleware_1.rolesRequired)("SUPER_ADMIN", "ADMIN"), async (_req, res, next) => {
    try {
        const resDb = await db_1.pool.query(`SELECT id, report_date::text, target_id, recipient_type, status, provider_response, sent_at
       FROM whatsapp_delivery_logs ORDER BY sent_at DESC LIMIT 50`);
        res.json({ success: true, items: resDb.rows });
    }
    catch (err) {
        next(err);
    }
});
exports.default = router;
