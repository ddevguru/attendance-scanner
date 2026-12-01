"use client";

import { useEffect, useState } from "react";
import AdminShell from "@/components/AdminShell";
import { adminFetch } from "@/lib/api";

interface AuditRow {
  id: string;
  actor_email: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  ip_address: string | null;
  created_at: string;
}

export default function AdminAuditLogsPage() {
  const [items, setItems] = useState<AuditRow[]>([]);
  const [err, setErr] = useState("");

  useEffect(() => {
    adminFetch<{ items: AuditRow[] }>("/admin/audit-logs")
      .then((res) => setItems(res.items))
      .catch((e) => setErr(e.message));
  }, []);

  return (
    <AdminShell title="Security Audit Logs (SUPER_ADMIN)">
      {err && <div className="alertError">{err}</div>}
      <div className="card tableWrap">
        <table>
          <thead>
            <tr>
              <th>Timestamp</th>
              <th>Actor</th>
              <th>Action</th>
              <th>Entity</th>
              <th>IP Address</th>
            </tr>
          </thead>
          <tbody>
            {items.map((a) => (
              <tr key={a.id}>
                <td>{new Date(a.created_at).toLocaleString()}</td>
                <td>{a.actor_email || "System"}</td>
                <td>{a.action}</td>
                <td>
                  {a.entity_type} ({a.entity_id || "-"})
                </td>
                <td>{a.ip_address || "-"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}

