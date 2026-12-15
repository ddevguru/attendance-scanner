"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.WhatsAppService = void 0;
const db_1 = require("../config/db");
const env_1 = require("../config/env");
const datetime_1 = require("../utils/datetime");
const reportService_1 = require("./reportService");
const whatsappWebClient_1 = require("./whatsappWebClient");
class WhatsAppService {
    static async getOrCreateSettings() {
        const res = await db_1.pool.query(`SELECT id, is_enabled, provider, api_url, phone_number_id, api_token,
              send_time::text, timezone, last_sent_date::text
       FROM whatsapp_settings LIMIT 1`);
        if (res.rows.length > 0)
            return res.rows[0];
        const created = await db_1.pool.query(`INSERT INTO whatsapp_settings (is_enabled, provider, send_time, timezone)
       VALUES (false, 'BUILTIN_WA', '09:00:00', $1)
       RETURNING id, is_enabled, provider, api_url, phone_number_id, api_token,
                 send_time::text, timezone, last_sent_date::text`, [env_1.env.defaultTimezone]);
        return created.rows[0];
    }
    static async sendCombinedReport(dateStr) {
        const settings = await this.getOrCreateSettings();
        const tz = settings.timezone || env_1.env.defaultTimezone;
        const targetDate = dateStr || (0, datetime_1.getLocalDateTimeParts)(new Date(), tz).dateStr;
        const recipientsRes = await db_1.pool.query(`SELECT id, label, recipient_type, target_id FROM whatsapp_recipients WHERE is_active = true AND channel = 'reports'`);
        const recipients = recipientsRes.rows;
        if (recipients.length === 0) {
            return { sent: 0, failed: 0, message: "No active WhatsApp recipients configured." };
        }
        const [approvedBuffer, rejectedBuffer] = await Promise.all([
            reportService_1.ReportService.exportApprovedAttendanceExcel(targetDate, tz),
            reportService_1.ReportService.exportRejectedAttendanceExcel(targetDate, tz),
        ]);
        const files = [
            {
                buffer: approvedBuffer,
                filename: `attendance_approved_${targetDate}.xlsx`,
                caption: `✅ Approved Attendance Report (${targetDate})`,
            },
            {
                buffer: rejectedBuffer,
                filename: `attendance_rejected_${targetDate}.xlsx`,
                caption: `⚠️ Rejected Scans Report with Reasons (${targetDate})`,
            },
        ];
        let sent = 0;
        let failed = 0;
        for (const r of recipients) {
            try {
                let respText = "";
                for (const f of files) {
                    if (settings.provider === "BUILTIN_WA" ||
                        (settings.provider === "GATEWAY_WEBHOOK" &&
                            !settings.api_url &&
                            whatsappWebClient_1.WhatsAppWebClient.getStatus().status === "CONNECTED")) {
                        await whatsappWebClient_1.WhatsAppWebClient.sendExcelDocument(r.target_id, f.buffer, f.filename, f.caption);
                        respText = "Sent Approved & Rejected Excels via Built-in WhatsApp Web";
                    }
                    else if (settings.provider === "META_CLOUD") {
                        if (!settings.phone_number_id || !settings.api_token) {
                            throw new Error("Meta Cloud Phone Number ID or Access Token missing.");
                        }
                        const form = new FormData();
                        form.append("messaging_product", "whatsapp");
                        form.append("file", new Blob([new Uint8Array(f.buffer)], {
                            type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                        }), f.filename);
                        const mediaRes = await fetch(`https://graph.facebook.com/v21.0/${settings.phone_number_id}/media`, {
                            method: "POST",
                            headers: { Authorization: `Bearer ${settings.api_token}` },
                            body: form,
                        });
                        const mediaJson = (await mediaRes.json());
                        if (!mediaRes.ok || !mediaJson.id) {
                            throw new Error(mediaJson.error?.message || "Meta media upload failed.");
                        }
                        const msgRes = await fetch(`https://graph.facebook.com/v21.0/${settings.phone_number_id}/messages`, {
                            method: "POST",
                            headers: {
                                Authorization: `Bearer ${settings.api_token}`,
                                "Content-Type": "application/json",
                            },
                            body: JSON.stringify({
                                messaging_product: "whatsapp",
                                to: r.target_id.replace(/\D/g, ""),
                                type: "document",
                                document: {
                                    id: mediaJson.id,
                                    filename: f.filename,
                                    caption: f.caption,
                                },
                            }),
                        });
                        respText = await msgRes.text();
                        if (!msgRes.ok)
                            throw new Error(respText);
                    }
                    else {
                        if (!settings.api_url) {
                            throw new Error("WhatsApp Gateway API URL is not configured.");
                        }
                        const isWaha = settings.api_url.includes("/api/sendFile");
                        const payload = isWaha
                            ? {
                                session: "default",
                                chatId: r.target_id.includes("@")
                                    ? r.target_id
                                    : `${r.target_id.replace(/\D/g, "")}@c.us`,
                                caption: f.caption,
                                file: {
                                    mimetype: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                                    filename: f.filename,
                                    data: f.buffer.toString("base64"),
                                },
                            }
                            : {
                                to: r.target_id,
                                recipient_type: r.recipient_type,
                                filename: f.filename,
                                mime_type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                                caption: f.caption,
                                file_base64: f.buffer.toString("base64"),
                            };
                        const gwRes = await fetch(settings.api_url, {
                            method: "POST",
                            headers: {
                                "Content-Type": "application/json",
                                ...(settings.api_token ? { Authorization: `Bearer ${settings.api_token}`, "X-Api-Key": settings.api_token } : {}),
                            },
                            body: JSON.stringify(payload),
                        });
                        respText = await gwRes.text();
                        if (!gwRes.ok)
                            throw new Error(respText);
                    }
                }
                sent++;
                await db_1.pool.query(`INSERT INTO whatsapp_delivery_logs (report_date, recipient_id, target_id, recipient_type, status, provider_response)
           VALUES ($1, $2, $3, $4, 'SENT', $5)`, [targetDate, r.id, r.target_id, r.recipient_type, respText.slice(0, 1000)]);
            }
            catch (err) {
                failed++;
                await db_1.pool.query(`INSERT INTO whatsapp_delivery_logs (report_date, recipient_id, target_id, recipient_type, status, provider_response)
           VALUES ($1, $2, $3, $4, 'FAILED', $5)`, [
                    targetDate,
                    r.id,
                    r.target_id,
                    r.recipient_type,
                    err instanceof Error ? err.message.slice(0, 1000) : "Unknown error",
                ]);
            }
        }
        await db_1.pool.query(`UPDATE whatsapp_settings SET last_sent_date = $1, updated_at = NOW() WHERE id = $2`, [targetDate, settings.id]);
        return {
            sent,
            failed,
            message: `Report processed for ${targetDate}: ${sent} sent, ${failed} failed.`,
        };
    }
    static startAutoScheduler() {
        setInterval(async () => {
            try {
                const settings = await this.getOrCreateSettings();
                if (!settings.is_enabled)
                    return;
                const now = new Date();
                const local = (0, datetime_1.getLocalDateTimeParts)(now, settings.timezone || env_1.env.defaultTimezone);
                if (settings.last_sent_date === local.dateStr)
                    return;
                if (local.timeStr >= settings.send_time) {
                    console.log(`Triggering scheduled WhatsApp report for ${local.dateStr}...`);
                    await this.sendCombinedReport(local.dateStr);
                }
            }
            catch (err) {
                console.warn("WhatsApp auto-scheduler check failed:", err);
            }
        }, 30_000);
    }
}
exports.WhatsAppService = WhatsAppService;
