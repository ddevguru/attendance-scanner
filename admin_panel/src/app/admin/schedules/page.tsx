"use client";

import { FormEvent, useEffect, useState } from "react";
import AdminShell from "@/components/AdminShell";
import { adminFetch } from "@/lib/api";

interface ScheduleItem {
  id: string;
  location_name: string;
  start_time: string;
  end_time: string;
  timezone: string;
  applicable_days: number[];
  is_active: boolean;
}

const WEEKDAYS = [
  { id: 1, short: "Mon", label: "Monday" },
  { id: 2, short: "Tue", label: "Tuesday" },
  { id: 3, short: "Wed", label: "Wednesday" },
  { id: 4, short: "Thu", label: "Thursday" },
  { id: 5, short: "Fri", label: "Friday" },
  { id: 6, short: "Sat", label: "Saturday" },
  { id: 7, short: "Sun", label: "Sunday" },
];

export default function AdminSchedulesPage() {
  const [schedules, setSchedules] = useState<ScheduleItem[]>([]);
  const [locations, setLocations] = useState<{ id: string; name: string }[]>([]);
  const [locationId, setLocationId] = useState("");
  const [startTime, setStartTime] = useState("06:30:00");
  const [endTime, setEndTime] = useState("07:30:00");
  const [timezone, setTimezone] = useState("Asia/Kolkata");
  const [selectedDays, setSelectedDays] = useState<number[]>([1, 2, 3, 4, 5, 6, 7]);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  async function loadAll() {
    const [sRes, lRes] = await Promise.all([
      adminFetch<{ items: ScheduleItem[] }>("/admin/schedules"),
      adminFetch<{ items: { id: string; name: string }[] }>("/admin/locations"),
    ]);
    setSchedules(sRes.items);
    setLocations(lRes.items);
    if (!locationId && lRes.items.length > 0) setLocationId(lRes.items[0].id);
  }

  useEffect(() => {
    loadAll().catch((e) => setErr(e.message));
  }, []);

  function toggleDay(dayId: number) {
    setSelectedDays((prev) =>
      prev.includes(dayId)
        ? prev.filter((d) => d !== dayId)
        : [...prev, dayId].sort((a, b) => a - b)
    );
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setMsg("");
    setErr("");
    if (selectedDays.length === 0) {
      setErr("Please select at least one active day (e.g., Monday, Wednesday, Friday).");
      return;
    }
    try {
      await adminFetch("/admin/schedules", {
        method: "POST",
        body: JSON.stringify({
          location_id: locationId,
          start_time: startTime,
          end_time: endTime,
          timezone,
          applicable_days: selectedDays,
        }),
      });
      setMsg("Schedule created successfully.");
      loadAll();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to create schedule");
    }
  }

  async function deleteSchedule(id: string) {
    await adminFetch(`/admin/schedules/${id}`, { method: "DELETE" });
    loadAll();
  }

  function formatDays(days: number[]) {
    if (!days || days.length === 0) return "None";
    if (days.length === 7) return "Every Day (Mon–Sun)";
    return days
      .slice()
      .sort((a, b) => a - b)
      .map((d) => WEEKDAYS.find((w) => w.id === d)?.short || String(d))
      .join(", ");
  }

  return (
    <AdminShell title="Scanning Schedules">
      {msg && <div className="alertSuccess">{msg}</div>}
      {err && <div className="alertError">{err}</div>}

      <div className="card" style={{ marginBottom: "1.25rem" }}>
        <h2 style={{ color: "var(--navy)", marginBottom: "0.85rem" }}>Create Schedule Window</h2>
        <form onSubmit={handleCreate} style={{ display: "grid", gap: "1rem" }}>
          <div className="formGrid" style={{ alignItems: "end" }}>
            <div>
              <label style={{ fontSize: "0.85rem", fontWeight: 600 }}>Location</label>
              <select className="select" value={locationId} onChange={(e) => setLocationId(e.target.value)}>
                {locations.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label style={{ fontSize: "0.85rem", fontWeight: 600 }}>Start Time (HH:MM:SS)</label>
              <input className="input" value={startTime} onChange={(e) => setStartTime(e.target.value)} required />
            </div>
            <div>
              <label style={{ fontSize: "0.85rem", fontWeight: 600 }}>End Time (HH:MM:SS)</label>
              <input className="input" value={endTime} onChange={(e) => setEndTime(e.target.value)} required />
            </div>
            <div>
              <label style={{ fontSize: "0.85rem", fontWeight: 600 }}>Timezone</label>
              <input className="input" value={timezone} onChange={(e) => setTimezone(e.target.value)} required />
            </div>
          </div>

          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem", marginBottom: "0.5rem" }}>
              <label style={{ fontSize: "0.85rem", fontWeight: 600 }}>
                Active Days for QR Scanning
              </label>
              <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
                <button type="button" className="btn btnOutline" style={{ padding: "0.25rem 0.6rem", fontSize: "0.75rem" }} onClick={() => setSelectedDays([1, 2, 3, 4, 5, 6, 7])}>
                  All Days
                </button>
                <button type="button" className="btn btnOutline" style={{ padding: "0.25rem 0.6rem", fontSize: "0.75rem" }} onClick={() => setSelectedDays([1, 3, 5])}>
                  Mon / Wed / Fri
                </button>
                <button type="button" className="btn btnOutline" style={{ padding: "0.25rem 0.6rem", fontSize: "0.75rem" }} onClick={() => setSelectedDays([1, 2, 3, 4, 5])}>
                  Mon–Fri
                </button>
                <button type="button" className="btn btnOutline" style={{ padding: "0.25rem 0.6rem", fontSize: "0.75rem" }} onClick={() => setSelectedDays([6, 7])}>
                  Weekends
                </button>
              </div>
            </div>
            <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
              {WEEKDAYS.map((day) => {
                const active = selectedDays.includes(day.id);
                return (
                  <button
                    key={day.id}
                    type="button"
                    onClick={() => toggleDay(day.id)}
                    style={{
                      padding: "0.5rem 0.9rem",
                      borderRadius: 10,
                      border: active ? "2px solid var(--primary)" : "1px solid var(--border)",
                      background: active ? "var(--primary)" : "#FFFFFF",
                      color: active ? "#FFFFFF" : "var(--text)",
                      fontWeight: 700,
                      fontSize: "0.84rem",
                      cursor: "pointer",
                    }}
                  >
                    {day.short}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <button type="submit" className="btn btnPrimary">Add Schedule</button>
          </div>
        </form>
      </div>

      <div className="card tableWrap">
        <table>
          <thead>
            <tr>
              <th>Location</th>
              <th>Window</th>
              <th>Timezone</th>
              <th>Active Days</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {schedules.map((s) => (
              <tr key={s.id}>
                <td style={{ fontWeight: 600 }}>{s.location_name}</td>
                <td>{s.start_time} &ndash; {s.end_time}</td>
                <td>{s.timezone}</td>
                <td>{formatDays(s.applicable_days)}</td>
                <td>
                  <span className={`badge ${s.is_active ? "badgeSuccess" : "badgeDanger"}`}>
                    {s.is_active ? "Active" : "Inactive"}
                  </span>
                </td>
                <td>
                  <button type="button" className="btn btnDanger" onClick={() => deleteSchedule(s.id)}>
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}
