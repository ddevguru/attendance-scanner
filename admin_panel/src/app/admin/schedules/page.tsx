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

export default function AdminSchedulesPage() {
  const [schedules, setSchedules] = useState<ScheduleItem[]>([]);
  const [locations, setLocations] = useState<{ id: string; name: string }[]>([]);
  const [locationId, setLocationId] = useState("");
  const [startTime, setStartTime] = useState("06:30:00");
  const [endTime, setEndTime] = useState("07:30:00");
  const [timezone, setTimezone] = useState("Asia/Kolkata");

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
    loadAll();
  }, []);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    await adminFetch("/admin/schedules", {
      method: "POST",
      body: JSON.stringify({
        location_id: locationId,
        start_time: startTime,
        end_time: endTime,
        timezone,
        applicable_days: [1, 2, 3, 4, 5, 6, 7],
      }),
    });
    loadAll();
  }

  return (
    <AdminShell title="Scanning Schedules">
      <div className="card" style={{ marginBottom: "1.25rem" }}>
        <h2 style={{ color: "var(--navy)", marginBottom: "0.85rem" }}>Create Schedule Window</h2>
        <form onSubmit={handleCreate} className="formGrid" style={{ alignItems: "end" }}>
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
          <button type="submit" className="btn btnPrimary">Add Schedule</button>
        </form>
      </div>

      <div className="card tableWrap">
        <table>
          <thead>
            <tr>
              <th>Location</th>
              <th>Window</th>
              <th>Timezone</th>
              <th>Days</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {schedules.map((s) => (
              <tr key={s.id}>
                <td>{s.location_name}</td>
                <td>{s.start_time} &ndash; {s.end_time}</td>
                <td>{s.timezone}</td>
                <td>{s.applicable_days.join(", ")}</td>
                <td>
                  <span className={`badge ${s.is_active ? "badgeSuccess" : "badgeDanger"}`}>
                    {s.is_active ? "Active" : "Inactive"}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}

