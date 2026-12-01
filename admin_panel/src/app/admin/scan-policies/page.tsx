"use client";

import { FormEvent, useEffect, useState } from "react";
import AdminShell from "@/components/AdminShell";
import { adminFetch } from "@/lib/api";

interface PolicyItem {
  id: string;
  location_name: string;
  frequency_type: string;
  max_scans: number;
  period_type: string;
  minimum_interval_seconds: number;
  is_active: boolean;
}

export default function AdminScanPoliciesPage() {
  const [policies, setPolicies] = useState<PolicyItem[]>([]);
  const [frequencyType, setFrequencyType] = useState("ONCE_PER_DAY");
  const [maxScans, setMaxScans] = useState(1);
  const [periodType, setPeriodType] = useState("DAY");
  const [minInterval, setMinInterval] = useState(0);

  async function loadPolicies() {
    const res = await adminFetch<{ items: PolicyItem[] }>("/admin/scan-policies");
    setPolicies(res.items);
  }

  useEffect(() => {
    loadPolicies();
  }, []);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    await adminFetch("/admin/scan-policies", {
      method: "POST",
      body: JSON.stringify({
        frequency_type: frequencyType,
        max_scans: maxScans,
        period_type: periodType,
        minimum_interval_seconds: minInterval,
      }),
    });
    loadPolicies();
  }

  return (
    <AdminShell title="Scan Frequency Policies">
      <div className="card" style={{ marginBottom: "1.25rem" }}>
        <h2 style={{ color: "var(--navy)", marginBottom: "0.85rem" }}>Create Frequency Policy</h2>
        <form onSubmit={handleCreate} className="formGrid" style={{ alignItems: "end" }}>
          <div>
            <label style={{ fontSize: "0.85rem", fontWeight: 600 }}>Frequency Type</label>
            <select className="select" value={frequencyType} onChange={(e) => setFrequencyType(e.target.value)}>
              <option value="ONCE_PER_DAY">ONCE_PER_DAY</option>
              <option value="MULTIPLE_PER_DAY">MULTIPLE_PER_DAY</option>
              <option value="ONCE_PER_SESSION">ONCE_PER_SESSION</option>
              <option value="CUSTOM">CUSTOM</option>
            </select>
          </div>
          <div>
            <label style={{ fontSize: "0.85rem", fontWeight: 600 }}>Max Scans</label>
            <input
              type="number"
              min={1}
              className="input"
              value={maxScans}
              onChange={(e) => setMaxScans(parseInt(e.target.value, 10) || 1)}
            />
          </div>
          <div>
            <label style={{ fontSize: "0.85rem", fontWeight: 600 }}>Period Type</label>
            <select className="select" value={periodType} onChange={(e) => setPeriodType(e.target.value)}>
              <option value="DAY">DAY</option>
              <option value="SESSION">SESSION</option>
              <option value="WEEK">WEEK</option>
              <option value="MONTH">MONTH</option>
            </select>
          </div>
          <div>
            <label style={{ fontSize: "0.85rem", fontWeight: 600 }}>Min Interval (sec)</label>
            <input
              type="number"
              min={0}
              className="input"
              value={minInterval}
              onChange={(e) => setMinInterval(parseInt(e.target.value, 10) || 0)}
            />
          </div>
          <button type="submit" className="btn btnPrimary">Save Policy</button>
        </form>
      </div>

      <div className="card tableWrap">
        <table>
          <thead>
            <tr>
              <th>Scope</th>
              <th>Frequency</th>
              <th>Max Scans</th>
              <th>Period</th>
              <th>Min Interval</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {policies.map((p) => (
              <tr key={p.id}>
                <td>{p.location_name}</td>
                <td>{p.frequency_type}</td>
                <td>{p.max_scans}</td>
                <td>{p.period_type}</td>
                <td>{p.minimum_interval_seconds}s</td>
                <td>
                  <span className={`badge ${p.is_active ? "badgeSuccess" : "badgeDanger"}`}>
                    {p.is_active ? "Active" : "Inactive"}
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

