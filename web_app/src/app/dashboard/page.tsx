"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Navbar from "@/components/Navbar";
import { apiFetch } from "@/lib/api";

interface ScanItem {
  scan_id: string;
  scanned_at: string;
  location_name: string;
  distance_meters: number;
  platform: string;
  status: string;
}

interface DashboardData {
  user: {
    id: string;
    full_name: string;
    email: string;
    phone: string;
    role: string;
    profile_photo?: string | null;
    area_city_name?: string | null;
  };
  today_status: {
    completed: boolean;
    scans_today: number;
    scanning_open: boolean;
    availability_code: string;
    availability_message: string;
  };
  stats: {
    total_successful_scans: number;
    last_successful_scan: ScanItem | null;
  };
  recent_scans: ScanItem[];
}

export default function DashboardPage() {
  const router = useRouter();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [geoStatus, setGeoStatus] = useState("Checking location permission...");

  useEffect(() => {
    apiFetch<DashboardData>("/users/dashboard")
      .then(setData)
      .catch((err) => {
        if (err.status === 401) router.push("/login");
        else setError(err.message || "Failed to load dashboard");
      })
      .finally(() => setLoading(false));

    if (typeof navigator !== "undefined" && navigator.permissions) {
      navigator.permissions
        .query({ name: "geolocation" as PermissionName })
        .then((res) => {
          if (res.state === "granted") setGeoStatus("Location permission granted");
          else if (res.state === "denied") setGeoStatus("Location permission is required (currently denied)");
          else setGeoStatus("Location permission will be requested when scanning");
        })
        .catch(() => setGeoStatus("Location permission status unavailable"));
    }
  }, [router]);

  return (
    <>
      <Navbar />
      <main className="container">
        {loading && <div className="card">Loading dashboard...</div>}
        {error && <div className="alert alertError">{error}</div>}
        {data && (
          <>
            <div className="heroCard">
              <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
                {data.user.profile_photo ? (
                  <img
                    src={data.user.profile_photo}
                    alt={data.user.full_name}
                    className="avatarRing"
                  />
                ) : (
                  <div className="avatarInitials">
                    {data.user.full_name.slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div>
                  <h1 style={{ fontSize: "1.45rem", fontWeight: 800 }}>
                    Welcome, {data.user.full_name}
                  </h1>
                  <p style={{ color: "#d5e2f7", fontSize: "0.9rem" }}>
                    {data.user.email} &bull; {data.user.phone}
                    {data.user.area_city_name ? ` • ${data.user.area_city_name}` : ""}
                  </p>
                </div>
              </div>
              <Link href="/scan" className="btn btnGold">
                Scan QR Code
              </Link>
            </div>

            <div
              className={`alert ${
                data.today_status.completed
                  ? "alertSuccess"
                  : data.today_status.scanning_open
                  ? "alertSuccess"
                  : "alertWarning"
              }`}
            >
              <strong>Scanning Status:</strong> {data.today_status.availability_message} &bull;{" "}
              <span>{geoStatus}</span>
            </div>

            <div className="grid" style={{ marginBottom: "1.25rem" }}>
              <div className="card" style={{ borderTop: "3px solid var(--navy)" }}>
                <div style={{ color: "var(--text-muted)", fontSize: "0.82rem", fontWeight: 700 }}>
                  TODAY&apos;S STATUS
                </div>
                <div
                  style={{
                    fontSize: "1.55rem",
                    fontWeight: 800,
                    marginTop: "0.3rem",
                    color: data.today_status.completed ? "var(--success)" : "var(--navy)",
                  }}
                >
                  {data.today_status.completed ? "Completed" : "Pending"}
                </div>
              </div>
              <div className="card" style={{ borderTop: "3px solid var(--gold)" }}>
                <div style={{ color: "var(--text-muted)", fontSize: "0.82rem", fontWeight: 700 }}>
                  TOTAL SUCCESSFUL SCANS
                </div>
                <div style={{ fontSize: "1.55rem", fontWeight: 800, marginTop: "0.3rem", color: "var(--navy)" }}>
                  {data.stats.total_successful_scans}
                </div>
              </div>
              <div className="card" style={{ borderTop: "3px solid var(--success)" }}>
                <div style={{ color: "var(--text-muted)", fontSize: "0.82rem", fontWeight: 700 }}>
                  LAST SUCCESSFUL SCAN
                </div>
                <div style={{ fontSize: "0.95rem", fontWeight: 600, marginTop: "0.45rem" }}>
                  {data.stats.last_successful_scan
                    ? `${data.stats.last_successful_scan.location_name} (${new Date(
                        data.stats.last_successful_scan.scanned_at
                      ).toLocaleString()})`
                    : "No scans yet"}
                </div>
              </div>
            </div>

            <div className="card">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.85rem" }}>
                <h2 style={{ color: "var(--navy)", fontSize: "1.15rem" }}>Recent Scan History</h2>
                <Link href="/scan/history" style={{ fontSize: "0.88rem", fontWeight: 600 }}>
                  View All &rarr;
                </Link>
              </div>
              {data.recent_scans.length === 0 ? (
                <p style={{ color: "var(--text-muted)" }}>No scan records found.</p>
              ) : (
                <div className="tableWrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Location</th>
                        <th>Date &amp; Time</th>
                        <th>Distance</th>
                        <th>Platform</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.recent_scans.map((s) => (
                        <tr key={s.scan_id}>
                          <td style={{ fontWeight: 600 }}>{s.location_name}</td>
                          <td>{new Date(s.scanned_at).toLocaleString()}</td>
                          <td>{s.distance_meters} m</td>
                          <td>{s.platform}</td>
                          <td>
                            <span className="badge badgeSuccess">{s.status}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </main>
    </>
  );
}
