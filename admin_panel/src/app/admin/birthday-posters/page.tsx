"use client";

import { ChangeEvent, FormEvent, useEffect, useState } from "react";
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
    name: "Golden Gala",
    tag: "Luxury Dark",
    bg: "#0B1120",
    bg2: "#1E1B4B",
    primary: "#F59E0B",
    text: "#FFFFFF",
    sticker: "✨",
  },
  {
    id: "royal_indigo",
    name: "Royal Neon",
    tag: "Modern Gradient",
    bg: "#312E81",
    bg2: "#4F46E5",
    primary: "#38BDF8",
    text: "#FFFFFF",
    sticker: "🎉",
  },
  {
    id: "cricket_champ",
    name: "Cricket Stadium",
    tag: "Club Sport",
    bg: "#F4EFE6",
    bg2: "#FFF7ED",
    primary: "#EA580C",
    text: "#0F172A",
    sticker: "🏏",
  },
  {
    id: "pastel_confetti",
    name: "Festive Bloom",
    tag: "Vibrant",
    bg: "#FFF1F2",
    bg2: "#FFE4E6",
    primary: "#E11D48",
    text: "#1F2937",
    sticker: "🎂",
  },
];

const WISH_PRESETS = [
  {
    label: "Cricket Squad Wish",
    title: "HAPPY BIRTHDAY CHAMP!",
    msg: "Wishing you a smashing year ahead filled with big runs, wickets, good health, and endless happiness!",
  },
  {
    label: "Official Club Wish",
    title: "HAPPY BIRTHDAY!",
    msg: "Warmest birthday wishes from the entire club family. May this year bring you great success and joy!",
  },
  {
    label: "Short & Energetic",
    title: "CHEERS TO YOU!",
    msg: "Have an unforgettable birthday celebration today and an incredible year ahead!",
  },
];

const FONT_OPTIONS = [
  { label: "Modern Sans", value: "Plus Jakarta Sans, Arial, sans-serif" },
  { label: "Sport Impact", value: "Impact, Arial Black, sans-serif" },
  { label: "Classic Serif", value: "Georgia, serif" },
  { label: "Bold Geometric", value: "Trebuchet MS, sans-serif" },
];

export default function BirthdayPostersPage() {
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [posters, setPosters] = useState<SavedBirthdayPoster[]>([]);

  const [selectedId, setSelectedId] = useState("");
  const [customPhoto, setCustomPhoto] = useState<string | null>(null);
  const [birthDate, setBirthDate] = useState("2000-01-01");
  const [templateId, setTemplateId] = useState("golden_celebration");
  const [clubName, setClubName] = useState("DEVPUR CRICKET CLUB");
  const [wishTitle, setWishTitle] = useState("HAPPY BIRTHDAY CHAMP!");
  const [wishMessage, setWishMessage] = useState(WISH_PRESETS[0].msg);
  const [autoSend, setAutoSend] = useState(true);
  const [sendToGroups, setSendToGroups] = useState(true);

  const [bgColor, setBgColor] = useState("#0B1120");
  const [bgColor2, setBgColor2] = useState("#1E1B4B");
  const [primaryColor, setPrimaryColor] = useState("#F59E0B");
  const [textColor, setTextColor] = useState("#FFFFFF");
  const [frameShape, setFrameShape] = useState<"circle" | "rounded">("circle");
  const [sticker, setSticker] = useState("✨");
  const [fontFamily, setFontFamily] = useState(FONT_OPTIONS[0].value);
  const [titleSize, setTitleSize] = useState(72);
  const [nameSize, setNameSize] = useState(60);

  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [saving, setSaving] = useState(false);

  const selectedPerson = candidates.find((c) => c.id === selectedId) || null;
  const activePhoto = customPhoto || selectedPerson?.profile_photo || null;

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
    setBgColor2(t.bg2);
    setPrimaryColor(t.primary);
    setTextColor(t.text);
    setSticker(t.sticker);
  }

  function handleCustomPhotoUpload(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => setCustomPhoto(String(reader.result));
    reader.readAsDataURL(f);
  }

  async function renderPosterDataUrl(): Promise<string> {
    const W = 1080;
    const H = 1350;
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    if (!ctx) return "";

    // Rich gradient background
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, bgColor);
    grad.addColorStop(1, bgColor2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Radial spotlight glow behind portrait
    const glow = ctx.createRadialGradient(W / 2, 490, 40, W / 2, 490, 380);
    glow.addColorStop(0, `${primaryColor}55`);
    glow.addColorStop(1, "transparent");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 100, W, 800);

    // Top & bottom accent bars
    ctx.fillStyle = primaryColor;
    ctx.fillRect(0, 0, W, 20);
    ctx.fillRect(0, H - 20, W, 20);

    // Confetti dots
    const dots = [primaryColor, "#10B981", "#38BDF8", "#F43F5E", "#FBBF24"];
    for (let i = 0; i < 42; i++) {
      ctx.fillStyle = dots[i % dots.length];
      ctx.globalAlpha = 0.28;
      const cx = ((i * 197) % (W - 80)) + 40;
      const cy = ((i * 263) % (H - 120)) + 60;
      ctx.beginPath();
      ctx.arc(cx, cy, (i % 4) * 5 + 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Club pill
    ctx.fillStyle = primaryColor;
    ctx.beginPath();
    ctx.roundRect(W / 2 - 270, 68, 540, 56, 999);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = `800 25px ${fontFamily}`;
    ctx.textAlign = "center";
    ctx.fillText(clubName.toUpperCase(), W / 2, 105);

    // Wish Title
    ctx.fillStyle = primaryColor;
    ctx.font = `900 ${titleSize}px ${fontFamily}`;
    ctx.fillText(`${sticker} ${wishTitle.toUpperCase()} ${sticker}`, W / 2, 222);

    // Portrait frame
    const cx = W / 2;
    const cy = 495;
    const r = 195;

    ctx.strokeStyle = primaryColor;
    ctx.lineWidth = 14;
    ctx.beginPath();
    if (frameShape === "circle") {
      ctx.arc(cx, cy, r + 12, 0, Math.PI * 2);
    } else {
      ctx.roundRect(cx - r - 12, cy - r - 12, (r + 12) * 2, (r + 12) * 2, 48);
    }
    ctx.stroke();

    if (activePhoto) {
      try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.crossOrigin = "anonymous";
          el.onload = () => resolve(el);
          el.onerror = reject;
          el.src = activePhoto;
        });
        ctx.save();
        ctx.beginPath();
        if (frameShape === "circle") {
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
        } else {
          ctx.roundRect(cx - r, cy - r, r * 2, r * 2, 38);
        }
        ctx.clip();
        ctx.drawImage(img, cx - r, cy - r, r * 2, r * 2);
        ctx.restore();
      } catch {
        ctx.fillStyle = primaryColor;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#FFFFFF";
        ctx.font = `900 130px ${fontFamily}`;
        ctx.fillText((selectedPerson?.full_name || "U")[0].toUpperCase(), cx, cy + 45);
      }
    } else {
      ctx.fillStyle = primaryColor;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.font = `900 130px ${fontFamily}`;
      ctx.fillText((selectedPerson?.full_name || "U")[0].toUpperCase(), cx, cy + 45);
    }

    // Recipient Name & City
    ctx.fillStyle = textColor;
    ctx.font = `900 ${nameSize}px ${fontFamily}`;
    ctx.fillText(selectedPerson?.full_name || "Member Name", W / 2, 790);

    if (selectedPerson?.area_city_name) {
      ctx.fillStyle = primaryColor;
      ctx.font = `700 28px ${fontFamily}`;
      ctx.fillText(`📍 ${selectedPerson.area_city_name.toUpperCase()}`, W / 2, 840);
    }

    // Message Card
    const isDarkBg = bgColor.toLowerCase().startsWith("#0") || bgColor.toLowerCase().startsWith("#1") || bgColor.toLowerCase().startsWith("#3");
    ctx.fillStyle = isDarkBg ? "rgba(255,255,255,0.08)" : "#FFFFFF";
    ctx.strokeStyle = primaryColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(85, 895, W - 170, 265, 26);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = textColor;
    ctx.font = `600 31px ${fontFamily}`;
    const words = wishMessage.split(" ");
    let line = "";
    let y = 975;
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > W - 250) {
        ctx.fillText(line, W / 2, y);
        line = w;
        y += 45;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, W / 2, y);

    ctx.fillStyle = primaryColor;
    ctx.font = `800 26px ${fontFamily}`;
    ctx.fillText(`🎂 ${birthDate}  •  ${clubName}`, W / 2, 1250);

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
          photo_url: activePhoto,
          poster_image_base64: posterDataUrl,
          style_config: { bgColor, bgColor2, primaryColor, textColor, frameShape, sticker, fontFamily, titleSize, nameSize },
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

  const isDarkPreview = bgColor.toLowerCase().startsWith("#0") || bgColor.toLowerCase().startsWith("#1") || bgColor.toLowerCase().startsWith("#3");

  return (
    <AdminShell title="Interactive Birthday Poster Studio">
      {msg && <div className="alertSuccess">{msg}</div>}
      {err && <div className="alertError">{err}</div>}

      {/* Visual Interactive Template Picker */}
      <div className="card" style={{ marginBottom: "1.25rem", display: "grid", gap: "1rem" }}>
        <div>
          <h2 style={{ fontSize: "1.08rem", fontWeight: 800 }}>1. Pick an Interactive Birthday Template</h2>
          <p style={{ fontSize: "0.84rem", color: "var(--text-muted)" }}>
            Click any card to switch theme, then fine-tune frame shape, stickers, font, and colors below.
          </p>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "0.85rem" }}>
          {TEMPLATES.map((t) => {
            const active = templateId === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => applyTemplate(t.id)}
                style={{
                  background: `linear-gradient(135deg, ${t.bg}, ${t.bg2})`,
                  color: t.text,
                  border: active ? `3px solid ${t.primary}` : "1px solid var(--border)",
                  borderRadius: 14,
                  padding: "1rem",
                  textAlign: "left",
                  cursor: "pointer",
                  boxShadow: active ? `0 8px 20px ${t.primary}33` : "none",
                  transition: "transform 0.15s ease",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.4rem" }}>
                  <span style={{ fontSize: "1.35rem" }}>{t.sticker}</span>
                  <span style={{ fontSize: "0.68rem", fontWeight: 800, background: t.primary, color: "#fff", padding: "0.18rem 0.5rem", borderRadius: 999 }}>
                    {t.tag}
                  </span>
                </div>
                <div style={{ fontWeight: 800, fontSize: "0.95rem" }}>{t.name}</div>
              </button>
            );
          })}
        </div>

        <div className="formGrid" style={{ alignItems: "end" }}>
          <div>
            <label style={{ fontSize: "0.78rem", fontWeight: 700 }}>Portrait Frame</label>
            <select className="select" value={frameShape} onChange={(e) => setFrameShape(e.target.value as "circle" | "rounded")}>
              <option value="circle">Circle Halo</option>
              <option value="rounded">Rounded Portrait</option>
            </select>
          </div>
          <div>
            <label style={{ fontSize: "0.78rem", fontWeight: 700 }}>Celebration Sticker</label>
            <select className="select" value={sticker} onChange={(e) => setSticker(e.target.value)}>
              <option value="✨">✨ Sparkles</option>
              <option value="🎂">🎂 Birthday Cake</option>
              <option value="🏏">🏏 Cricket Bat</option>
              <option value="🏆">🏆 Trophy</option>
              <option value="🎉">🎉 Party Popper</option>
            </select>
          </div>
          <div>
            <label style={{ fontSize: "0.78rem", fontWeight: 700 }}>Font Style</label>
            <select className="select" value={fontFamily} onChange={(e) => setFontFamily(e.target.value)}>
              {FONT_OPTIONS.map((f) => (
                <option key={f.label} value={f.value}>{f.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label style={{ fontSize: "0.78rem", fontWeight: 700 }}>Title Size ({titleSize}px)</label>
            <input type="range" min={48} max={90} value={titleSize} onChange={(e) => setTitleSize(Number(e.target.value))} style={{ width: "100%" }} />
          </div>
          <div>
            <label style={{ fontSize: "0.78rem", fontWeight: 700 }}>Name Size ({nameSize}px)</label>
            <input type="range" min={40} max={80} value={nameSize} onChange={(e) => setNameSize(Number(e.target.value))} style={{ width: "100%" }} />
          </div>
          <div>
            <label style={{ fontSize: "0.78rem", fontWeight: 700 }}>Accent Color</label>
            <input type="color" className="input" style={{ height: 40, padding: 4 }} value={primaryColor} onChange={(e) => setPrimaryColor(e.target.value)} />
          </div>
          <div>
            <label style={{ fontSize: "0.78rem", fontWeight: 700 }}>Gradient Start</label>
            <input type="color" className="input" style={{ height: 40, padding: 4 }} value={bgColor} onChange={(e) => setBgColor(e.target.value)} />
          </div>
          <div>
            <label style={{ fontSize: "0.78rem", fontWeight: 700 }}>Gradient End</label>
            <input type="color" className="input" style={{ height: 40, padding: 4 }} value={bgColor2} onChange={(e) => setBgColor2(e.target.value)} />
          </div>
          <div>
            <label style={{ fontSize: "0.78rem", fontWeight: 700 }}>Text Color</label>
            <input type="color" className="input" style={{ height: 40, padding: 4 }} value={textColor} onChange={(e) => setTextColor(e.target.value)} />
          </div>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))", gap: "1.25rem", alignItems: "start" }}>
        {/* Left: Member & Message Controls */}
        <div className="card">
          <h3 style={{ fontSize: "1.05rem", fontWeight: 700, marginBottom: "0.85rem" }}>
            2. Select Excel Member &amp; Schedule
          </h3>
          <form onSubmit={handleSave} style={{ display: "grid", gap: "0.85rem" }}>
            <div>
              <label style={{ fontSize: "0.82rem", fontWeight: 600 }}>Excel Member (Auto-loads Profile Photo)</label>
              <select
                className="select"
                value={selectedId}
                onChange={(e) => {
                  setSelectedId(e.target.value);
                  setCustomPhoto(null);
                }}
                required
              >
                {candidates.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.full_name} ({c.area_city_name}) — {c.phone} {c.profile_photo ? "📷" : ""}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label style={{ fontSize: "0.82rem", fontWeight: 600 }}>Optional: Override Photo (if member has no photo)</label>
              <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
                <input type="file" accept="image/*" className="input" onChange={handleCustomPhotoUpload} />
                {customPhoto && (
                  <button type="button" className="btn btnOutline" onClick={() => setCustomPhoto(null)}>
                    Reset
                  </button>
                )}
              </div>
            </div>

            <div className="formGrid">
              <div>
                <label style={{ fontSize: "0.82rem", fontWeight: 600 }}>Birth Date</label>
                <input type="date" className="input" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} required />
              </div>
              <div>
                <label style={{ fontSize: "0.82rem", fontWeight: 600 }}>Club Name</label>
                <input className="input" value={clubName} onChange={(e) => setClubName(e.target.value)} required />
              </div>
            </div>

            <div style={{ display: "flex", gap: "0.45rem", flexWrap: "wrap" }}>
              {WISH_PRESETS.map((wp) => (
                <button
                  key={wp.label}
                  type="button"
                  className="btn btnOutline"
                  style={{ fontSize: "0.76rem", padding: "0.35rem 0.7rem" }}
                  onClick={() => {
                    setWishTitle(wp.title);
                    setWishMessage(wp.msg);
                  }}
                >
                  {wp.label}
                </button>
              ))}
            </div>

            <div>
              <label style={{ fontSize: "0.82rem", fontWeight: 600 }}>Wish Heading</label>
              <input className="input" value={wishTitle} onChange={(e) => setWishTitle(e.target.value)} required />
            </div>

            <div>
              <label style={{ fontSize: "0.82rem", fontWeight: 600 }}>Birthday Wish Message</label>
              <textarea className="input" rows={3} value={wishMessage} onChange={(e) => setWishMessage(e.target.value)} required />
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

        {/* Right: Rich Interactive Preview */}
        <div
          className="card"
          style={{
            background: `linear-gradient(145deg, ${bgColor} 0%, ${bgColor2} 100%)`,
            color: textColor,
            borderTop: `8px solid ${primaryColor}`,
            borderBottom: `8px solid ${primaryColor}`,
            textAlign: "center",
            padding: "2.2rem 1.5rem",
            fontFamily,
            position: "relative",
            overflow: "hidden",
          }}
        >
          <span
            style={{
              background: primaryColor,
              color: "#fff",
              padding: "0.38rem 1.2rem",
              borderRadius: 999,
              fontSize: "0.78rem",
              fontWeight: 800,
              letterSpacing: "0.06em",
            }}
          >
            {clubName.toUpperCase()}
          </span>

          <h2
            style={{
              color: primaryColor,
              fontSize: `${Math.round(titleSize * 0.42)}px`,
              fontWeight: 900,
              marginTop: "1rem",
              marginBottom: "1.25rem",
              lineHeight: 1.1,
            }}
          >
            {sticker} {wishTitle.toUpperCase()} {sticker}
          </h2>

          <div
            style={{
              display: "inline-block",
              padding: 6,
              borderRadius: frameShape === "circle" ? "50%" : "28px",
              border: `4px solid ${primaryColor}`,
              boxShadow: `0 0 36px ${primaryColor}55`,
              marginBottom: "1rem",
            }}
          >
            {activePhoto ? (
              <img
                src={activePhoto}
                alt={selectedPerson?.full_name || "Member"}
                style={{
                  width: 152,
                  height: 152,
                  borderRadius: frameShape === "circle" ? "50%" : "22px",
                  objectFit: "cover",
                  display: "block",
                }}
              />
            ) : (
              <div
                style={{
                  width: 152,
                  height: 152,
                  borderRadius: frameShape === "circle" ? "50%" : "22px",
                  background: primaryColor,
                  color: "#fff",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "3.4rem",
                  fontWeight: 900,
                }}
              >
                {(selectedPerson?.full_name || "U")[0].toUpperCase()}
              </div>
            )}
          </div>

          <div style={{ fontSize: `${Math.round(nameSize * 0.42)}px`, fontWeight: 900 }}>
            {selectedPerson?.full_name || "Select a Member"}
          </div>
          {selectedPerson?.area_city_name && (
            <div style={{ color: primaryColor, fontWeight: 700, fontSize: "0.86rem", marginBottom: "1rem" }}>
              📍 {selectedPerson.area_city_name.toUpperCase()}
            </div>
          )}

          <div
            style={{
              background: isDarkPreview ? "rgba(255,255,255,0.08)" : "#FFFFFF",
              border: `2px solid ${primaryColor}`,
              borderRadius: 16,
              padding: "1.1rem",
              fontSize: "0.95rem",
              fontWeight: 500,
            }}
          >
            &ldquo;{wishMessage}&rdquo;
          </div>

          <div style={{ marginTop: "1rem", color: primaryColor, fontWeight: 800, fontSize: "0.9rem" }}>
            🎂 {birthDate} &bull; {clubName}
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
