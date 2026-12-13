"use client";

import { useEffect, useState } from "react";
import AdminShell from "@/components/AdminShell";
import { adminFetch } from "@/lib/api";

interface AttemptRow {
  id: string;
  user_name: string | null;
  user_email: string | null;
  user_phone: string | null;
  location_name: string | null;
  attempted_at: string;
  rejection_code: string;
  rejection_message: string;
  platform: string;
}

export default function AdminScanAttemptsPage() {
  const [items, setItems] = useState<AttemptRow[]>([]);

  useEffect(() => {
    adminFetch<{ items: AttemptRow[] }>("/admin/scan-attempts").then((res) =>
      setItems(res.items)
    );
  }, []);

  return (
    <AdminShell title="Rejected Scan Attempts">
      <div className="card tableWrap">
        <table>
          <thead>
            <tr>
              <th>Time</th>
              <th>User</th>
              <th>Mobile</th>
              <th>Location</th>
              <th>Code</th>
              <th>Reason</th>
              <th>Platform</th>
            </tr>
          </thead>
          <tbody>
            {items.map((a) => (
              <tr key={a.id}>
                <td>{new Date(a.attempted_at).toLocaleString()}</td>
                <td>{a.user_name || a.user_email || "Unauthenticated"}</td>
                <td>{a.user_phone || "-"}</td>
                <td>{a.location_name || "-"}</td>
                <td>
                  <span className="badge badgeDanger">{a.rejection_code}</span>
                </td>
                <td>{a.rejection_message}</td>
                <td>{a.platform}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}
