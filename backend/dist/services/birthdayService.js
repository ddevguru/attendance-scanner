"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.BirthdayService = void 0;
const db_1 = require("../config/db");
const env_1 = require("../config/env");
const datetime_1 = require("../utils/datetime");
const whatsappWebClient_1 = require("./whatsappWebClient");
class BirthdayService {
    static async sendPosterById(posterId) {
        const res = await db_1.pool.query(`SELECT * FROM birthday_posters WHERE id = $1 LIMIT 1`, [posterId]);
        if (res.rows.length === 0) {
            throw new Error("Birthday poster not found.");
        }
        const poster = res.rows[0];
        return this.deliverPoster(poster);
    }
    static async deliverPoster(poster) {
        const caption = `🎉 *${poster.wish_title}* 🎂\n\nDear *${poster.recipient_name}*,\n${poster.wish_message}`;
        const base64Data = poster.poster_image_base64?.includes(",")
            ? poster.poster_image_base64.split(",")[1]
            : poster.poster_image_base64;
        const targets = [poster.recipient_phone];
        if (poster.send_to_groups) {
            const grpRes = await db_1.pool.query(`SELECT target_id FROM whatsapp_recipients WHERE is_active = true AND channel = 'birthday_posters'`);
            for (const g of grpRes.rows) {
                if (!targets.includes(g.target_id))
                    targets.push(g.target_id);
            }
        }
        let sent = 0;
        let failed = 0;
        for (const target of targets) {
            try {
                if (base64Data) {
                    const buf = Buffer.from(base64Data, "base64");
                    await whatsappWebClient_1.WhatsAppChannels.birthday_posters.sendImageMessage(target, buf, caption);
                }
                else {
                    await whatsappWebClient_1.WhatsAppChannels.birthday_posters.sendTextMessage(target, caption);
                }
                sent++;
            }
            catch (err) {
                failed++;
                console.warn(`Birthday WhatsApp send failed for ${target}:`, err);
            }
        }
        return { sent, failed };
    }
    static async sendTodaysBirthdays() {
        const local = (0, datetime_1.getLocalDateTimeParts)(new Date(), env_1.env.defaultTimezone);
        const currentYear = parseInt(local.dateStr.slice(0, 4), 10);
        const monthDay = local.dateStr.slice(5, 10); // MM-DD
        const res = await db_1.pool.query(`SELECT * FROM birthday_posters
       WHERE auto_send = true
         AND TO_CHAR(birth_date, 'MM-DD') = $1
         AND (last_sent_year IS NULL OR last_sent_year < $2)`, [monthDay, currentYear]);
        let totalSent = 0;
        for (const poster of res.rows) {
            const r = await this.deliverPoster(poster);
            if (r.sent > 0) {
                totalSent += r.sent;
                await db_1.pool.query(`UPDATE birthday_posters SET last_sent_year = $1 WHERE id = $2`, [currentYear, poster.id]);
            }
        }
        return { birthdays_matched: res.rows.length, messages_sent: totalSent };
    }
    static startAutoScheduler() {
        setInterval(async () => {
            try {
                const local = (0, datetime_1.getLocalDateTimeParts)(new Date(), env_1.env.defaultTimezone);
                if (local.timeStr >= "08:00:00") {
                    await this.sendTodaysBirthdays();
                }
            }
            catch (err) {
                console.warn("Birthday auto-scheduler check failed:", err);
            }
        }, 60_000);
    }
}
exports.BirthdayService = BirthdayService;
