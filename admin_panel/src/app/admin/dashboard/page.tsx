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

  return (
    <AdminShell title="Analytics Dashboard">
      {error && <div className="alertError">{error}</div>}
      {!stats ? (
        <div className="card">Loading real-time statistics...</div>
      ) : (
        <>
          <div className="statsGrid">
            <div className="card">
              <div className="statLabel">Total Registered Users</div>
              <div className="statValue">{stats.total_users}</div>
            </div>
            <div className="card">
              <div className="statLabel">Active Users</div>
              <div className="statValue">{stats.active_users}</div>
            </div>
            <div className="card">
              <div className="statLabel">Today&apos;s Successful Scans</div>
              <div className="statValue" style={{ color: "var(--success)" }}>
                {stats.today_successful_scans}
              </div>
            </div>
            <div className="card">
              <div className="statLabel">Today&apos;s Rejected Attempts</div>
              <div className="statValue" style={{ color: "var(--danger)" }}>
                {stats.today_rejected_attempts}
              </div>
            </div>
            <div className="card">
              <div className="statLabel">Active Locations</div>
              <div className="statValue">{stats.total_locations}</div>
            </div>
            <div className="card">
              <div className="statLabel">Active QR Sessions</div>
              <div className="statValue">{stats.active_qr_sessions}</div>
            </div>
            <div className="card">
              <div className="statLabel">Today&apos;s Attendance Rate</div>
              <div className="statValue">{stats.attendance_percentage}%</div>
            </div>
          </div>

          {charts && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))", gap: "1rem" }}>
              <div className="card">
                <h3 style={{ color: "var(--navy)", marginBottom: "0.75rem" }}>
                  Daily Scan Trends (14 Days)
                </h3>
                <div style={{ width: "100%", height: 260 }}>
                  <ResponsiveContainer>
                    <LineChart data={charts.daily_trends}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="date" />
                      <YAxis />
                      <Tooltip />
                      <Legend />
                      <Line type="monotone" dataKey="successful" stroke="#2E8B57" strokeWidth={2} />
                      <Line type="monotone" dataKey="rejected" stroke="#C0392B" strokeWidth={2} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="card">
                <h3 style={{ color: "var(--navy)", marginBottom: "0.75rem" }}>
                  Location-Wise Distribution
                </h3>
                <div style={{ width: "100%", height: 260 }}>
                  <ResponsiveContainer>
                    <BarChart data={charts.location_distribution}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="location" />
                      <YAxis />
                      <Tooltip />
                      <Bar dataKey="scans" fill="#002350" />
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

