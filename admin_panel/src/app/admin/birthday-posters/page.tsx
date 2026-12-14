"use client";

import { FormEvent, useEffect, useState } from "react";
import AdminShell from "@/components/AdminShell";
import { adminFetch } from "@/lib/api";

interface Candidate {
  id: string;
  full_name: string;
  area_city_name: string;
  phone: string;
  profile_photo: string | null;
}

interface SavedBirthdayPoster {
  id: string;
  recipient_name: string;
  recipient_phone: string;
  area_city_name: string | null;
  birth_date: string;
  template_id: string;
  club_name: string;
  wish_title: string;
  wish_message: string;
  auto_send: boolean;
  send_to_groups: boolean;
  last_sent_year: number | null;
}

const TEMPLATES = [
  {
    id: "golden_celebration",
    name: "Golden Luxury",
    bg: "#0F172A",
    primary: "#F59E0B",
    card: "#1E293B",
    text: "#FFFFFF",
  },
  {
    id: "royal_indigo",
    name: "Royal Indigo",
    bg: "#EEF2FF",
    primary: "#4F46E5",
    card: "#FFFFFF",
    text: "#0F172A",
  },
  {
    id: "cricket_champ",
    name: "Cricket Champ",
    bg: "#F4EFE6",
    primary: "#EA580C",
    card: "#FFFFFF",
    text: "#111827",
  },
  {
    id: "pastel_confetti",
    name: "Festive Rose",
    bg: "#FFF1F2",
    primary: "#E11D48",
    card: "#FFFFFF",
    text: "#1F2937",
  },
];

export default function BirthdayPostersPage() {
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [posters, setPosters] = useState<SavedBirthdayPoster[]>([]);

  const [selectedId, setSelectedId] = useState("");
  const [birthDate, setBirthDate] = useState("2000-01-01");
  const [templateId, setTemplateId] = useState("golden_celebration");
  const [clubName, setClubName] = useState("DEVPUR CRICKET CLUB");
  const [wishTitle, setWishTitle] = useState("HAPPY BIRTHDAY!");
  const [wishMessage, setWishMessage] = useState(
    "Wishing you a fantastic year ahead filled with health, happiness, and big sixes!"
  );
  const [autoSend, setAutoSend] = useState(true);
  const [sendToGroups, setSendToGroups] = useState(true);

  const [bgColor, setBgColor] = useState("#0F172A");
  const [primaryColor, setPrimaryColor] = useState("#F59E0B");
  const [textColor, setTextColor] = useState("#FFFFFF");

  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [saving, setSaving] = useState(false);

  const selectedPerson = candidates.find((c) => c.id === selectedId) || null;

  async function loadAll() {
    const [cRes, pRes] = await Promise.all([
      adminFetch<{ items: Candidate[] }>("/admin/birthday-posters/candidates"),
      adminFetch<{ items: SavedBirthdayPoster[] }>("/admin/birthday-posters"),
    ]);
    setCandidates(cRes.items);
    setPosters(pRes.items);
    if (!selectedId && cRes.items.length > 0) {
      setSelectedId(cRes.items[0].id);
    }
  }

  useEffect(() => {
    loadAll().catch((e) => setErr(e.message));
  }, []);

  function applyTemplate(id: string) {
    const t = TEMPLATES.find((x) => x.id === id);
    if (!t) return;
    setTemplateId(t.id);
    setBgColor(t.bg);
    setPrimaryColor(t.primary);
    setTextColor(t.text);
  }

  async function renderPosterDataUrl(): Promise<string> {
    const W = 1080;
    const H = 1350;
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    if (!ctx) return "";

    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, W, H);

    // Decorative top & bottom borders
    ctx.fillStyle = primaryColor;
    ctx.fillRect(0, 0, W, 24);
    ctx.fillRect(0, H - 24, W, 24);

    // Confetti accents
    const confettiColors = [primaryColor, "#10B981", "#38BDF8", "#F43F5E"];
    for (let i = 0; i < 36; i++) {
      ctx.fillStyle = confettiColors[i % confettiColors.length];
      ctx.globalAlpha = 0.25;
      const cx = ((i * 197) % (W - 80)) + 40;
      const cy = ((i * 263) % (H - 120)) + 60;
      ctx.beginPath();
      ctx.arc(cx, cy, (i % 4) * 5 + 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Club badge
    ctx.fillStyle = primaryColor;
    ctx.beginPath();
    ctx.roundRect(W / 2 - 260, 75, 520, 56, 999);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "800 26px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(clubName.toUpperCase(), W / 2, 112);

    // Wish Title
    ctx.fillStyle = primaryColor;
    ctx.font = "900 76px sans-serif";
    ctx.fillText(wishTitle.toUpperCase(), W / 2, 230);

    // Circular Portrait
    const cx = W / 2;
    const cy = 500;
    const r = 195;

    ctx.strokeStyle = primaryColor;
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(cx, cy, r + 10, 0, Math.PI * 2);
    ctx.stroke();

    if (selectedPerson?.profile_photo) {
      try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.crossOrigin = "anonymous";
          el.onload = () => resolve(el);
          el.onerror = reject;
          el.src = selectedPerson.profile_photo!;
        });
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(img, cx - r, cy - r, r * 2, r * 2);
        ctx.restore();
      } catch {
        // Fallback initials circle if CORS blocks external image
        ctx.fillStyle = primaryColor;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#FFFFFF";
        ctx.font = "900 130px sans-serif";
        ctx.fillText((selectedPerson.full_name || "U")[0].toUpperCase(), cx, cy + 45);
      }
    } else {
      ctx.fillStyle = primaryColor;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "900 130px sans-serif";
      ctx.fillText((selectedPerson?.full_name || "U")[0].toUpperCase(), cx, cy + 45);
    }

    // Recipient Name & City
    ctx.fillStyle = textColor;
    ctx.font = "900 62px sans-serif";
    ctx.fillText(selectedPerson?.full_name || "Member Name", W / 2, 795);

    if (selectedPerson?.area_city_name) {
      ctx.fillStyle = primaryColor;
      ctx.font = "700 30px sans-serif";
      ctx.fillText(selectedPerson.area_city_name.toUpperCase(), W / 2, 845);
    }

    // Message box
    ctx.fillStyle = bgColor === "#0F172A" ? "#1E293B" : "#FFFFFF";
    ctx.strokeStyle = primaryColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(90, 905, W - 180, 260, 24);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = textColor;
    ctx.font = "600 32px sans-serif";
    const words = wishMessage.split(" ");
    let line = "";
    let y = 985;
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > W - 260) {
        ctx.fillText(line, W / 2, y);
        line = w;
        y += 46;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, W / 2, y);

    ctx.fillStyle = primaryColor;
    ctx.font = "700 26px sans-serif";
    ctx.fillText(`🎂 ${birthDate}`, W / 2, 1250);

    return canvas.toDataURL("image/png");
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!selectedPerson) return;
    setSaving(true);
    setMsg("");
    setErr("");
    try {
      const posterDataUrl = await renderPosterDataUrl();
      await adminFetch("/admin/birthday-posters", {
        method: "POST",
        body: JSON.stringify({
          approved_user_id: selectedPerson.id,
          recipient_name: selectedPerson.full_name,
          recipient_phone: selectedPerson.phone,
          area_city_name: selectedPerson.area_city_name,
          birth_date: birthDate,
          template_id: templateId,
          club_name: clubName,
          wish_title: wishTitle,
          wish_message: wishMessage,
          photo_url: selectedPerson.profile_photo,
          poster_image_base64: posterDataUrl,
          style_config: { bgColor, primaryColor, textColor },
          auto_send: autoSend,
          send_to_groups: sendToGroups,
        }),
      });
      setMsg(`Birthday poster scheduled for ${selectedPerson.full_name} (${birthDate})!`);
      loadAll();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to save birthday poster");
    } finally {
      setSaving(false);
    }
  }

  async function handleDownloadPng() {
    const url = await renderPosterDataUrl();
    if (!url) return;
    const a = document.createElement("a");
    a.href = url;
    a.download = `birthday_${(selectedPerson?.full_name || "poster").toLowerCase().replace(/\s+/g, "_")}.png`;
    a.click();
  }

  async function sendNow(id: string) {
    setMsg("");
    setErr("");
    try {
      const res = await adminFetch<{ message: string }>(`/admin/birthday-posters/${id}/send-now`, {
        method: "POST",
      });
      setMsg(res.message);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to send birthday poster");
    }
  }

  async function deletePoster(id: string) {
    await adminFetch(`/admin/birthday-posters/${id}`, { method: "DELETE" });
    loadAll();
  }

  return (
    <AdminShell title="Birthday Wish Poster Maker">
      {msg && <div className="alertSuccess">{msg}</div>}
      {err && <div className="alertError">{err}</div>}

      <div className="card" style={{ marginBottom: "1.25rem", display: "grid", gap: "0.9rem" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.75rem" }}>
          <div>
            <h2 style={{ fontSize: "1.05rem", fontWeight: 700 }}>Interactive Birthday Templates</h2>
            <p style={{ fontSize: "0.84rem", color: "var(--text-muted)" }}>
              Select a member from Excel — their profile photo is loaded automatically and sent on their birth date via Admin WhatsApp.
            </p>
          </div>
          <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
            {TEMPLATES.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`btn ${templateId === t.id ? "btnPrimary" : "btnOutline"}`}
                onClick={() => applyTemplate(t.id)}
              >
                {t.name}
              </button>
            ))}
          </div>
        </div>

        <div className="formGrid">
          <div>
            <label style={{ fontSize: "0.8rem", fontWeight: 600 }}>Accent Color</label>
            <input type="color" className="input" style={{ height: 40, padding: 4 }} value={primaryColor} onChange={(e) => setPrimaryColor(e.target.value)} />
          </div>
          <div>
            <label style={{ fontSize: "0.8rem", fontWeight: 600 }}>Background Color</label>
            <input type="color" className="input" style={{ height: 40, padding: 4 }} value={bgColor} onChange={(e) => setBgColor(e.target.value)} />
          </div>
          <div>
            <label style={{ fontSize: "0.8rem", fontWeight: 600 }}>Text Color</label>
            <input type="color" className="input" style={{ height: 40, padding: 4 }} value={textColor} onChange={(e) => setTextColor(e.target.value)} />
          </div>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))", gap: "1.25rem", alignItems: "start" }}>
        <div className="card">
          <h3 style={{ fontSize: "1.05rem", fontWeight: 700, marginBottom: "0.85rem" }}>
            Select Excel Member &amp; Birth Date
          </h3>
          <form onSubmit={handleSave} style={{ display: "grid", gap: "0.85rem" }}>
            <div>
              <label style={{ fontSize: "0.82rem", fontWeight: 600 }}>Excel Member</label>
              <select
                className="select"
                value={selectedId}
                onChange={(e) => setSelectedId(e.target.value)}
                required
              >
                {candidates.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.full_name} ({c.area_city_name}) — {c.phone}
                  </option>
                ))}
              </select>
            </div>

            <div className="formGrid">
              <div>
                <label style={{ fontSize: "0.82rem", fontWeight: 600 }}>Birth Date</label>
                <input
                  type="date"
                  className="input"
                  value={birthDate}
                  onChange={(e) => setBirthDate(e.target.value)}
                  required
                />
              </div>
              <div>
                <label style={{ fontSize: "0.82rem", fontWeight: 600 }}>Club Name</label>
                <input className="input" value={clubName} onChange={(e) => setClubName(e.target.value)} required />
              </div>
            </div>

            <div>
              <label style={{ fontSize: "0.82rem", fontWeight: 600 }}>Wish Heading</label>
              <input className="input" value={wishTitle} onChange={(e) => setWishTitle(e.target.value)} required />
            </div>

            <div>
              <label style={{ fontSize: "0.82rem", fontWeight: 600 }}>Birthday Wish Message</label>
              <textarea
                className="input"
                rows={3}
                value={wishMessage}
                onChange={(e) => setWishMessage(e.target.value)}
                required
              />
            </div>

            <div className="formGrid">
              <div>
                <label style={{ fontSize: "0.82rem", fontWeight: 600 }}>Auto-Send on Birthday</label>
                <select className="select" value={autoSend ? "true" : "false"} onChange={(e) => setAutoSend(e.target.value === "true")}>
                  <option value="true">Yes (Automatic at 8:00 AM IST)</option>
                  <option value="false">No (Manual Only)</option>
                </select>
              </div>
              <div>
                <label style={{ fontSize: "0.82rem", fontWeight: 600 }}>Also Send to WhatsApp Groups</label>
                <select className="select" value={sendToGroups ? "true" : "false"} onChange={(e) => setSendToGroups(e.target.value === "true")}>
                  <option value="true">Yes (User + Admin Groups)</option>
                  <option value="false">User Number Only</option>
                </select>
              </div>
            </div>

            <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
              <button type="submit" className="btn btnPrimary" disabled={saving || !selectedPerson}>
                {saving ? "Saving..." : "Save & Schedule Poster"}
              </button>
              <button type="button" className="btn btnGold" onClick={handleDownloadPng}>
                Download HD PNG
              </button>
            </div>
          </form>
        </div>

        {/* Live Interactive Preview */}
        <div
          className="card"
          style={{
            background: bgColor,
            color: textColor,
            borderTop: `8px solid ${primaryColor}`,
            borderBottom: `8px solid ${primaryColor}`,
            textAlign: "center",
            padding: "2rem 1.5rem",
          }}
        >
          <span
            style={{
              background: primaryColor,
              color: "#fff",
              padding: "0.35rem 1.1rem",
              borderRadius: 999,
              fontSize: "0.78rem",
              fontWeight: 800,
              letterSpacing: "0.06em",
            }}
          >
            {clubName.toUpperCase()}
          </span>

          <h2 style={{ color: primaryColor, fontSize: "2rem", fontWeight: 900, marginTop: "1rem", marginBottom: "1.25rem" }}>
            {wishTitle.toUpperCase()}
          </h2>

          <div style={{ display: "inline-block", padding: 6, borderRadius: "50%", border: `4px solid ${primaryColor}`, marginBottom: "1rem" }}>
            {selectedPerson?.profile_photo ? (
              <img
                src={selectedPerson.profile_photo}
                alt={selectedPerson.full_name}
                style={{ width: 140, height: 140, borderRadius: "50%", objectFit: "cover", display: "block" }}
              />
            ) : (
              <div
                style={{
                  width: 140,
                  height: 140,
                  borderRadius: "50%",
                  background: primaryColor,
                  color: "#fff",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "3.2rem",
                  fontWeight: 900,
                }}
              >
                {(selectedPerson?.full_name || "U")[0].toUpperCase()}
              </div>
            )}
          </div>

          <div style={{ fontSize: "1.5rem", fontWeight: 800 }}>
            {selectedPerson?.full_name || "Select a Member"}
          </div>
          {selectedPerson?.area_city_name && (
            <div style={{ color: primaryColor, fontWeight: 700, fontSize: "0.88rem", marginBottom: "1rem" }}>
              {selectedPerson.area_city_name.toUpperCase()}
            </div>
          )}

          <div
            style={{
              background: bgColor === "#0F172A" ? "#1E293B" : "#FFFFFF",
              border: `1.5px solid ${primaryColor}`,
              borderRadius: 14,
              padding: "1rem",
              fontSize: "0.95rem",
              fontWeight: 500,
            }}
          >
            {wishMessage}
          </div>

          <div style={{ marginTop: "1rem", color: primaryColor, fontWeight: 700, fontSize: "0.9rem" }}>
            🎂 {birthDate}
          </div>
        </div>
      </div>

      <div className="card tableWrap" style={{ marginTop: "1.25rem" }}>
        <h3 style={{ fontSize: "1.05rem", fontWeight: 700, marginBottom: "0.75rem" }}>
          Scheduled Birthday Posters
        </h3>
        <table>
          <thead>
            <tr>
              <th>Member</th>
              <th>Phone</th>
              <th>Birth Date</th>
              <th>Auto-Send</th>
              <th>Last Sent Year</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {posters.map((p) => (
              <tr key={p.id}>
                <td style={{ fontWeight: 600 }}>{p.recipient_name}</td>
                <td>{p.recipient_phone}</td>
                <td>{p.birth_date}</td>
                <td>
                  <span className={`badge ${p.auto_send ? "badgeSuccess" : "badgeWarning"}`}>
                    {p.auto_send ? "Active" : "Manual"}
                  </span>
                </td>
                <td>{p.last_sent_year || "Pending"}</td>
                <td>
                  <div style={{ display: "flex", gap: "0.5rem" }}>
                    <button type="button" className="btn btnPrimary" onClick={() => sendNow(p.id)}>
                      Send Now (WhatsApp)
                    </button>
                    <button type="button" className="btn btnDanger" onClick={() => deletePoster(p.id)}>
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {posters.length === 0 && (
              <tr>
                <td colSpan={6} style={{ textAlign: "center", color: "var(--text-muted)" }}>
                  No birthday posters scheduled yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}

