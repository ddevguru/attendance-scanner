"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.seedDatabase = seedDatabase;
exports.seedIfNoAdminExists = seedIfNoAdminExists;
const db_1 = require("../config/db");
const security_1 = require("../utils/security");
const migrate_1 = require("./migrate");
async function seedDatabase() {
    await (0, migrate_1.runMigrations)();
    const hasPostgis = await (0, migrate_1.isPostgisAvailable)();
    // 1. Super Admin
    const superAdminRes = await db_1.pool.query(`INSERT INTO users (full_name, email, phone, password_hash, role, is_active, email_verified)
     VALUES ($1, $2, $3, $4, 'SUPER_ADMIN', true, true)
     ON CONFLICT (email) DO UPDATE SET full_name = EXCLUDED.full_name
     RETURNING id`, [
        "System Super Admin",
        "superadmin@example.com",
        "+919000000001",
        await (0, security_1.hashPassword)("SuperAdmin@123!"),
    ]);
    const superAdminId = superAdminRes.rows[0].id;
    await db_1.pool.query(`INSERT INTO user_profiles (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING`, [superAdminId]);
    // 2. Admin
    const adminRes = await db_1.pool.query(`INSERT INTO users (full_name, email, phone, password_hash, role, is_active, email_verified)
     VALUES ($1, $2, $3, $4, 'ADMIN', true, true)
     ON CONFLICT (email) DO UPDATE SET full_name = EXCLUDED.full_name
     RETURNING id`, [
        "Location Admin",
        "admin@example.com",
        "+919000000002",
        await (0, security_1.hashPassword)("Admin@12345!"),
    ]);
    const adminId = adminRes.rows[0].id;
    await db_1.pool.query(`INSERT INTO user_profiles (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING`, [adminId]);
    // 3. Standard User
    const userRes = await db_1.pool.query(`INSERT INTO users (full_name, email, phone, password_hash, role, is_active, email_verified)
     VALUES ($1, $2, $3, $4, 'USER', true, true)
     ON CONFLICT (email) DO UPDATE SET full_name = EXCLUDED.full_name
     RETURNING id`, [
        "Demo Attendance User",
        "user@example.com",
        "+919000000003",
        await (0, security_1.hashPassword)("User@12345!"),
    ]);
    await db_1.pool.query(`INSERT INTO user_profiles (user_id, additional_profile_fields)
     VALUES ($1, '{"area_city_name": "New Delhi"}'::jsonb)
     ON CONFLICT (user_id) DO NOTHING`, [userRes.rows[0].id]);
    await db_1.pool.query(`INSERT INTO approved_registrations (full_name, area_city_name, phone, phone_normalized, uploaded_by, is_registered)
     VALUES ('Demo Attendance User', 'New Delhi', '+919000000003', '9000000003', $1, true)
     ON CONFLICT (phone_normalized) DO NOTHING`, [superAdminId]);
    // 4. Default Location
    const existingLoc = await db_1.pool.query(`SELECT id FROM locations WHERE name = 'Main Office HQ' LIMIT 1`);
    let locationId;
    if (existingLoc.rows.length === 0) {
        const lat = 28.6139;
        const lon = 77.209;
        const wkt = `SRID=4326;POINT(${lon} ${lat})`;
        const locRes = hasPostgis
            ? await db_1.pool.query(`INSERT INTO locations (name, description, latitude, longitude, geofence, radius_meters, gps_accuracy_threshold, is_active, created_by)
           VALUES ($1, $2, $3, $4, ST_GeogFromText($5), 50, 50, true, $6)
           RETURNING id`, [
                "Main Office HQ",
                "Primary headquarters attendance geofence (50m radius)",
                lat,
                lon,
                wkt,
                superAdminId,
            ])
            : await db_1.pool.query(`INSERT INTO locations (name, description, latitude, longitude, geofence, radius_meters, gps_accuracy_threshold, is_active, created_by)
           VALUES ($1, $2, $3, $4, $5, 50, 50, true, $6)
           RETURNING id`, [
                "Main Office HQ",
                "Primary headquarters attendance geofence (50m radius)",
                lat,
                lon,
                wkt,
                superAdminId,
            ]);
        locationId = locRes.rows[0].id;
    }
    else {
        locationId = existingLoc.rows[0].id;
    }
    // 5. Default Schedule (06:30 - 07:30 IST)
    const existingSched = await db_1.pool.query(`SELECT id FROM scanning_schedules WHERE location_id = $1 LIMIT 1`, [locationId]);
    if (existingSched.rows.length === 0) {
        await db_1.pool.query(`INSERT INTO scanning_schedules (location_id, start_time, end_time, timezone, applicable_days, is_active, created_by)
       VALUES ($1, '06:30:00', '07:30:00', 'Asia/Kolkata', '[1,2,3,4,5,6,7]'::jsonb, true, $2)`, [locationId, superAdminId]);
    }
    // 6. Default Global Policy (ONCE_PER_DAY)
    const existingPolicy = await db_1.pool.query(`SELECT id FROM scan_policies LIMIT 1`);
    if (existingPolicy.rows.length === 0) {
        await db_1.pool.query(`INSERT INTO scan_policies (location_id, frequency_type, max_scans, period_type, minimum_interval_seconds, is_active)
       VALUES (NULL, 'ONCE_PER_DAY', 1, 'DAY', 0, true)`);
    }
    // 7. Sample Static & Dynamic QR Codes
    const existingQr = await db_1.pool.query(`SELECT id FROM qr_codes WHERE location_id = $1 LIMIT 1`, [locationId]);
    if (existingQr.rows.length === 0) {
        await db_1.pool.query(`INSERT INTO qr_codes (location_id, name, qr_type, public_identifier, is_active, created_by)
       VALUES ($1, 'HQ Entrance Static QR', 'STATIC', $2, true, $3)`, [locationId, (0, security_1.generateSecureToken)(16), adminId]);
        const dynQr = await db_1.pool.query(`INSERT INTO qr_codes (location_id, name, qr_type, public_identifier, is_active, created_by)
       VALUES ($1, 'HQ Reception Dynamic QR', 'DYNAMIC', $2, true, $3)
       RETURNING id`, [locationId, (0, security_1.generateSecureToken)(16), adminId]);
        await db_1.pool.query(`INSERT INTO qr_sessions (qr_code_id, location_id, session_start, session_end, timezone, rotation_interval_seconds, is_active, created_by)
       VALUES ($1, $2, NOW() - INTERVAL '1 hour', NOW() + INTERVAL '30 days', 'Asia/Kolkata', 20, true, $3)`, [dynQr.rows[0].id, locationId, adminId]);
    }
    console.log("PostgreSQL database seeded successfully.");
}
async function seedIfNoAdminExists() {
    const res = await db_1.pool.query(`SELECT COUNT(*)::int AS c FROM users WHERE role IN ('SUPER_ADMIN', 'ADMIN')`);
    if (res.rows[0].c === 0) {
        console.log("No admin accounts found; running initial database seed...");
        await seedDatabase();
    }
}
if (require.main === module) {
    seedDatabase()
        .then(() => process.exit(0))
        .catch((err) => {
        console.error("Seed failed:", err);
        process.exit(1);
    });
}
