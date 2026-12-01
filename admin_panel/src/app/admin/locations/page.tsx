"use client";

import { FormEvent, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import AdminShell from "@/components/AdminShell";
import { adminFetch } from "@/lib/api";

const MapPicker = dynamic(() => import("@/components/MapPicker"), { ssr: false });

interface LocationItem {
  id: string;
  name: string;
  description: string | null;
  latitude: number;
  longitude: number;
  radius_meters: number;
  gps_accuracy_threshold: number;
  is_active: boolean;
}

export default function AdminLocationsPage() {
  const [locations, setLocations] = useState<LocationItem[]>([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [latitude, setLatitude] = useState(28.6139);
  const [longitude, setLongitude] = useState(77.209);
  const [radiusMeters, setRadiusMeters] = useState(50);
  const [accuracyThreshold, setAccuracyThreshold] = useState(50);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  async function loadLocations() {
    const res = await adminFetch<{ items: LocationItem[] }>("/admin/locations");
    setLocations(res.items);
  }

  useEffect(() => {
    loadLocations().catch((e) => setErr(e.message));
  }, []);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setMsg("");
    setErr("");
    try {
      await adminFetch("/admin/locations", {
        method: "POST",
        body: JSON.stringify({
          name,
          description,
          latitude,
          longitude,
          radius_meters: radiusMeters,
          gps_accuracy_threshold: accuracyThreshold,
        }),
      });
      setName("");
      setDescription("");
      setMsg("Location created with PostGIS geofence.");
      loadLocations();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to create location");
    }
  }

  async function archiveLocation(id: string) {
    await adminFetch(`/admin/locations/${id}`, { method: "DELETE" });
    loadLocations();
  }

  return (
    <AdminShell title="Locations & Geofencing">
      {msg && <div className="alertSuccess">{msg}</div>}
      {err && <div className="alertError">{err}</div>}
      <div className="card" style={{ marginBottom: "1.25rem" }}>
        <h2 style={{ color: "var(--navy)", marginBottom: "0.85rem" }}>Add Authorized Location</h2>
        <form onSubmit={handleCreate} style={{ display: "grid", gap: "0.9rem" }}>
          <div className="formGrid">
            <div>
              <label style={{ fontSize: "0.85rem", fontWeight: 600 }}>Location Name</label>
              <input className="input" required value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div>
              <label style={{ fontSize: "0.85rem", fontWeight: 600 }}>Description</label>
              <input className="input" value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
            <div>
              <label style={{ fontSize: "0.85rem", fontWeight: 600 }}>Latitude</label>
              <input
                type="number"
                step="any"
                className="input"
                required
                value={latitude}
                onChange={(e) => setLatitude(parseFloat(e.target.value) || 0)}
              />
            </div>
            <div>
              <label style={{ fontSize: "0.85rem", fontWeight: 600 }}>Longitude</label>
              <input
                type="number"
                step="any"
                className="input"
                required
                value={longitude}
                onChange={(e) => setLongitude(parseFloat(e.target.value) || 0)}
              />
            </div>
            <div>
              <label style={{ fontSize: "0.85rem", fontWeight: 600 }}>Allowed Radius (m)</label>
              <input
                type="number"
                className="input"
                min={5}
                required
                value={radiusMeters}
                onChange={(e) => setRadiusMeters(parseFloat(e.target.value) || 50)}
              />
            </div>
            <div>
              <label style={{ fontSize: "0.85rem", fontWeight: 600 }}>Max GPS Accuracy (m)</label>
              <input
                type="number"
                className="input"
                min={1}
                required
                value={accuracyThreshold}
                onChange={(e) => setAccuracyThreshold(parseFloat(e.target.value) || 50)}
              />
            </div>
          </div>

          <p style={{ fontSize: "0.85rem", color: "var(--text-muted)" }}>
            Click anywhere on the map to set coordinates and preview the {radiusMeters}m geofence circle:
          </p>
          <MapPicker
            latitude={latitude}
            longitude={longitude}
            radiusMeters={radiusMeters}
            onChange={(lat, lon) => {
              setLatitude(lat);
              setLongitude(lon);
            }}
          />

          <div>
            <button type="submit" className="btn btnPrimary">
              Save Location
            </button>
          </div>
        </form>
      </div>

      <div className="card tableWrap">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Coordinates</th>
              <th>Radius</th>
              <th>GPS Threshold</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {locations.map((loc) => (
              <tr key={loc.id}>
                <td>{loc.name}</td>
                <td>
                  {loc.latitude.toFixed(5)}, {loc.longitude.toFixed(5)}
                </td>
                <td>{loc.radius_meters} m</td>
                <td>{loc.gps_accuracy_threshold} m</td>
                <td>
                  <span className={`badge ${loc.is_active ? "badgeSuccess" : "badgeDanger"}`}>
                    {loc.is_active ? "Active" : "Archived"}
                  </span>
                </td>
                <td>
                  {loc.is_active && (
                    <button
                      type="button"
                      className="btn btnDanger"
                      onClick={() => archiveLocation(loc.id)}
                    >
                      Archive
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

