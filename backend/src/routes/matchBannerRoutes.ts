import { Router } from "express";
import { z } from "zod";
import { pool } from "../config/db";
import { rolesRequired } from "../middleware/authMiddleware";
import { WhatsAppChannels } from "../services/whatsappWebClient";

const router = Router();

const playerSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1),
  area_city_name: z.string().optional(),
  phone: z.string().optional(),
  badge: z.string().optional(), // e.g. "" | "✈" | "(C)" | "(WK)"
});

const bannerSchema = z.object({
  banner_mode: z.enum(["TWO_TEAM", "SINGLE_TEAM"]).default("TWO_TEAM"),
  club_name: z.string().min(1).max(150),
  match_title: z.string().min(1).max(150),
  team_a_name: z.string().min(1).max(100),
  team_b_name: z.string().max(100).default(""),
  match_date: z.string().min(1).max(80),
  play_time: z.string().min(1).max(80),
  report_by: z.string().min(1).max(80),
  venue: z.string().min(1).max(150),
  format: z.string().min(1).max(100),
  dress_code: z.string().min(1).max(120),
  footer_left: z.string().max(150).default("www.cricclubs.com"),
  footer_right: z.string().max(150).default("@devpurcricketclub"),
  team_a_players: z.array(playerSchema).default([]),
  team_b_players: z.array(playerSchema).default([]),
  style_config: z.record(z.unknown()).default({}),
});

router.get("/", rolesRequired("SUPER_ADMIN", "ADMIN"), async (_req, res, next) => {
  try {
    const resDb = await pool.query(
      `SELECT * FROM match_banners ORDER BY created_at DESC LIMIT 50`
    );
    res.json({ success: true, items: resDb.rows });
  } catch (err) {
    next(err);
  }
});

router.post("/", rolesRequired("SUPER_ADMIN", "ADMIN"), async (req, res, next) => {
  try {
    const data = bannerSchema.parse(req.body);
    const resDb = await pool.query(
      `INSERT INTO match_banners
         (banner_mode, club_name, match_title, team_a_name, team_b_name, match_date, play_time, report_by,
          venue, format, dress_code, footer_left, footer_right, team_a_players, team_b_players, style_config, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14::jsonb,$15::jsonb,$16::jsonb,$17)
       RETURNING *`,
      [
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
        req.currentUser!.id,
      ]
    );
    res.status(201).json({ success: true, banner: resDb.rows[0] });
  } catch (err) {
    next(err);
  }
});

router.delete("/:id", rolesRequired("SUPER_ADMIN", "ADMIN"), async (req, res, next) => {
  try {
    await pool.query(`DELETE FROM match_banners WHERE id = $1`, [req.params.id]);
    res.json({ success: true, message: "Banner deleted." });
  } catch (err) {
    next(err);
  }
});

const sendMatchWhatsAppSchema = z.object({
  banner_image_base64: z.string().min(10),
  caption: z.string().default("Match Squad Banner"),
  target_phones: z.array(z.string()).default([]),
  send_to_groups: z.boolean().default(true),
});

router.post("/send-whatsapp", rolesRequired("SUPER_ADMIN", "ADMIN"), async (req, res, next) => {
  try {
    const data = sendMatchWhatsAppSchema.parse(req.body);
    const base64Data = data.banner_image_base64.includes(",")
      ? data.banner_image_base64.split(",")[1]
      : data.banner_image_base64;
    const imgBuf = Buffer.from(base64Data, "base64");

    const targets = new Set<string>(
      data.target_phones.map((p) => p.trim()).filter(Boolean)
    );

    if (data.send_to_groups) {
      const grpRes = await pool.query(
        `SELECT target_id FROM whatsapp_recipients WHERE is_active = true AND channel = 'match_posters'`
      );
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
        await WhatsAppChannels.match_posters.sendImageMessage(target, imgBuf, data.caption);
        sent++;
      } catch (err) {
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
  } catch (err) {
    next(err);
  }
});

export default router;

