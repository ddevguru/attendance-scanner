"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ScheduleService = void 0;
const db_1 = require("../config/db");
const env_1 = require("../config/env");
const datetime_1 = require("../utils/datetime");
class ScheduleService {
    static async validateLocationSchedule(locationId, now = new Date()) {
        const res = await db_1.pool.query(`SELECT id, location_id, start_time::text, end_time::text, timezone,
              valid_from::text, valid_until::text, applicable_days
       FROM scanning_schedules
       WHERE location_id = $1 AND is_active = true`, [locationId]);
        const schedules = res.rows;
        if (schedules.length === 0) {
            const check = (0, datetime_1.isWithinScheduleWindow)({
                now,
                startTime: env_1.env.defaultScanStartTime,
                endTime: env_1.env.defaultScanEndTime,
                timeZone: env_1.env.defaultTimezone,
            });
            return {
                ok: check.ok,
                errorCode: check.errorCode,
                errorMessage: check.ok
                    ? null
                    : this.formatMessage(check.errorCode, env_1.env.defaultScanStartTime, env_1.env.defaultScanEndTime, env_1.env.defaultTimezone),
                schedule: null,
            };
        }
        let lastCode = "SCAN_WINDOW_NOT_OPEN";
        let lastMsg = "Scanning is not currently open.";
        for (const sched of schedules) {
            const check = (0, datetime_1.isWithinScheduleWindow)({
                now,
                startTime: sched.start_time,
                endTime: sched.end_time,
                timeZone: sched.timezone,
                applicableDays: sched.applicable_days,
                validFrom: sched.valid_from,
                validUntil: sched.valid_until,
            });
            if (check.ok) {
                return {
                    ok: true,
                    errorCode: null,
                    errorMessage: null,
                    schedule: sched,
                };
            }
            lastCode = check.errorCode || "SCAN_WINDOW_NOT_OPEN";
            lastMsg = this.formatMessage(lastCode, sched.start_time.slice(0, 5), sched.end_time.slice(0, 5), sched.timezone);
        }
        return {
            ok: false,
            errorCode: lastCode,
            errorMessage: lastMsg,
            schedule: null,
        };
    }
    static formatMessage(code, start, end, tz) {
        if (code === "SCAN_WINDOW_EXPIRED") {
            return `Scanning time has expired (window: ${start} - ${end} ${tz}).`;
        }
        if (code === "SCAN_DAY_NOT_ALLOWED") {
            return "Scanning is not scheduled for today.";
        }
        return `Scanning is not open yet (window: ${start} - ${end} ${tz}).`;
    }
}
exports.ScheduleService = ScheduleService;
