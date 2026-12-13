"use client";

import { FormEvent, useEffect, useState } from "react";
import AdminShell from "@/components/AdminShell";
import { adminFetch } from "@/lib/api";

interface ApprovedUser {
  id: string;
  full_name: string;
  area_city_name: string;
  phone: string;
  is_registered: boolean;
  created_at: string;
}

export default function ApprovedUsersPage() {
  const [items, setItems] = useState<ApprovedUser[]>([]);
  const [search, setSearch] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [fullName, setFullName] = useState("");
  const [areaCity, setAreaCity] = useState("");
  const [phone, setPhone] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  async function loadList(q = search) {
    const res = await adminFetch<{ items: ApprovedUser[] }>(
      `/admin/approved-users?search=${encodeURIComponent(q)}`
    );
    setItems(res.items);
  }

  useEffect(() => {
    loadList("").catch((e) => setErr(e.message));
  }, []);

  async function handleExcelUpload(e: FormEvent) {
    e.preventDefault();
    if (!file) return;
    setUploading(true);
    setMsg("");
    setErr("");
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await adminFetch<{ message: string }>("/admin/approved-users/upload", {
        method: "POST",
        body: formData,
      });
      setMsg(res.message);
      setFile(null);
      loadList();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  async function handleManualAdd(e: FormEvent) {
    e.preventDefault();
    setMsg("");
    setErr("");
    try {
      await adminFetch("/admin/approved-users", {
        method: "POST",
        body: JSON.stringify({
          full_name: fullName,
          area_city_name: areaCity,
          phone,
        }),
      });
      setFullName("");
      setAreaCity("");
      setPhone("");
      setMsg("Approved phone number added.");
      loadList();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to add entry");
    }
  }

  async function handleDelete(id: string) {
    await adminFetch(`/admin/approved-users/${id}`, { method: "DELETE" });
    loadList();
  }

  function downloadSampleCsv() {
    const csv =
      "Name,Area City Name,Phone Number\nRahul Sharma,Connaught Place Delhi,9876543210\nPriya Verma,Andheri West Mumbai,9820012345\n";
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "approved_users_template.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <AdminShell title="Approved Users Excel Whitelist">
      {msg && <div className="alertSuccess">{msg}</div>}
      {err && <div className="alertError">{err}</div>}

      <div className="card" style={{ marginBottom: "1.25rem" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.75rem", marginBottom: "0.75rem" }}>
          <div>
            <h2 style={{ color: "var(--navy)", fontSize: "1.1rem" }}>
              Upload Excel (.xlsx) or CSV File
            </h2>
            <p style={{ color: "var(--text-muted)", fontSize: "0.86rem" }}>
              Columns required: <strong>Name</strong>, <strong>Area City Name</strong>, <strong>Phone Number</strong>. Only users whose phone matches this list can register and log in.
            </p>
          </div>
          <button type="button" className="btn btnOutline" onClick={downloadSampleCsv}>
            Download Sample CSV
          </button>
        </div>

        <form onSubmit={handleExcelUpload} style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", alignItems: "center" }}>
          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            className="input"
            style={{ maxWidth: 380 }}
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            required
          />
          <button type="submit" className="btn btnGold" disabled={uploading || !file}>
            {uploading ? "Uploading..." : "Upload & Sync List"}
          </button>
        </form>
      </div>

      <div className="card" style={{ marginBottom: "1.25rem" }}>
        <h3 style={{ color: "var(--navy)", marginBottom: "0.75rem", fontSize: "1rem" }}>
          Or Add Single Approved User
        </h3>
        <form onSubmit={handleManualAdd} className="formGrid" style={{ alignItems: "end" }}>
          <div>
            <label style={{ fontSize: "0.82rem", fontWeight: 600 }}>Full Name</label>
            <input className="input" required value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </div>
          <div>
            <label style={{ fontSize: "0.82rem", fontWeight: 600 }}>Area / City Name</label>
            <input className="input" required value={areaCity} onChange={(e) => setAreaCity(e.target.value)} />
          </div>
          <div>
            <label style={{ fontSize: "0.82rem", fontWeight: 600 }}>Phone Number</label>
            <input className="input" required value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <button type="submit" className="btn btnPrimary">
            Add to Whitelist
          </button>
        </form>
      </div>

      <div className="card">
        <div style={{ display: "flex", gap: "0.75rem", marginBottom: "1rem", flexWrap: "wrap" }}>
          <input
            className="input"
            style={{ maxWidth: 320 }}
            placeholder="Search name, city, or phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <button type="button" className="btn btnPrimary" onClick={() => loadList(search)}>
            Search
          </button>
        </div>
        <div className="tableWrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Area / City</th>
                <th>Phone Number</th>
                <th>Registration Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td style={{ fontWeight: 600 }}>{item.full_name}</td>
                  <td>{item.area_city_name}</td>
                  <td>{item.phone}</td>
                  <td>
                    <span className={`badge ${item.is_registered ? "badgeSuccess" : "badgeWarning"}`}>
                      {item.is_registered ? "Registered" : "Pending Signup"}
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn btnDanger"
                      onClick={() => handleDelete(item.id)}
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
              {items.length === 0 && (
                <tr>
                  <td colSpan={5} style={{ textAlign: "center", color: "var(--text-muted)" }}>
                    No approved users uploaded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AdminShell>
  );
}

