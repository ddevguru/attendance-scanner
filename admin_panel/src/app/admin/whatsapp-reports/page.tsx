"use client";

import { FormEvent, useEffect, useState } from "react";
import AdminShell from "@/components/AdminShell";
import { adminFetch } from "@/lib/api";

interface Recipient {
  id: string;
  label: string;
  recipient_type: "USER" | "GROUP";
  target_id: string;
  is_active: boolean;
}

interface DeliveryLog {
  id: string;
  report_date: string;
  target_id: string;
  recipient_type: string;
  status: string;
  provider_response: string;
  sent_at: string;
}

export default function WhatsAppReportsPage() {
  const [isEnabled, setIsEnabled] = useState(false);
  const [provider, setProvider] = useState<"GATEWAY_WEBHOOK" | "META_CLOUD">("GATEWAY_WEBHOOK");
  const [apiUrl, setApiUrl] = useState("");
  const [phoneNumberId, setPhoneNumberId] = useState("");
  const [apiToken, setApiToken] = useState("");
  const [hasToken, setHasToken] = useState(false);
  const [sendTime, setSendTime] = useState("07:16:00");
  const [timezone, setTimezone] = useState("Asia/Kolkata");
  const [lastSentDate, setLastSentDate] = useState<string | null>(null);

  const [recipients, setRecipients] = useState<Recipient[]>([]);
  const [logs, setLogs] = useState<DeliveryLog[]>([]);

  const [label, setLabel] = useState("");
  const [recType, setRecType] = useState<"USER" | "GROUP">("USER");
  const [targetId, setTargetId] = useState("");

  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [sending, setSending] = useState(false);

  async function loadAll() {
    const [sRes, rRes, lRes] = await Promise.all([
      adminFetch<{
        settings: {
          is_enabled: boolean;
          provider: "GATEWAY_WEBHOOK" | "META_CLOUD";
          api_url: string | null;
          phone_number_id: string | null;
          has_token: boolean;
          send_time: string;
          timezone: string;
          last_sent_date: string | null;
        };
      }>("/admin/whatsapp/settings"),
      adminFetch<{ items: Recipient[] }>("/admin/whatsapp/recipients"),
      adminFetch<{ items: DeliveryLog[] }>("/admin/whatsapp/logs"),
    ]);

    setIsEnabled(sRes.settings.is_enabled);
    setProvider(sRes.settings.provider);
    setApiUrl(sRes.settings.api_url || "");
    setPhoneNumberId(sRes.settings.phone_number_id || "");
    setHasToken(sRes.settings.has_token);
    setSendTime(sRes.settings.send_time);
    setTimezone(sRes.settings.timezone);
    setLastSentDate(sRes.settings.last_sent_date);

    setRecipients(rRes.items);
    setLogs(lRes.items);
  }

  useEffect(() => {
    loadAll().catch((e) => setErr(e.message));
  }, []);

  async function saveSettings(e: FormEvent) {
    e.preventDefault();
    setMsg("");
    setErr("");
    try {
      await adminFetch("/admin/whatsapp/settings", {
        method: "PUT",
        body: JSON.stringify({
          is_enabled: isEnabled,
          provider,
          api_url: apiUrl || null,
          phone_number_id: phoneNumberId || null,
          api_token: apiToken || null,
          send_time: sendTime,
          timezone,
        }),
      });
      setApiToken("");
      setMsg("WhatsApp auto-report settings saved.");
      loadAll();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to save settings");
    }
  }

  async function addRecipient(e: FormEvent) {
    e.preventDefault();
    setMsg("");
    setErr("");
    try {
      await adminFetch("/admin/whatsapp/recipients", {
        method: "POST",
        body: JSON.stringify({ label, recipient_type: recType, target_id: targetId }),
      });
      setLabel("");
      setTargetId("");
      setMsg("WhatsApp recipient added.");
      loadAll();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to add recipient");
    }
  }

  async function deleteRecipient(id: string) {
    await adminFetch(`/admin/whatsapp/recipients/${id}`, { method: "DELETE" });
    loadAll();
  }

  async function sendNow() {
    setSending(true);
    setMsg("");
    setErr("");
    try {
      const res = await adminFetch<{ message: string }>("/admin/whatsapp/send-now", {
        method: "POST",
        body: JSON.stringify({}),
      });
      setMsg(res.message);
      loadAll();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to send report");
    } finally {
      setSending(false);
    }
  }

  return (
    <AdminShell title="WhatsApp Auto-Reports">
      {msg && <div className="alertSuccess">{msg}</div>}
      {err && <div className="alertError">{err}</div>}

      <div className="card" style={{ marginBottom: "1.25rem" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.75rem", marginBottom: "1rem" }}>
          <div>
            <h2 style={{ fontSize: "1.1rem", fontWeight: 700 }}>
              Automatic Combined Excel Delivery (Approved + Rejected Scans)
            </h2>
            <p style={{ color: "var(--text-muted)", fontSize: "0.86rem" }}>
              Automatically generates the daily Excel (with Mobile Numbers &amp; Rejection Reasons) and sends it at the scheduled time. Last sent: <strong>{lastSentDate || "Never"}</strong>
            </p>
          </div>
          <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap" }}>
            <a
              href={`${process.env.NEXT_PUBLIC_API_URL || "/api/v1"}/admin/reports/export-combined`}
              className="btn btnOutline"
              target="_blank"
              rel="noreferrer"
            >
              Download Combined Excel
            </a>
            <button type="button" className="btn btnPrimary" onClick={sendNow} disabled={sending}>
              {sending ? "Sending..." : "Send Report Now"}
            </button>
          </div>
        </div>

        <form onSubmit={saveSettings} style={{ display: "grid", gap: "1rem" }}>
          <div className="formGrid">
            <div>
              <label style={{ fontSize: "0.84rem", fontWeight: 600 }}>Auto-Send Enabled</label>
              <select
                className="select"
                value={isEnabled ? "true" : "false"}
                onChange={(e) => setIsEnabled(e.target.value === "true")}
              >
                <option value="true">Enabled (Automatic Daily)</option>
                <option value="false">Disabled (Manual Only)</option>
              </select>
            </div>
            <div>
              <label style={{ fontSize: "0.84rem", fontWeight: 600 }}>Provider Mode</label>
              <select
                className="select"
                value={provider}
                onChange={(e) => setProvider(e.target.value as "GATEWAY_WEBHOOK" | "META_CLOUD")}
              >
                <option value="GATEWAY_WEBHOOK">WhatsApp Gateway / Webhook (Users &amp; Groups)</option>
                <option value="META_CLOUD">Meta WhatsApp Cloud API (Numbers Only)</option>
              </select>
            </div>
            <div>
              <label style={{ fontSize: "0.84rem", fontWeight: 600 }}>Daily Send Time (HH:MM:SS)</label>
              <input className="input" value={sendTime} onChange={(e) => setSendTime(e.target.value)} required />
            </div>
            <div>
              <label style={{ fontSize: "0.84rem", fontWeight: 600 }}>Timezone</label>
              <input className="input" value={timezone} onChange={(e) => setTimezone(e.target.value)} required />
            </div>
            {provider === "GATEWAY_WEBHOOK" ? (
              <div>
                <label style={{ fontSize: "0.84rem", fontWeight: 600 }}>Gateway / Webhook URL</label>
                <input
                  className="input"
                  placeholder="https://your-whatsapp-gateway.com/send-document"
                  value={apiUrl}
                  onChange={(e) => setApiUrl(e.target.value)}
                />
              </div>
            ) : (
              <div>
                <label style={{ fontSize: "0.84rem", fontWeight: 600 }}>Meta Phone Number ID</label>
                <input
                  className="input"
                  placeholder="e.g. 10492837491823"
                  value={phoneNumberId}
                  onChange={(e) => setPhoneNumberId(e.target.value)}
                />
              </div>
            )}
            <div>
              <label style={{ fontSize: "0.84rem", fontWeight: 600 }}>
                API / Bearer Token {hasToken ? "(Saved — leave blank to keep)" : ""}
              </label>
              <input
                type="password"
                className="input"
                placeholder="Paste token"
                value={apiToken}
                onChange={(e) => setApiToken(e.target.value)}
              />
            </div>
          </div>
          <div>
            <button type="submit" className="btn btnPrimary">
              Save WhatsApp Settings
            </button>
          </div>
        </form>
      </div>

      <div className="card" style={{ marginBottom: "1.25rem" }}>
        <h3 style={{ fontSize: "1.05rem", fontWeight: 700, marginBottom: "0.75rem" }}>
          Configure WhatsApp Users &amp; Admin Groups
        </h3>
        <form onSubmit={addRecipient} className="formGrid" style={{ alignItems: "end", marginBottom: "1rem" }}>
          <div>
            <label style={{ fontSize: "0.82rem", fontWeight: 600 }}>Label / Name</label>
            <input
              className="input"
              placeholder="e.g. Morning Admin Group"
              required
              value={label}
              onChange={(e) => setLabel(e.target.value)}
            />
          </div>
          <div>
            <label style={{ fontSize: "0.82rem", fontWeight: 600 }}>Recipient Type</label>
            <select
              className="select"
              value={recType}
              onChange={(e) => setRecType(e.target.value as "USER" | "GROUP")}
            >
              <option value="USER">Individual WhatsApp Number</option>
              <option value="GROUP">WhatsApp Group ID</option>
            </select>
          </div>
          <div>
            <label style={{ fontSize: "0.82rem", fontWeight: 600 }}>
              {recType === "GROUP" ? "Group JID (e.g. 12036302...@g.us)" : "WhatsApp Number (with country code)"}
            </label>
            <input
              className="input"
              placeholder={recType === "GROUP" ? "120363021234567890@g.us" : "919876543210"}
              required
              value={targetId}
              onChange={(e) => setTargetId(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btnPrimary">
            Add Recipient
          </button>
        </form>

        <div className="tableWrap">
          <table>
            <thead>
              <tr>
                <th>Label</th>
                <th>Type</th>
                <th>Target (Number / Group ID)</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {recipients.map((r) => (
                <tr key={r.id}>
                  <td style={{ fontWeight: 600 }}>{r.label}</td>
                  <td>
                    <span className={`badge ${r.recipient_type === "GROUP" ? "badgeWarning" : "badgeSuccess"}`}>
                      {r.recipient_type}
                    </span>
                  </td>
                  <td>{r.target_id}</td>
                  <td>
                    <button type="button" className="btn btnDanger" onClick={() => deleteRecipient(r.id)}>
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
              {recipients.length === 0 && (
                <tr>
                  <td colSpan={4} style={{ textAlign: "center", color: "var(--text-muted)" }}>
                    No recipients added yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card tableWrap">
        <h3 style={{ fontSize: "1.05rem", fontWeight: 700, marginBottom: "0.75rem" }}>
          Delivery Logs
        </h3>
        <table>
          <thead>
            <tr>
              <th>Sent At</th>
              <th>Report Date</th>
              <th>Type</th>
              <th>Target</th>
              <th>Status</th>
              <th>Response</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((l) => (
              <tr key={l.id}>
                <td>{new Date(l.sent_at).toLocaleString()}</td>
                <td>{l.report_date}</td>
                <td>{l.recipient_type}</td>
                <td>{l.target_id}</td>
                <td>
                  <span className={`badge ${l.status === "SENT" ? "badgeSuccess" : "badgeDanger"}`}>
                    {l.status}
                  </span>
                </td>
                <td style={{ maxWidth: 280, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {l.provider_response}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}

