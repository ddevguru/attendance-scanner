import { Router } from "express";
import { z } from "zod";
import { pool } from "../config/db";
import { rolesRequired } from "../middleware/authMiddleware";
import { BirthdayService } from "../services/birthdayService";
import { normalizePhone } from "../utils/phone";

const router = Router();

// Candidates from Excel whitelist + their registered profile photo
router.get("/candidates", rolesRequired("SUPER_ADMIN", "ADMIN"), async (_req, res, next) => {
  try {
    const approvedRes = await pool.query(
      `SELECT id, full_name, area_city_name, phone, phone_normalized
       FROM approved_registrations
       ORDER BY full_name ASC`
    );
    const usersRes = await pool.query(
      `SELECT u.phone, p.profile_photo
       FROM users u
       LEFT JOIN user_profiles p ON p.user_id = u.id`
    );

    const photoMap = new Map<string, string | null>();
    for (const u of usersRes.rows) {
      const norm = normalizePhone(u.phone);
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
  } catch (err) {
    next(err);
  }
});

router.get("/", rolesRequired("SUPER_ADMIN", "ADMIN"), async (_req, res, next) => {
  try {
    const resDb = await pool.query(
      `SELECT id, approved_user_id, recipient_name, recipient_phone, area_city_name,
              birth_date::text, template_id, club_name, wish_title, wish_message,
              photo_url, style_config, auto_send, send_to_groups, last_sent_year, created_at
       FROM birthday_posters
       ORDER BY created_at DESC LIMIT 100`
    );
    res.json({ success: true, items: resDb.rows });
  } catch (err) {
    next(err);
  }
});

router.post("/", rolesRequired("SUPER_ADMIN", "ADMIN"), async (req, res, next) => {
  try {
    const data = z
      .object({
        approved_user_id: z.string().uuid(),
        recipient_name: z.string().min(1).max(150),
        recipient_phone: z.string().min(7).max(30),
        area_city_name: z.string().max(150).nullable().optional(),
        birth_date: z.string().min(8),
        template_id: z.string().default("golden_celebration"),
        club_name: z.string().min(1).max(150),
        wish_title: z.string().min(1).max(150),
        wish_message: z.string().min(1),
        photo_url: z.string().nullable().optional(),
        poster_image_base64: z.string().nullable().optional(),
        style_config: z.record(z.unknown()).default({}),
        auto_send: z.boolean().default(true),
        send_to_groups: z.boolean().default(true),
      })
      .parse(req.body);

    const resDb = await pool.query(
      `INSERT INTO birthday_posters
         (approved_user_id, recipient_name, recipient_phone, area_city_name, birth_date,
          template_id, club_name, wish_title, wish_message, photo_url, poster_image_base64,
          style_config, auto_send, send_to_groups, created_by)
       VALUES ($1,$2,$3,$4,$5::date,$6,$7,$8,$9,$10,$11,$12::jsonb,$13,$14,$15)
       RETURNING id, recipient_name, recipient_phone, birth_date::text, template_id, auto_send, created_at`,
      [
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
        req.currentUser!.id,
      ]
    );

    res.status(201).json({ success: true, poster: resDb.rows[0] });
  } catch (err) {
    next(err);
  }
});

router.post("/:id/send-now", rolesRequired("SUPER_ADMIN", "ADMIN"), async (req, res, next) => {
  try {
    const result = await BirthdayService.sendPosterById(String(req.params.id));
    res.json({
      success: true,
      message: `Birthday poster sent: ${result.sent} delivered, ${result.failed} failed.`,
      ...result,
    });
  } catch (err) {
    next(err);
  }
});

router.delete("/:id", rolesRequired("SUPER_ADMIN", "ADMIN"), async (req, res, next) => {
  try {
    await pool.query(`DELETE FROM birthday_posters WHERE id = $1`, [req.params.id]);
    res.json({ success: true, message: "Birthday poster deleted." });
  } catch (err) {
    next(err);
  }
});

export default router;

