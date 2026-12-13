"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import AdminShell from "@/components/AdminShell";
import { adminFetch } from "@/lib/api";

interface Stats {
  total_users: number;
  active_users: number;
  today_successful_scans: number;
  today_rejected_attempts: number;
  total_locations: number;
  active_qr_sessions: number;
  attendance_percentage: number;
}

interface Charts {
  daily_trends: { date: string; successful: number; rejected: number }[];
  hourly_activity: { hour: string; count: number }[];
  location_distribution: { location: string; scans: number }[];
}

export default function AdminDashboardPage() {
  const router = useRouter();
  const [stats, setStats] = useState<Stats | null>(null);
  const [charts, setCharts] = useState<Charts | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      adminFetch<{ stats: Stats }>("/admin/dashboard/stats"),
      adminFetch<{ charts: Charts }>("/admin/dashboard/charts?days=14"),
    ])
      .then(([s, c]) => {
        setStats(s.stats);
        setCharts(c.charts);
      })
      .catch((err) => {
        if (err.status === 401 || err.status === 403) router.push("/admin/login");
        else setError(err.message);
      });
  }, [router]);

  const cards = stats
    ? [
        { label: "Total Users", value: stats.total_users, icon: "👥", bg: "#eef2ff" },
        { label: "Active Users", value: stats.active_users, icon: "✨", bg: "#f5f3ff" },
        { label: "Today's Scans", value: stats.today_successful_scans, icon: "✅", bg: "#ecfdf5", color: "#047857" },
        { label: "Rejected Today", value: stats.today_rejected_attempts, icon: "⚠️", bg: "#fef2f2", color: "#b91c1c" },
        { label: "Active Locations", value: stats.total_locations, icon: "📍", bg: "#eff6ff" },
        { label: "Live QR Sessions", value: stats.active_qr_sessions, icon: "🔲", bg: "#f0fdf4" },
        { label: "Attendance Rate", value: `${stats.attendance_percentage}%`, icon: "📈", bg: "#eef2ff" },
      ]
    : [];

  return (
    <AdminShell title="Analytics Overview">
      {error && <div className="alertError">{error}</div>}
      {!stats ? (
        <div className="card">Loading real-time statistics...</div>
      ) : (
        <>
          <div className="statsGrid">
            {cards.map((c) => (
              <div key={c.label} className="card statCard">
                <div>
                  <div className="statLabel">{c.label}</div>
                  <div className="statValue" style={c.color ? { color: c.color } : undefined}>
                    {c.value}
                  </div>
                </div>
                <div className="statIcon" style={{ background: c.bg }}>
                  {c.icon}
                </div>
              </div>
            ))}
          </div>

          {charts && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))", gap: "1.15rem" }}>
              <div className="card">
                <h3 style={{ marginBottom: "0.85rem", fontWeight: 700 }}>
                  Daily Scan Trends (14 Days)
                </h3>
                <div style={{ width: "100%", height: 270 }}>
                  <ResponsiveContainer>
                    <LineChart data={charts.daily_trends}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="date" />
                      <YAxis />
                      <Tooltip />
                      <Legend />
                      <Line type="monotone" dataKey="successful" stroke="#10b981" strokeWidth={2.5} />
                      <Line type="monotone" dataKey="rejected" stroke="#ef4444" strokeWidth={2.5} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="card">
                <h3 style={{ marginBottom: "0.85rem", fontWeight: 700 }}>
                  Location-Wise Distribution
                </h3>
                <div style={{ width: "100%", height: 270 }}>
                  <ResponsiveContainer>
                    <BarChart data={charts.location_distribution}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="location" />
                      <YAxis />
                      <Tooltip />
                      <Bar dataKey="scans" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </AdminShell>
  );
}
