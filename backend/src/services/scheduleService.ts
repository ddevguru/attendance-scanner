import { pool } from "../config/db";
import { env } from "../config/env";
import { isWithinScheduleWindow } from "../utils/datetime";

export interface ScheduleRow {
  id: string;
  location_id: string;
  start_time: string;
  end_time: string;
  timezone: string;
  valid_from: string | null;
  valid_until: string | null;
  applicable_days: number[] | null;
}

export class ScheduleService {
  static async validateLocationSchedule(locationId: string, now = new Date()) {
    const res = await pool.query(
      `SELECT id, location_id, start_time::text, end_time::text, timezone,
              valid_from::text, valid_until::text, applicable_days
       FROM scanning_schedules
       WHERE location_id = $1 AND is_active = true`,
      [locationId]
    );

    const schedules = res.rows as ScheduleRow[];
    if (schedules.length === 0) {
      const check = isWithinScheduleWindow({
        now,
        startTime: env.defaultScanStartTime,
        endTime: env.defaultScanEndTime,
        timeZone: env.defaultTimezone,
      });
      return {
        ok: check.ok,
        errorCode: check.errorCode,
        errorMessage: check.ok
          ? null
          : this.formatMessage(
              check.errorCode,
              env.defaultScanStartTime,
              env.defaultScanEndTime,
              env.defaultTimezone
            ),
        schedule: null,
      };
    }

    let lastCode = "SCAN_WINDOW_NOT_OPEN";
    let lastMsg = "Scanning is not currently open.";

    for (const sched of schedules) {
      const check = isWithinScheduleWindow({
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
      lastMsg = this.formatMessage(
        lastCode,
        sched.start_time.slice(0, 5),
        sched.end_time.slice(0, 5),
        sched.timezone
      );
    }

    return {
      ok: false,
      errorCode: lastCode,
      errorMessage: lastMsg,
      schedule: null,
    };
  }

  private static formatMessage(
    code: string | null,
    start: string,
    end: string,
    tz: string
  ) {
    if (code === "SCAN_WINDOW_EXPIRED") {
      return `Scanning time has expired (window: ${start} - ${end} ${tz}).`;
    }
    if (code === "SCAN_DAY_NOT_ALLOWED") {
      return "Scanning is not scheduled for today.";
    }
    return `Scanning is not open yet (window: ${start} - ${end} ${tz}).`;
  }
}

