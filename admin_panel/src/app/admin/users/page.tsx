"use client";

import { useEffect, useState } from "react";
import AdminShell from "@/components/AdminShell";
import { adminFetch } from "@/lib/api";

interface UserItem {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  role: string;
  is_active: boolean;
  email_verified: boolean;
  profile_photo?: string | null;
  area_city_name?: string | null;
  created_at: string;
}

export default function AdminUsersPage() {
  const [users, setUsers] = useState<UserItem[]>([]);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");

  async function loadUsers(q = search) {
    try {
      const res = await adminFetch<{ items: UserItem[] }>(
        `/admin/users?search=${encodeURIComponent(q)}`
      );
      setUsers(res.items);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load users");
    }
  }

  useEffect(() => {
    loadUsers("");
  }, []);

  async function toggleStatus(u: UserItem) {
    await adminFetch(`/admin/users/${u.id}/status`, {
      method: "PUT",
      body: JSON.stringify({ is_active: !u.is_active }),
    });
    loadUsers();
  }

  async function deleteUser(u: UserItem) {
    if (!window.confirm(`Delete account for ${u.full_name} (${u.email})? This cannot be undone.`)) {
      return;
    }
    try {
      await adminFetch(`/admin/users/${u.id}`, { method: "DELETE" });
      loadUsers();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to delete user");
    }
  }

  return (
    <AdminShell title="Registered Users">
      {error && <div className="alertError">{error}</div>}
      <div className="card" style={{ marginBottom: "1rem", display: "flex", gap: "0.75rem" }}>
        <input
          className="input"
          placeholder="Search by name or email..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <button type="button" className="btn btnPrimary" onClick={() => loadUsers(search)}>
          Search
        </button>
      </div>
      <div className="card tableWrap">
        <table>
          <thead>
            <tr>
              <th>User</th>
              <th>Email</th>
              <th>Phone</th>
              <th>Area / City</th>
              <th>Role</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.65rem" }}>
                    {u.profile_photo ? (
                      <img src={u.profile_photo} alt={u.full_name} className="avatarImg" />
                    ) : (
                      <span className="avatarFallback">
                        {u.full_name.slice(0, 1).toUpperCase()}
                      </span>
                    )}
                    <span style={{ fontWeight: 600 }}>{u.full_name}</span>
                  </div>
                </td>
                <td>{u.email}</td>
                <td>{u.phone}</td>
                <td>{u.area_city_name || "-"}</td>
                <td>{u.role}</td>
                <td>
                  <span className={`badge ${u.is_active ? "badgeSuccess" : "badgeDanger"}`}>
                    {u.is_active ? "Active" : "Inactive"}
                  </span>
                </td>
                <td>
                  <div style={{ display: "flex", gap: "0.5rem" }}>
                    <button
                      type="button"
                      className={`btn ${u.is_active ? "btnOutline" : "btnPrimary"}`}
                      onClick={() => toggleStatus(u)}
                    >
                      {u.is_active ? "Deactivate" : "Activate"}
                    </button>
                    <button
                      type="button"
                      className="btn btnDanger"
                      onClick={() => deleteUser(u)}
                    >
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}
