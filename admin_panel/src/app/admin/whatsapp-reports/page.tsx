"use client";

import { FormEvent, useEffect, useState } from "react";
import AdminShell from "@/components/AdminShell";
import { adminFetch } from "@/lib/api";

interface Recipient {
  id: string;
  label: string;
  recipient_type: "USER" | "GROUP";
  target_id: string;
  channel?: WhatsAppChannelKey;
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

interface WaGroup {
  id: string;
  name: string;
}

type WhatsAppChannelKey = "reports" | "match_posters" | "birthday_posters";

interface ChannelSession {
  channel: WhatsAppChannelKey;
  status: "DISCONNECTED" | "CONNECTING" | "QR_READY" | "CONNECTED";
  qrDataUrl: string | null;
  phoneNumber: string | null;
}

const CHANNEL_META: { key: WhatsAppChannelKey; title: string; subtitle: string; badge: string }[] = [
  {
    key: "reports",
    title: "1A. Attendance Reports WhatsApp",
    subtitle: "Sends daily Approved & Rejected Excel sheets and scan confirmations",
    badge: "Reports",
  },
  {
    key: "match_posters",
    title: "1B. Match Posters WhatsApp",
    subtitle: "Sends Cricket Match Squad banners to players & groups",
    badge: "Match Posters",
  },
  {
    key: "birthday_posters",
    title: "1C. Birthday Posters WhatsApp",
    subtitle: "Sends Birthday Wish posters manually & automatically at 8:00 AM",
    badge: "Birthdays",
  },
];

const EMPTY_SESSIONS: Record<WhatsAppChannelKey, ChannelSession> = {
  reports: { channel: "reports", status: "DISCONNECTED", qrDataUrl: null, phoneNumber: null },
  match_posters: { channel: "match_posters", status: "DISCONNECTED", qrDataUrl: null, phoneNumber: null },
  birthday_posters: { channel: "birthday_posters", status: "DISCONNECTED", qrDataUrl: null, phoneNumber: null },
};

export default function WhatsAppReportsPage() {
  const [isEnabled, setIsEnabled] = useState(false);
  const [provider, setProvider] = useState<"BUILTIN_WA" | "GATEWAY_WEBHOOK" | "META_CLOUD">("BUILTIN_WA");
  const [apiUrl, setApiUrl] = useState("");
  const [phoneNumberId, setPhoneNumberId] = useState("");
  const [apiToken, setApiToken] = useState("");
  const [hasToken, setHasToken] = useState(false);
  const [sendTime, setSendTime] = useState("09:00:00");
  const [timezone, setTimezone] = useState("Asia/Kolkata");
  const [lastSentDate, setLastSentDate] = useState<string | null>(null);

  const [sessions, setSessions] = useState<Record<WhatsAppChannelKey, ChannelSession>>(EMPTY_SESSIONS);
  const [waGroups, setWaGroups] = useState<WaGroup[]>([]);

  const [recipients, setRecipients] = useState<Recipient[]>([]);
  const [recipientChannel, setRecipientChannel] = useState<WhatsAppChannelKey>("reports");
  const [logs, setLogs] = useState<DeliveryLog[]>([]);

  const [label, setLabel] = useState("");
  const [recType, setRecType] = useState<"USER" | "GROUP">("USER");
  const [targetId, setTargetId] = useState("");
  const [bulkFile, setBulkFile] = useState<File | null>(null);
  const [bulkUploading, setBulkUploading] = useState(false);

  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [sending, setSending] = useState(false);

  async function refreshSession(targetChannel = recipientChannel) {
    const s = await adminFetch<{
      sessions: Record<WhatsAppChannelKey, ChannelSession>;
    }>("/admin/whatsapp/sessions");
    setSessions(s.sessions);
    if (s.sessions[targetChannel]?.status === "CONNECTED") {
      const gRes = await adminFetch<{ items: WaGroup[] }>(`/admin/whatsapp/groups?channel=${targetChannel}`);
      setWaGroups(gRes.items);
    } else {
      setWaGroups([]);
    }
  }

  async function loadAll() {
    const [sRes, rRes, lRes] = await Promise.all([
      adminFetch<{
        settings: {
          is_enabled: boolean;
          provider: "BUILTIN_WA" | "GATEWAY_WEBHOOK" | "META_CLOUD";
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
    await refreshSession();
  }

  useEffect(() => {
    loadAll().catch((e) => setErr(e.message));
  }, []);

  const anyPending = Object.values(sessions).some(
    (s) => s.status === "CONNECTING" || s.status === "QR_READY"
  );

  useEffect(() => {
    if (!anyPending) return;
    const t = setInterval(() => {
      refreshSession().catch(() => {});
    }, 2500);
    return () => clearInterval(t);
  }, [anyPending]);

  async function connectWhatsApp(channel: WhatsAppChannelKey) {
    setErr("");
    await adminFetch("/admin/whatsapp/session/connect", {
      method: "POST",
      body: JSON.stringify({ channel }),
    });
    await refreshSession();
  }

  async function disconnectWhatsApp(channel: WhatsAppChannelKey) {
    await adminFetch("/admin/whatsapp/session/disconnect", {
      method: "POST",
      body: JSON.stringify({ channel }),
    });
    await refreshSession();
  }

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

  useEffect(() => {
    refreshSession(recipientChannel).catch(() => {});
  }, [recipientChannel]);

  async function addRecipient(e: FormEvent) {
    e.preventDefault();
    setMsg("");
    setErr("");
    try {
      await adminFetch("/admin/whatsapp/recipients", {
        method: "POST",
        body: JSON.stringify({
          label,
          recipient_type: recType,
          target_id: targetId,
          channel: recipientChannel,
        }),
      });
      setLabel("");
      setTargetId("");
      setMsg(`WhatsApp recipient added to ${recipientChannel}.`);
      loadAll();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to add recipient");
    }
  }

  async function deleteRecipient(id: string) {
    await adminFetch(`/admin/whatsapp/recipients/${id}`, { method: "DELETE" });
    loadAll();
  }

  async function handleBulkUpload(e: FormEvent) {
    e.preventDefault();
    if (!bulkFile) return;
    setBulkUploading(true);
    setMsg("");
    setErr("");
    try {
      const fd = new FormData();
      fd.append("file", bulkFile);
      fd.append("channel", recipientChannel);
      const res = await adminFetch<{ message: string }>(
        `/admin/whatsapp/recipients/upload?channel=${recipientChannel}`,
        {
          method: "POST",
          body: fd,
        }
      );
      setMsg(res.message);
      setBulkFile(null);
      loadAll();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Bulk upload failed");
    } finally {
      setBulkUploading(false);
    }
  }

  function downloadSampleRecipientsCsv() {
    const csv = "Name,Phone Number\nHR Manager,919876543210\nTeam Lead,919820012345\n";
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "whatsapp_recipients_template.csv";
    a.click();
    URL.revokeObjectURL(url);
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

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "1rem", marginBottom: "1.25rem" }}>
        {CHANNEL_META.map((meta) => {
          const ch = sessions[meta.key];
          return (
            <div key={meta.key} className="card" style={{ display: "grid", gap: "0.75rem", alignContent: "space-between" }}>
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem", marginBottom: "0.35rem" }}>
                  <h2 style={{ fontSize: "1rem", fontWeight: 700, margin: 0 }}>{meta.title}</h2>
                  <span className={`badge ${ch.status === "CONNECTED" ? "badgeSuccess" : "badgeWarning"}`}>
                    {ch.status}
                  </span>
                </div>
                <p style={{ color: "var(--text-muted)", fontSize: "0.82rem", margin: 0 }}>
                  {meta.subtitle}
                </p>
                {ch.phoneNumber && (
                  <p style={{ fontSize: "0.82rem", fontWeight: 700, color: "#059669", marginTop: "0.4rem" }}>
                    Connected: +{ch.phoneNumber}
                  </p>
                )}
              </div>

              {ch.qrDataUrl && ch.status === "QR_READY" && (
                <div style={{ textAlign: "center", padding: "0.5rem 0" }}>
                  <p style={{ fontSize: "0.78rem", fontWeight: 600, marginBottom: "0.4rem" }}>
                    Scan in WhatsApp &rarr; Linked Devices
                  </p>
                  <img
                    src={ch.qrDataUrl}
                    alt={`${meta.badge} QR`}
                    style={{ width: 200, height: 200, borderRadius: 10, border: "1px solid var(--border)" }}
                  />
                </div>
              )}

              <div>
                {ch.status !== "CONNECTED" ? (
                  <button
                    type="button"
                    className="btn btnPrimary"
                    style={{ width: "100%" }}
                    onClick={() => connectWhatsApp(meta.key)}
                  >
                    {ch.status === "QR_READY" ? "Refresh QR" : `Connect ${meta.badge} WhatsApp`}
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btnDanger"
                    style={{ width: "100%" }}
                    onClick={() => disconnectWhatsApp(meta.key)}
                  >
                    Disconnect {meta.badge}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="card" style={{ marginBottom: "1.25rem" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.75rem", marginBottom: "1rem" }}>
          <div>
            <h2 style={{ fontSize: "1.1rem", fontWeight: 700 }}>
              2. Automatic Daily Excel Schedule (9:00 AM Default)
            </h2>
            <p style={{ color: "var(--text-muted)", fontSize: "0.86rem" }}>
              Last sent: <strong>{lastSentDate || "Never"}</strong>
            </p>
          </div>
          <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap" }}>
            <a
              href={`${process.env.NEXT_PUBLIC_API_URL || "/api/v1"}/admin/reports/export-approved`}
              className="btn btnOutline"
              target="_blank"
              rel="noreferrer"
            >
              Approved Excel
            </a>
            <a
              href={`${process.env.NEXT_PUBLIC_API_URL || "/api/v1"}/admin/reports/export-rejected`}
              className="btn btnOutline"
              target="_blank"
              rel="noreferrer"
            >
              Rejected Excel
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
                onChange={(e) => setProvider(e.target.value as "BUILTIN_WA" | "GATEWAY_WEBHOOK" | "META_CLOUD")}
              >
                <option value="BUILTIN_WA">Built-in Free WhatsApp Web (Users &amp; Groups)</option>
                <option value="GATEWAY_WEBHOOK">External Gateway / Webhook</option>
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
            {provider === "GATEWAY_WEBHOOK" && (
              <div>
                <label style={{ fontSize: "0.84rem", fontWeight: 600 }}>Gateway / Webhook URL</label>
                <input className="input" value={apiUrl} onChange={(e) => setApiUrl(e.target.value)} />
              </div>
            )}
            {provider === "META_CLOUD" && (
              <div>
                <label style={{ fontSize: "0.84rem", fontWeight: 600 }}>Meta Phone Number ID</label>
                <input className="input" value={phoneNumberId} onChange={(e) => setPhoneNumberId(e.target.value)} />
              </div>
            )}
            {provider !== "BUILTIN_WA" && (
              <div>
                <label style={{ fontSize: "0.84rem", fontWeight: 600 }}>
                  API / Bearer Token {hasToken ? "(Saved)" : ""}
                </label>
                <input type="password" className="input" value={apiToken} onChange={(e) => setApiToken(e.target.value)} />
              </div>
            )}
          </div>
          <div>
            <button type="submit" className="btn btnPrimary">
              Save WhatsApp Settings
            </button>
          </div>
        </form>
      </div>

      <div className="card" style={{ marginBottom: "1.25rem" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.75rem", marginBottom: "0.75rem" }}>
          <h3 style={{ fontSize: "1.05rem", fontWeight: 700 }}>
            3. Select WhatsApp Users &amp; Admin Groups (Per WhatsApp Channel)
          </h3>
          <button type="button" className="btn btnOutline" onClick={downloadSampleRecipientsCsv}>
            Download Sample CSV
          </button>
        </div>

        <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginBottom: "1rem" }}>
          {[
            { key: "reports" as WhatsAppChannelKey, label: "📊 Reports Recipients" },
            { key: "match_posters" as WhatsAppChannelKey, label: "🏏 Match Posters Recipients" },
            { key: "birthday_posters" as WhatsAppChannelKey, label: "🎂 Birthday Posters Recipients" },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              className={`btn ${recipientChannel === tab.key ? "btnPrimary" : "btnOutline"}`}
              onClick={() => {
                setRecipientChannel(tab.key);
                setTargetId("");
                setLabel("");
              }}
            >
              {tab.label} ({recipients.filter((r) => (r.channel || "reports") === tab.key).length})
            </button>
          ))}
        </div>

        <form onSubmit={handleBulkUpload} style={{ display: "flex", gap: "0.65rem", flexWrap: "wrap", alignItems: "center", marginBottom: "1rem", paddingBottom: "1rem", borderBottom: "1px solid var(--border)" }}>
          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            className="input"
            style={{ maxWidth: 340 }}
            onChange={(e) => setBulkFile(e.target.files?.[0] || null)}
          />
          <button type="submit" className="btn btnPrimary" disabled={bulkUploading || !bulkFile}>
            {bulkUploading ? "Uploading..." : "Bulk Upload Excel / CSV Numbers"}
          </button>
        </form>
        <form onSubmit={addRecipient} className="formGrid" style={{ alignItems: "end", marginBottom: "1rem" }}>
          <div>
            <label style={{ fontSize: "0.82rem", fontWeight: 600 }}>Recipient Type</label>
            <select
              className="select"
              value={recType}
              onChange={(e) => {
                setRecType(e.target.value as "USER" | "GROUP");
                setTargetId("");
                setLabel("");
              }}
            >
              <option value="USER">Individual WhatsApp Number</option>
              <option value="GROUP">WhatsApp Group</option>
            </select>
          </div>

          {recType === "GROUP" && waGroups.length > 0 ? (
            <div>
              <label style={{ fontSize: "0.82rem", fontWeight: 600 }}>Select Connected WhatsApp Group</label>
              <select
                className="select"
                value={targetId}
                onChange={(e) => {
                  const g = waGroups.find((x) => x.id === e.target.value);
                  setTargetId(e.target.value);
                  if (g && !label) setLabel(g.name);
                }}
                required
              >
                <option value="">-- Choose a WhatsApp Group --</option>
                {waGroups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div>
              <label style={{ fontSize: "0.82rem", fontWeight: 600 }}>
                {recType === "GROUP" ? "Group JID (connect WhatsApp above to auto-list)" : "WhatsApp Number (with country code)"}
              </label>
              <input
                className="input"
                placeholder={recType === "GROUP" ? "120363021234567890@g.us" : "919876543210"}
                required
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
              />
            </div>
          )}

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
              {recipients
                .filter((r) => (r.channel || "reports") === recipientChannel)
                .map((r) => (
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
              {recipients.filter((r) => (r.channel || "reports") === recipientChannel).length === 0 && (
                <tr>
                  <td colSpan={4} style={{ textAlign: "center", color: "var(--text-muted)" }}>
                    No recipients added for this WhatsApp channel yet.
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
