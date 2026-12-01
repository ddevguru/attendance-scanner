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

  return (
    <AdminShell title="User Management">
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
              <th>Name</th>
              <th>Email</th>
              <th>Phone</th>
              <th>Role</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td>{u.full_name}</td>
                <td>{u.email}</td>
                <td>{u.phone}</td>
                <td>{u.role}</td>
                <td>
                  <span className={`badge ${u.is_active ? "badgeSuccess" : "badgeDanger"}`}>
                    {u.is_active ? "Active" : "Inactive"}
                  </span>
                </td>
                <td>
                  <button
                    type="button"
                    className={`btn ${u.is_active ? "btnDanger" : "btnPrimary"}`}
                    onClick={() => toggleStatus(u)}
                  >
                    {u.is_active ? "Deactivate" : "Activate"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}

