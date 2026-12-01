"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ScanPolicyService = void 0;
const datetime_1 = require("../utils/datetime");
class ScanPolicyService {
    static async evaluateFrequency(params) {
        const local = (0, datetime_1.getLocalDateTimeParts)(params.now, params.timeZone);
        const policyRes = await params.client.query(`SELECT * FROM scan_policies
       WHERE is_active = true
         AND (location_id = $1 OR location_id IS NULL)
         AND (valid_from IS NULL OR valid_from <= $2::date)
         AND (valid_until IS NULL OR valid_until >= $2::date)
       ORDER BY location_id ASC NULLS LAST, updated_at DESC
       LIMIT 1`, [params.locationId, local.dateStr]);
        const policy = policyRes.rows[0];
        const freqType = policy?.frequency_type || "ONCE_PER_DAY";
        let maxScans = policy?.max_scans || 1;
        const periodType = policy?.period_type || "DAY";
        const minInterval = policy?.minimum_interval_seconds || 0;
        let frequencyLockKey = null;
        let existingRows = [];
        if (freqType === "ONCE_PER_SESSION" && params.qrSessionId) {
            frequencyLockKey = `session:${params.userId}:${params.qrSessionId}`;
            maxScans = 1;
            const res = await params.client.query(`SELECT scanned_at FROM scan_records
         WHERE user_id = $1 AND qr_session_id = $2 AND status = 'SUCCESS'
         ORDER BY scanned_at DESC`, [params.userId, params.qrSessionId]);
            existingRows = res.rows;
        }
        else {
            if (freqType === "ONCE_PER_DAY" || (periodType === "DAY" && maxScans === 1)) {
                frequencyLockKey = `day:${params.userId}:${params.locationId}:${local.dateStr}`;
            }
            if (periodType === "WEEK") {
                const res = await params.client.query(`SELECT scanned_at FROM scan_records
           WHERE user_id = $1 AND location_id = $2 AND status = 'SUCCESS'
             AND (scanned_at AT TIME ZONE $3)::date >= date_trunc('week', $4::date)::date
           ORDER BY scanned_at DESC`, [params.userId, params.locationId, params.timeZone, local.dateStr]);
                existingRows = res.rows;
            }
            else if (periodType === "MONTH") {
                const res = await params.client.query(`SELECT scanned_at FROM scan_records
           WHERE user_id = $1 AND location_id = $2 AND status = 'SUCCESS'
             AND (scanned_at AT TIME ZONE $3)::date >= date_trunc('month', $4::date)::date
           ORDER BY scanned_at DESC`, [params.userId, params.locationId, params.timeZone, local.dateStr]);
                existingRows = res.rows;
            }
            else {
                const res = await params.client.query(`SELECT scanned_at FROM scan_records
           WHERE user_id = $1 AND location_id = $2 AND status = 'SUCCESS'
             AND (scanned_at AT TIME ZONE $3)::date = $4::date
           ORDER BY scanned_at DESC`, [params.userId, params.locationId, params.timeZone, local.dateStr]);
                existingRows = res.rows;
            }
        }
        if (existingRows.length >= maxScans) {
            if (freqType === "ONCE_PER_DAY" || (periodType === "DAY" && maxScans === 1)) {
                return {
                    allowed: false,
                    errorCode: "DUPLICATE_SCAN",
                    errorMessage: "You have already completed today's scan.",
                    frequencyLockKey,
                };
            }
            return {
                allowed: false,
                errorCode: "SCAN_LIMIT_REACHED",
                errorMessage: `Maximum allowed scans (${maxScans}) for this period has been reached.`,
                frequencyLockKey,
            };
        }
        if (minInterval > 0 && existingRows.length > 0) {
            const elapsedSec = (params.now.getTime() - new Date(existingRows[0].scanned_at).getTime()) /
                1000;
            if (elapsedSec < minInterval) {
                return {
                    allowed: false,
                    errorCode: "SCAN_COOLDOWN_ACTIVE",
                    errorMessage: `Please wait ${Math.ceil(minInterval - elapsedSec)} seconds before scanning again.`,
                    frequencyLockKey,
                };
            }
        }
        return {
            allowed: true,
            errorCode: null,
            errorMessage: null,
            frequencyLockKey,
        };
    }
}
exports.ScanPolicyService = ScanPolicyService;
