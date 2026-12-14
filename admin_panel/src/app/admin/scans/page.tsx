"use client";

import { useEffect, useState } from "react";
import AdminShell from "@/components/AdminShell";
import { adminFetch, getExportUrl } from "@/lib/api";

interface ScanRow {
  scan_id: string;
  user_name: string;
  user_email: string;
  user_phone: string;
  location_name: string;
  qr_code_name: string;
  scanned_at: string;
  latitude: number;
  longitude: number;
  gps_accuracy: number;
  distance_meters: number;
  platform: string;
  status: string;
}

export default function AdminScansPage() {
  const [items, setItems] = useState<ScanRow[]>([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);

  async function loadScans(p = page, q = search) {
    const res = await adminFetch<{ items: ScanRow[]; pagination: { pages: number } }>(
      `/admin/scans?page=${p}&per_page=20&search=${encodeURIComponent(q)}`
    );
    setItems(res.items);
    setPages(res.pagination.pages || 1);
  }

  useEffect(() => {
    loadScans(page, search);
  }, [page]);

  return (
    <AdminShell title="Scan Records & Exports">
      <div className="card" style={{ marginBottom: "1rem", display: "flex", gap: "0.75rem", flexWrap: "wrap", alignItems: "center" }}>
        <input
          className="input"
          style={{ maxWidth: 320 }}
          placeholder="Search user name or email..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <button type="button" className="btn btnPrimary" onClick={() => loadScans(1, search)}>
          Filter
        </button>
        <div style={{ marginLeft: "auto", display: "flex", gap: "0.5rem" }}>
          <a href={getExportUrl("csv", { search })} className="btn btnOutline" target="_blank" rel="noreferrer">
            Export CSV
          </a>
          <a href={getExportUrl("xlsx", { search })} className="btn btnOutline" target="_blank" rel="noreferrer">
            Export Excel
          </a>
          <a href={getExportUrl("pdf", { search })} className="btn btnGold" target="_blank" rel="noreferrer">
            Export PDF
          </a>
          <a
            href={`${process.env.NEXT_PUBLIC_API_URL || "/api/v1"}/admin/reports/export-approved`}
            className="btn btnPrimary"
            target="_blank"
            rel="noreferrer"
          >
            Approved Excel
          </a>
          <a
            href={`${process.env.NEXT_PUBLIC_API_URL || "/api/v1"}/admin/reports/export-rejected`}
            className="btn btnDanger"
            target="_blank"
            rel="noreferrer"
          >
            Rejected Excel
          </a>
        </div>
      </div>

      <div className="card tableWrap">
        <table>
          <thead>
            <tr>
              <th>User</th>
              <th>Email</th>
              <th>Mobile</th>
              <th>Location</th>
              <th>QR Code</th>
              <th>Timestamp</th>
              <th>Distance</th>
              <th>Accuracy</th>
              <th>Platform</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {items.map((r) => (
              <tr key={r.scan_id}>
                <td>{r.user_name}</td>
                <td>{r.user_email}</td>
                <td>{r.user_phone || "-"}</td>
                <td>{r.location_name}</td>
                <td>{r.qr_code_name}</td>
                <td>{new Date(r.scanned_at).toLocaleString()}</td>
                <td>{r.distance_meters} m</td>
                <td>&plusmn;{r.gps_accuracy} m</td>
                <td>{r.platform}</td>
                <td>
                  <span className="badge badgeSuccess">{r.status}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div style={{ display: "flex", gap: "0.5rem", marginTop: "1rem", justifyContent: "flex-end" }}>
        <button type="button" className="btn btnOutline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
          Previous
        </button>
        <span style={{ alignSelf: "center" }}>
          Page {page} of {pages}
        </span>
        <button type="button" className="btn btnOutline" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>
          Next
        </button>
      </div>
    </AdminShell>
  );
}

