"use client";

import { FormEvent, useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import AdminShell from "@/components/AdminShell";
import { adminFetch } from "@/lib/api";

interface QRItem {
  id: string;
  name: string;
  qr_type: "STATIC" | "DYNAMIC";
  location_id: string;
  location_name: string;
  is_active: boolean;
  qr_payload?: string;
  sessions: { id: string; is_active: boolean; rotation_interval_seconds: number }[];
}

export default function AdminQRCodesPage() {
  const [qrs, setQrs] = useState<QRItem[]>([]);
  const [locations, setLocations] = useState<{ id: string; name: string }[]>([]);
  const [name, setName] = useState("");
  const [locationId, setLocationId] = useState("");
  const [qrType, setQrType] = useState<"STATIC" | "DYNAMIC">("DYNAMIC");
  const [livePayload, setLivePayload] = useState("");
  const [liveSessionId, setLiveSessionId] = useState("");
  const [ttl, setTtl] = useState(0);
  const [err, setErr] = useState("");

  async function loadAll() {
    const [qrRes, locRes] = await Promise.all([
      adminFetch<{ items: QRItem[] }>("/admin/qr"),
      adminFetch<{ items: { id: string; name: string }[] }>("/admin/locations?include_inactive=false"),
    ]);
    setQrs(qrRes.items);
    setLocations(locRes.items);
    if (!locationId && locRes.items.length > 0) setLocationId(locRes.items[0].id);
  }

  useEffect(() => {
    loadAll().catch((e) => setErr(e.message));
  }, []);

  useEffect(() => {
    if (!liveSessionId) return;
    let active = true;

    const fetchToken = async () => {
      try {
        const res = await adminFetch<{ qr_payload: string; ttl_seconds: number }>(
          `/admin/qr/sessions/${liveSessionId}/token`
        );
        if (active) {
          setLivePayload(res.qr_payload);
          setTtl(res.ttl_seconds);
        }
      } catch (e) {
        if (active) setErr(e instanceof Error ? e.message : "Failed to load dynamic token");
      }
    };

    fetchToken();
    const timer = setInterval(() => {
      setTtl((prev) => {
        if (prev <= 1) {
          fetchToken();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [liveSessionId]);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setErr("");
    try {
      const res = await adminFetch<{ qr_code: QRItem }>("/admin/qr", {
        method: "POST",
        body: JSON.stringify({ name, location_id: locationId, qr_type: qrType }),
      });
      if (qrType === "DYNAMIC") {
        const now = new Date();
        const end = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
        await adminFetch(`/admin/qr/${res.qr_code.id}/sessions`, {
          method: "POST",
          body: JSON.stringify({
            session_start: now.toISOString(),
            session_end: end.toISOString(),
            timezone: "Asia/Kolkata",
            rotation_interval_seconds: 20,
          }),
        });
      }
      setName("");
      loadAll();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to create QR code");
    }
  }

  return (
    <AdminShell title="QR Codes & Dynamic Sessions">
      {err && <div className="alertError">{err}</div>}
      <div className="card" style={{ marginBottom: "1.25rem" }}>
        <h2 style={{ color: "var(--navy)", marginBottom: "0.85rem" }}>Generate QR Code</h2>
        <form onSubmit={handleCreate} className="formGrid" style={{ alignItems: "end" }}>
          <div>
            <label style={{ fontSize: "0.85rem", fontWeight: 600 }}>QR Label</label>
            <input className="input" required value={name} onChange={(e) => setName(e.target.value)} />
          </div>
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
            <label style={{ fontSize: "0.85rem", fontWeight: 600 }}>Mode</label>
            <select className="select" value={qrType} onChange={(e) => setQrType(e.target.value as "STATIC" | "DYNAMIC")}>
              <option value="DYNAMIC">DYNAMIC (Auto-rotating 20s)</option>
              <option value="STATIC">STATIC (Opaque ID)</option>
            </select>
          </div>
          <button type="submit" className="btn btnPrimary">
            Create QR Code
          </button>
        </form>
      </div>

      {livePayload && (
        <div className="card" style={{ marginBottom: "1.25rem", textAlign: "center" }}>
          <h3 style={{ color: "var(--navy)", marginBottom: "0.5rem" }}>
            {liveSessionId ? `Live Dynamic QR (Rotates in ${ttl}s)` : "Static QR Code"}
          </h3>
          <div style={{ display: "inline-block", padding: "1rem", background: "#fff", borderRadius: 8, border: "1px solid var(--border)" }}>
            <QRCodeSVG value={livePayload} size={220} />
          </div>
          <p style={{ marginTop: "0.65rem", fontSize: "0.82rem", color: "var(--text-muted)", wordBreak: "break-all" }}>
            {livePayload}
          </p>
        </div>
      )}

      <div className="card tableWrap">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Location</th>
              <th>Type</th>
              <th>Status</th>
              <th>Display</th>
            </tr>
          </thead>
          <tbody>
            {qrs.map((q) => (
              <tr key={q.id}>
                <td>{q.name}</td>
                <td>{q.location_name}</td>
                <td>{q.qr_type}</td>
                <td>
                  <span className={`badge ${q.is_active ? "badgeSuccess" : "badgeDanger"}`}>
                    {q.is_active ? "Active" : "Inactive"}
                  </span>
                </td>
                <td>
                  {q.qr_type === "STATIC" && q.qr_payload && (
                    <button
                      type="button"
                      className="btn btnOutline"
                      onClick={() => {
                        setLiveSessionId("");
                        setLivePayload(q.qr_payload || "");
                      }}
                    >
                      Show Static QR
                    </button>
                  )}
                  {q.qr_type === "DYNAMIC" && q.sessions.length > 0 && (
                    <button
                      type="button"
                      className="btn btnGold"
                      onClick={() => setLiveSessionId(q.sessions[0].id)}
                    >
                      Launch Live Rotating QR
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}

