"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const exceljs_1 = __importDefault(require("exceljs"));
const express_1 = require("express");
const multer_1 = __importDefault(require("multer"));
const zod_1 = require("zod");
const db_1 = require("../config/db");
const authMiddleware_1 = require("../middleware/authMiddleware");
const birthdayService_1 = require("../services/birthdayService");
const whatsappService_1 = require("../services/whatsappService");
const whatsappWebClient_1 = require("../services/whatsappWebClient");
const router = (0, express_1.Router)();
const upload = (0, multer_1.default)({
    storage: multer_1.default.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 },
});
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
router.get("/recipients", (0, authMiddleware_1.rolesRequired)("SUPER_ADMIN", "ADMIN"), async (req, res, next) => {
    try {
        const channel = req.query.channel ? String(req.query.channel) : null;
        const resDb = channel
            ? await db_1.pool.query(`SELECT id, label, recipient_type, target_id, channel, is_active, created_at
           FROM whatsapp_recipients WHERE channel = $1 ORDER BY created_at DESC`, [channel])
            : await db_1.pool.query(`SELECT id, label, recipient_type, target_id, channel, is_active, created_at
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
            channel: zod_1.z.enum(["reports", "match_posters", "birthday_posters"]).default("reports"),
        })
            .parse(req.body);
        const resDb = await db_1.pool.query(`INSERT INTO whatsapp_recipients (label, recipient_type, target_id, channel, is_active)
       VALUES ($1, $2, $3, $4, true) RETURNING *`, [data.label.trim(), data.recipient_type, data.target_id.trim(), data.channel]);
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
router.post("/recipients/upload", (0, authMiddleware_1.rolesRequired)("SUPER_ADMIN", "ADMIN"), upload.single("file"), async (req, res, next) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "Please upload an Excel (.xlsx) or CSV (.csv) file.",
            });
        }
        const wb = new exceljs_1.default.Workbook();
        const rows = [];
        const nameLower = req.file.originalname.toLowerCase();
        if (nameLower.endsWith(".csv")) {
            const text = req.file.buffer.toString("utf-8");
            for (const line of text.split(/\r?\n/)) {
                if (!line.trim())
                    continue;
                rows.push(line.split(",").map((c) => c.trim().replace(/^"|"$/g, "")));
            }
        }
        else {
            await wb.xlsx.load(req.file.buffer);
            const ws = wb.worksheets[0];
            if (ws) {
                ws.eachRow((row) => {
                    const vals = [];
                    for (let i = 1; i <= Math.max(2, row.cellCount); i++) {
                        const v = row.getCell(i).value;
                        vals.push(v === null || v === undefined ? "" : String(v).trim());
                    }
                    rows.push(vals);
                });
            }
        }
        if (rows.length === 0) {
            return res.status(400).json({ success: false, message: "Uploaded file is empty." });
        }
        const first = rows[0].map((c) => c.toLowerCase());
        const hasHeader = first.some((c) => c.includes("name") || c.includes("label")) ||
            first.some((c) => c.includes("phone") || c.includes("mobile") || c.includes("number"));
        let labelIdx = 0;
        let phoneIdx = rows[0].length > 1 ? 1 : 0;
        let startRow = 0;
        if (hasHeader) {
            startRow = 1;
            const lIdx = first.findIndex((c) => c.includes("name") || c.includes("label"));
            const pIdx = first.findIndex((c) => c.includes("phone") || c.includes("mobile") || c.includes("number"));
            if (lIdx !== -1)
                labelIdx = lIdx;
            if (pIdx !== -1)
                phoneIdx = pIdx;
        }
        const channelRaw = String(req.body?.channel || req.query.channel || "reports");
        const channel = channelRaw === "match_posters" || channelRaw === "birthday_posters"
            ? channelRaw
            : "reports";
        let added = 0;
        let skipped = 0;
        for (let i = startRow; i < rows.length; i++) {
            const r = rows[i];
            const rawPhone = (r[phoneIdx] || "").trim();
            let digits = rawPhone.replace(/\D/g, "");
            if (digits.length === 10)
                digits = `91${digits}`;
            if (digits.length < 10) {
                skipped++;
                continue;
            }
            const label = labelIdx !== phoneIdx && (r[labelIdx] || "").trim()
                ? r[labelIdx].trim()
                : digits;
            const existing = await db_1.pool.query(`SELECT id FROM whatsapp_recipients WHERE target_id = $1 AND channel = $2 LIMIT 1`, [digits, channel]);
            if (existing.rows.length > 0) {
                skipped++;
                continue;
            }
            await db_1.pool.query(`INSERT INTO whatsapp_recipients (label, recipient_type, target_id, channel, is_active)
           VALUES ($1, 'USER', $2, $3, true)`, [label, digits, channel]);
            added++;
        }
        res.json({
            success: true,
            message: `Bulk upload complete: ${added} added, ${skipped} skipped.`,
            summary: { added, skipped },
        });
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
        const bdayResult = await birthdayService_1.BirthdayService.sendTodaysBirthdays();
        res.json({ success: true, ...result, birthdays: bdayResult });
    }
    catch (err) {
        next(err);
    }
});
router.get("/sessions", (0, authMiddleware_1.rolesRequired)("SUPER_ADMIN", "ADMIN"), (_req, res) => {
    res.json({ success: true, sessions: (0, whatsappWebClient_1.getAllWhatsAppStatuses)() });
});
router.get("/session", (0, authMiddleware_1.rolesRequired)("SUPER_ADMIN", "ADMIN"), (req, res) => {
    const client = (0, whatsappWebClient_1.getWhatsAppClient)(req.query.channel);
    res.json({ success: true, ...client.getStatus() });
});
router.post("/session/connect", (0, authMiddleware_1.rolesRequired)("SUPER_ADMIN", "ADMIN"), async (req, res, next) => {
    try {
        const client = (0, whatsappWebClient_1.getWhatsAppClient)(req.body?.channel || req.query.channel);
        const state = await client.connect();
        res.json({ success: true, ...state });
    }
    catch (err) {
        next(err);
    }
});
router.post("/session/disconnect", (0, authMiddleware_1.rolesRequired)("SUPER_ADMIN", "ADMIN"), async (req, res, next) => {
    try {
        const client = (0, whatsappWebClient_1.getWhatsAppClient)(req.body?.channel || req.query.channel);
        const state = await client.disconnect();
        res.json({ success: true, ...state });
    }
    catch (err) {
        next(err);
    }
});
router.get("/groups", (0, authMiddleware_1.rolesRequired)("SUPER_ADMIN", "ADMIN"), async (req, res, next) => {
    try {
        const client = (0, whatsappWebClient_1.getWhatsAppClient)(req.query.channel);
        const groups = await client.listGroups();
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
