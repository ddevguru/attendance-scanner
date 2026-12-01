import { describe, expect, it } from "vitest";
import { isWithinScheduleWindow } from "../src/utils/datetime";
import { haversineDistanceMeters, validateCoordinates } from "../src/utils/distance";

function istToUtc(hour: number, minute: number, second = 0, day = 2): Date {
  // 2026-12-02 is Wednesday (isoweekday = 3)
  const hh = String(hour).padStart(2, "0");
  const mm = String(minute).padStart(2, "0");
  const ss = String(second).padStart(2, "0");
  const dd = String(day).padStart(2, "0");
  return new Date(`2026-12-${dd}T${hh}:${mm}:${ss}+05:30`);
}

describe("Time Window & Schedule Validation (IST)", () => {
  const start = "06:30:00";
  const end = "07:30:00";

  it("rejects before 06:30:00 IST", () => {
    const res = isWithinScheduleWindow({
      now: istToUtc(6, 29, 59),
      startTime: start,
      endTime: end,
      timeZone: "Asia/Kolkata",
    });
    expect(res.ok).toBe(false);
    expect(res.errorCode).toBe("SCAN_WINDOW_NOT_OPEN");
  });

  it("allows at exactly 06:30:00 IST (inclusive)", () => {
    const res = isWithinScheduleWindow({
      now: istToUtc(6, 30, 0),
      startTime: start,
      endTime: end,
      timeZone: "Asia/Kolkata",
    });
    expect(res.ok).toBe(true);
    expect(res.errorCode).toBeNull();
  });

  it("allows during valid window (07:00:00 IST)", () => {
    const res = isWithinScheduleWindow({
      now: istToUtc(7, 0, 0),
      startTime: start,
      endTime: end,
      timeZone: "Asia/Kolkata",
    });
    expect(res.ok).toBe(true);
  });

  it("rejects at exactly 07:30:00 IST (exclusive)", () => {
    const res = isWithinScheduleWindow({
      now: istToUtc(7, 30, 0),
      startTime: start,
      endTime: end,
      timeZone: "Asia/Kolkata",
    });
    expect(res.ok).toBe(false);
    expect(res.errorCode).toBe("SCAN_WINDOW_EXPIRED");
  });

  it("rejects when weekday is not in applicableDays", () => {
    const res = isWithinScheduleWindow({
      now: istToUtc(7, 0, 0), // Wednesday = 3
      startTime: start,
      endTime: end,
      timeZone: "Asia/Kolkata",
      applicableDays: [1, 2],
    });
    expect(res.ok).toBe(false);
    expect(res.errorCode).toBe("SCAN_DAY_NOT_ALLOWED");
  });
});

describe("Geofencing & Coordinate Validation", () => {
  it("rejects missing or out-of-range coordinates", () => {
    expect(validateCoordinates(null, 77.2).valid).toBe(false);
    expect(validateCoordinates(95, 77.2).valid).toBe(false);
    expect(validateCoordinates(28.6, 185).valid).toBe(false);
    expect(validateCoordinates(0, 0).valid).toBe(false);
    expect(validateCoordinates(28.6139, 77.209).valid).toBe(true);
  });

  it("accurately measures 10m, 49m, and 51m geofence boundaries", () => {
    const baseLat = 28.6139;
    const baseLon = 77.209;

    const d10 = haversineDistanceMeters(baseLat, baseLon, baseLat + 0.00009, baseLon);
    expect(d10).toBeGreaterThanOrEqual(9);
    expect(d10).toBeLessThanOrEqual(11);

    const d49 = haversineDistanceMeters(baseLat, baseLon, baseLat + 0.00044, baseLon);
    expect(d49).toBeGreaterThanOrEqual(48);
    expect(d49).toBeLessThanOrEqual(50);

    const d51 = haversineDistanceMeters(baseLat, baseLon, baseLat + 0.00046, baseLon);
    expect(d51).toBeGreaterThan(50);
  });
});

