"use client";

import { useEffect, useState } from "react";
import Navbar from "@/components/Navbar";
import { apiFetch } from "@/lib/api";

interface ScanHistoryItem {
  scan_id: string;
  scanned_at: string;
  location_name: string;
  distance_meters: number;
  gps_accuracy: number;
  platform: string;
  status: string;
}

export default function ScanHistoryPage() {
  const [items, setItems] = useState<ScanHistoryItem[]>([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiFetch<{ items: ScanHistoryItem[]; pagination: { pages: number } }>(
      `/users/scan-history?page=${page}&per_page=15`
    )
      .then((res) => {
        setItems(res.items);
        setPages(res.pagination.pages || 1);
      })
      .finally(() => setLoading(false));
  }, [page]);

  return (
    <>
      <Navbar />
      <main className="container">
        <div className="card">
          <h1 style={{ color: "var(--navy)", marginBottom: "1rem" }}>My Scan History</h1>
          {loading ? (
            <p>Loading scan history...</p>
          ) : items.length === 0 ? (
            <p style={{ color: "var(--text-muted)" }}>No scans recorded yet.</p>
          ) : (
            <div className="tableWrap">
              <table>
                <thead>
                  <tr>
                    <th>Location</th>
                    <th>Scanned At</th>
                    <th>Distance</th>
                    <th>GPS Accuracy</th>
                    <th>Platform</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr key={item.scan_id}>
                      <td>{item.location_name}</td>
                      <td>{new Date(item.scanned_at).toLocaleString()}</td>
                      <td>{item.distance_meters} m</td>
                      <td>&plusmn;{item.gps_accuracy} m</td>
                      <td>{item.platform}</td>
                      <td>
                        <span className="badge badgeSuccess">{item.status}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div style={{ display: "flex", gap: "0.5rem", marginTop: "1rem", justifyContent: "flex-end" }}>
            <button type="button" className="btn btnOutline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              Previous
            </button>
            <span style={{ alignSelf: "center", fontSize: "0.9rem" }}>
              Page {page} of {pages}
            </span>
            <button type="button" className="btn btnOutline" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>
              Next
            </button>
          </div>
        </div>
      </main>
    </>
  );
}

