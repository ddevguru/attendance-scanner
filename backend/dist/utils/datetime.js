"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getLocalDateTimeParts = getLocalDateTimeParts;
exports.isWithinScheduleWindow = isWithinScheduleWindow;
const WEEKDAY_MAP = {
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
    Sun: 7,
};
function getLocalDateTimeParts(date, timeZone) {
    const fmt = new Intl.DateTimeFormat("en-GB", {
        timeZone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        weekday: "short",
        hour12: false,
    });
    const parts = fmt.formatToParts(date);
    const get = (type) => parts.find((p) => p.type === type)?.value || "00";
    const hour = get("hour") === "24" ? "00" : get("hour");
    return {
        dateStr: `${get("year")}-${get("month")}-${get("day")}`,
        timeStr: `${hour}:${get("minute")}:${get("second")}`,
        isoWeekday: WEEKDAY_MAP[get("weekday")] || 1,
    };
}
function isWithinScheduleWindow(params) {
    const local = getLocalDateTimeParts(params.now, params.timeZone);
    if (params.validFrom && local.dateStr < params.validFrom) {
        return { ok: false, errorCode: "SCAN_WINDOW_NOT_OPEN" };
    }
    if (params.validUntil && local.dateStr > params.validUntil) {
        return { ok: false, errorCode: "SCAN_WINDOW_EXPIRED" };
    }
    if (params.applicableDays &&
        params.applicableDays.length > 0 &&
        !params.applicableDays.includes(local.isoWeekday)) {
        return { ok: false, errorCode: "SCAN_DAY_NOT_ALLOWED" };
    }
    if (local.timeStr < params.startTime) {
        return { ok: false, errorCode: "SCAN_WINDOW_NOT_OPEN" };
    }
    if (local.timeStr >= params.endTime) {
        return { ok: false, errorCode: "SCAN_WINDOW_EXPIRED" };
    }
    return { ok: true, errorCode: null };
}
