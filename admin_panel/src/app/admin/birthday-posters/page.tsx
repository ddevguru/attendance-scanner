"use client";

import { ChangeEvent, FormEvent, MouseEvent, useEffect, useRef, useState } from "react";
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

interface CanvasElement {
  id: string;
  kind: "text" | "sticker" | "logo";
  content: string; // text string, emoji, or image dataUrl
  x: number; // percentage 0..100
  y: number; // percentage 0..100
  size: number; // px on 1080x1350 canvas
  color: string;
}

const TEMPLATES = [
  {
    id: "gala_gold",
    name: "Canva Gold Gala",
    tag: "Luxury Frame",
    bg1: "#090D16",
    bg2: "#1C1917",
    primary: "#F59E0B",
    accent: "#FDE68A",
    text: "#FFFFFF",
  },
  {
    id: "stadium_hero",
    name: "Cricket Stadium Pro",
    tag: "Sport Stripes",
    bg1: "#0F172A",
    bg2: "#1E293B",
    primary: "#F97316",
    accent: "#FB923C",
    text: "#FFFFFF",
  },
  {
    id: "editorial_magazine",
    name: "Canva Editorial",
    tag: "Split Color",
    bg1: "#F8FAFC",
    bg2: "#EEF2FF",
    primary: "#4F46E5",
    accent: "#7C3AED",
    text: "#0F172A",
  },
  {
    id: "festive_party",
    name: "Festive Celebration",
    tag: "Vibrant Arc",
    bg1: "#FFF1F2",
    bg2: "#FFE4E6",
    primary: "#E11D48",
    accent: "#FB7185",
    text: "#1F2937",
  },
];

const STICKERS = ["👑", "🎂", "🏏", "🏆", "🎉", "⭐", "🔥", "🎈"];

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
  const [templateId, setTemplateId] = useState("gala_gold");
  const [clubName, setClubName] = useState("DEVPUR CRICKET CLUB");
  const [wishTitle, setWishTitle] = useState("HAPPY BIRTHDAY");
  const [wishMessage, setWishMessage] = useState(
    "Wishing you a smashing year ahead filled with big runs, good health, and endless joy!"
  );
  const [autoSend, setAutoSend] = useState(true);
  const [sendToGroups, setSendToGroups] = useState(true);

  const [bg1, setBg1] = useState("#090D16");
  const [bg2, setBg2] = useState("#1C1917");
  const [primaryColor, setPrimaryColor] = useState("#F59E0B");
  const [accentColor, setAccentColor] = useState("#FDE68A");
  const [textColor, setTextColor] = useState("#FFFFFF");
  const [fontFamily, setFontFamily] = useState(FONT_OPTIONS[0].value);
  const [frameShape, setFrameShape] = useState<"circle" | "rounded">("circle");

  // Canva-like draggable elements
  const [elements, setElements] = useState<CanvasElement[]>([
    { id: "init-crown", kind: "sticker", content: "👑", x: 50, y: 24, size: 64, color: "#F59E0B" },
  ]);
  const [selectedElemId, setSelectedElemId] = useState<string | null>("init-crown");
  const [newText, setNewText] = useState("");
  const previewRef = useRef<HTMLDivElement | null>(null);
  const draggingIdRef = useRef<string | null>(null);

  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [saving, setSaving] = useState(false);

  const selectedPerson = candidates.find((c) => c.id === selectedId) || null;
  const activePhoto = customPhoto || selectedPerson?.profile_photo || null;
  const selectedElem = elements.find((e) => e.id === selectedElemId) || null;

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
    setBg1(t.bg1);
    setBg2(t.bg2);
    setPrimaryColor(t.primary);
    setAccentColor(t.accent);
    setTextColor(t.text);
  }

  function handleCustomPhotoUpload(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => setCustomPhoto(String(reader.result));
    reader.readAsDataURL(f);
  }

  function handleAddLogo(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      const id = `logo-${Date.now()}`;
      setElements((prev) => [
        ...prev,
        { id, kind: "logo", content: String(reader.result), x: 82, y: 12, size: 120, color: "#FFFFFF" },
      ]);
      setSelectedElemId(id);
    };
    reader.readAsDataURL(f);
  }

  function addCustomText() {
    if (!newText.trim()) return;
    const id = `txt-${Date.now()}`;
    setElements((prev) => [
      ...prev,
      { id, kind: "text", content: newText.trim(), x: 50, y: 88, size: 36, color: accentColor },
    ]);
    setSelectedElemId(id);
    setNewText("");
  }

  function addSticker(emoji: string) {
    const id = `stk-${Date.now()}`;
    setElements((prev) => [
      ...prev,
      { id, kind: "sticker", content: emoji, x: 20 + (prev.length * 11) % 60, y: 30, size: 68, color: primaryColor },
    ]);
    setSelectedElemId(id);
  }

  function handlePointerMove(e: MouseEvent<HTMLDivElement>) {
    if (!draggingIdRef.current || !previewRef.current) return;
    const rect = previewRef.current.getBoundingClientRect();
    const x = Math.max(5, Math.min(95, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(5, Math.min(95, ((e.clientY - rect.top) / rect.height) * 100));
    const id = draggingIdRef.current;
    setElements((prev) => prev.map((el) => (el.id === id ? { ...el, x, y } : el)));
  }

  async function renderPosterDataUrl(): Promise<string> {
    const W = 1080;
    const H = 1350;
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    if (!ctx) return "";

    // 1. Background gradient
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, bg1);
    grad.addColorStop(1, bg2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // 2. Canva-style layered geometric decorations per template
    if (templateId === "stadium_hero") {
      ctx.fillStyle = primaryColor;
      ctx.globalAlpha = 0.16;
      for (let i = -2; i < 6; i++) {
        ctx.beginPath();
        ctx.moveTo(i * 220, 0);
        ctx.lineTo(i * 220 + 110, 0);
        ctx.lineTo(i * 220 - 190, H);
        ctx.lineTo(i * 220 - 300, H);
        ctx.closePath();
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else if (templateId === "editorial_magazine") {
      ctx.fillStyle = primaryColor;
      ctx.fillRect(0, 0, W, 380);
      ctx.fillStyle = "rgba(255,255,255,0.08)";
      ctx.font = `900 180px ${fontFamily}`;
      ctx.textAlign = "center";
      ctx.fillText("BDAY", W / 2, 240);
    } else if (templateId === "festive_party") {
      ctx.fillStyle = primaryColor;
      ctx.beginPath();
      ctx.arc(0, 0, 260, 0, Math.PI * 2);
      ctx.arc(W, 0, 220, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Gala Gold double geometric border
      ctx.strokeStyle = primaryColor;
      ctx.lineWidth = 4;
      ctx.strokeRect(36, 36, W - 72, H - 72);
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(52, 52, W - 104, H - 104);
    }

    // Radial spotlight behind portrait
    const glow = ctx.createRadialGradient(W / 2, 510, 30, W / 2, 510, 380);
    glow.addColorStop(0, `${primaryColor}55`);
    glow.addColorStop(1, "transparent");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 120, W, 820);

    // 3. Club Pill & Main Title
    ctx.fillStyle = primaryColor;
    ctx.beginPath();
    ctx.roundRect(W / 2 - 260, 82, 520, 52, 999);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = `800 24px ${fontFamily}`;
    ctx.textAlign = "center";
    ctx.fillText(clubName.toUpperCase(), W / 2, 116);

    ctx.fillStyle = templateId === "editorial_magazine" ? "#FFFFFF" : accentColor;
    ctx.font = `900 76px ${fontFamily}`;
    ctx.fillText(wishTitle.toUpperCase(), W / 2, 232);

    // 4. Portrait with double ring
    const cx = W / 2;
    const cy = 505;
    const r = 195;
    ctx.strokeStyle = primaryColor;
    ctx.lineWidth = 14;
    ctx.beginPath();
    if (frameShape === "circle") ctx.arc(cx, cy, r + 14, 0, Math.PI * 2);
    else ctx.roundRect(cx - r - 14, cy - r - 14, (r + 14) * 2, (r + 14) * 2, 48);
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
        if (frameShape === "circle") ctx.arc(cx, cy, r, 0, Math.PI * 2);
        else ctx.roundRect(cx - r, cy - r, r * 2, r * 2, 38);
        ctx.clip();
        ctx.drawImage(img, cx - r, cy - r, r * 2, r * 2);
        ctx.restore();
      } catch {
        ctx.fillStyle = primaryColor;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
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

    // 5. Name Ribbon
    ctx.fillStyle = primaryColor;
    ctx.beginPath();
    ctx.roundRect(140, 740, W - 280, 92, 18);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = `900 50px ${fontFamily}`;
    ctx.fillText(selectedPerson?.full_name || "Member Name", W / 2, 803);

    if (selectedPerson?.area_city_name) {
      ctx.fillStyle = primaryColor;
      ctx.font = `700 28px ${fontFamily}`;
      ctx.fillText(`📍 ${selectedPerson.area_city_name.toUpperCase()}`, W / 2, 875);
    }

    // 6. Message Box
    ctx.fillStyle = textColor === "#FFFFFF" ? "rgba(255,255,255,0.08)" : "#FFFFFF";
    ctx.strokeStyle = primaryColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(90, 915, W - 180, 240, 24);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = textColor;
    ctx.font = `600 30px ${fontFamily}`;
    const words = wishMessage.split(" ");
    let line = "";
    let y = 988;
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > W - 250) {
        ctx.fillText(line, W / 2, y);
        line = w;
        y += 44;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, W / 2, y);

    // 7. Custom Canva-style Draggable Elements (Text, Stickers, Logo)
    for (const el of elements) {
      const ex = (el.x / 100) * W;
      const ey = (el.y / 100) * H;
      if (el.kind === "logo") {
        try {
          const logoImg = await new Promise<HTMLImageElement>((resolve, reject) => {
            const i = new Image();
            i.onload = () => resolve(i);
            i.onerror = reject;
            i.src = el.content;
          });
          ctx.drawImage(logoImg, ex - el.size / 2, ey - el.size / 2, el.size, el.size);
        } catch {}
      } else if (el.kind === "sticker") {
        ctx.font = `${el.size}px sans-serif`;
        ctx.textAlign = "center";
        ctx.fillText(el.content, ex, ey + el.size * 0.35);
      } else {
        ctx.fillStyle = el.color;
        ctx.font = `800 ${el.size}px ${fontFamily}`;
        ctx.textAlign = "center";
        ctx.fillText(el.content, ex, ey);
      }
    }

    ctx.fillStyle = primaryColor;
    ctx.font = `800 24px ${fontFamily}`;
    ctx.textAlign = "center";
    ctx.fillText(`🎂 ${birthDate}  •  ${clubName}`, W / 2, 1275);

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
          style_config: { bg1, bg2, primaryColor, accentColor, textColor, fontFamily, frameShape, elements },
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
      const res = await adminFetch<{ message: string }>(`/admin/birthday-posters/${id}/send-now`, { method: "POST" });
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
    <AdminShell title="Canva-Style Birthday Poster Studio">
      {msg && <div className="alertSuccess">{msg}</div>}
      {err && <div className="alertError">{err}</div>}

      {/* Canva Template Selector */}
      <div className="card" style={{ marginBottom: "1.25rem", display: "grid", gap: "1rem" }}>
        <div>
          <h2 style={{ fontSize: "1.08rem", fontWeight: 800 }}>1. Choose Canva-Style Template</h2>
          <p style={{ fontSize: "0.84rem", color: "var(--text-muted)" }}>
            Add custom text, upload your club logo, drop stickers, and drag them anywhere on the poster preview!
          </p>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(185px, 1fr))", gap: "0.85rem" }}>
          {TEMPLATES.map((t) => {
            const active = templateId === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => applyTemplate(t.id)}
                style={{
                  background: `linear-gradient(135deg, ${t.bg1}, ${t.bg2})`,
                  color: t.text,
                  border: active ? `3px solid ${t.primary}` : "1px solid var(--border)",
                  borderRadius: 14,
                  padding: "1rem",
                  textAlign: "left",
                  cursor: "pointer",
                }}
              >
                <span style={{ fontSize: "0.68rem", fontWeight: 800, background: t.primary, color: "#fff", padding: "0.18rem 0.55rem", borderRadius: 999 }}>
                  {t.tag}
                </span>
                <div style={{ fontWeight: 800, fontSize: "0.96rem", marginTop: "0.5rem" }}>{t.name}</div>
              </button>
            );
          })}
        </div>

        {/* Canva Element Adder Toolbar */}
        <div style={{ borderTop: "1px solid var(--border)", paddingTop: "0.9rem", display: "grid", gap: "0.75rem" }}>
          <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap", alignItems: "center" }}>
            <input
              className="input"
              style={{ maxWidth: 260 }}
              placeholder="Add custom text (e.g. Vice Captain)..."
              value={newText}
              onChange={(e) => setNewText(e.target.value)}
            />
            <button type="button" className="btn btnPrimary" onClick={addCustomText}>
              + Add Text Layer
            </button>
            <label className="btn btnOutline" style={{ cursor: "pointer" }}>
              + Upload Logo
              <input type="file" accept="image/*" style={{ display: "none" }} onChange={handleAddLogo} />
            </label>
            <div style={{ display: "flex", gap: "0.35rem", flexWrap: "wrap" }}>
              {STICKERS.map((s) => (
                <button
                  key={s}
                  type="button"
                  className="btn btnOutline"
                  style={{ padding: "0.4rem 0.6rem", fontSize: "1.1rem" }}
                  onClick={() => addSticker(s)}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          {selectedElem && (
            <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", alignItems: "center", background: "#f8fafc", padding: "0.65rem 0.9rem", borderRadius: 10, border: "1px solid var(--border)" }}>
              <span style={{ fontSize: "0.82rem", fontWeight: 700 }}>
                Selected Element ({selectedElem.kind}):
              </span>
              <label style={{ fontSize: "0.8rem" }}>
                Size ({selectedElem.size}px)
                <input
                  type="range"
                  min={24}
                  max={180}
                  value={selectedElem.size}
                  onChange={(e) => {
                    const size = Number(e.target.value);
                    setElements((prev) => prev.map((el) => (el.id === selectedElem.id ? { ...el, size } : el)));
                  }}
                  style={{ marginLeft: 8 }}
                />
              </label>
              {selectedElem.kind === "text" && (
                <input
                  type="color"
                  value={selectedElem.color}
                  onChange={(e) => {
                    const color = e.target.value;
                    setElements((prev) => prev.map((el) => (el.id === selectedElem.id ? { ...el, color } : el)));
                  }}
                />
              )}
              <button
                type="button"
                className="btn btnDanger"
                style={{ padding: "0.35rem 0.75rem" }}
                onClick={() => {
                  setElements((prev) => prev.filter((el) => el.id !== selectedElem.id));
                  setSelectedElemId(null);
                }}
              >
                Delete Element
              </button>
            </div>
          )}
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))", gap: "1.25rem", alignItems: "start" }}>
        {/* Left: Member, Colors & Schedule */}
        <div className="card">
          <h3 style={{ fontSize: "1.05rem", fontWeight: 700, marginBottom: "0.85rem" }}>
            2. Member Details, Colors &amp; Schedule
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

            <div className="formGrid">
              <div>
                <label style={{ fontSize: "0.82rem", fontWeight: 600 }}>Override Photo</label>
                <input type="file" accept="image/*" className="input" onChange={handleCustomPhotoUpload} />
              </div>
              <div>
                <label style={{ fontSize: "0.82rem", fontWeight: 600 }}>Birth Date</label>
                <input type="date" className="input" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} required />
              </div>
              <div>
                <label style={{ fontSize: "0.82rem", fontWeight: 600 }}>Club Name</label>
                <input className="input" value={clubName} onChange={(e) => setClubName(e.target.value)} required />
              </div>
              <div>
                <label style={{ fontSize: "0.82rem", fontWeight: 600 }}>Font Style</label>
                <select className="select" value={fontFamily} onChange={(e) => setFontFamily(e.target.value)}>
                  {FONT_OPTIONS.map((f) => (
                    <option key={f.label} value={f.value}>{f.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label style={{ fontSize: "0.82rem", fontWeight: 600 }}>Frame Shape</label>
                <select className="select" value={frameShape} onChange={(e) => setFrameShape(e.target.value as "circle" | "rounded")}>
                  <option value="circle">Circle Halo</option>
                  <option value="rounded">Rounded Portrait</option>
                </select>
              </div>
              <div>
                <label style={{ fontSize: "0.82rem", fontWeight: 600 }}>Primary Color</label>
                <input type="color" className="input" style={{ height: 40, padding: 4 }} value={primaryColor} onChange={(e) => setPrimaryColor(e.target.value)} />
              </div>
              <div>
                <label style={{ fontSize: "0.82rem", fontWeight: 600 }}>Bg Start</label>
                <input type="color" className="input" style={{ height: 40, padding: 4 }} value={bg1} onChange={(e) => setBg1(e.target.value)} />
              </div>
              <div>
                <label style={{ fontSize: "0.82rem", fontWeight: 600 }}>Bg End</label>
                <input type="color" className="input" style={{ height: 40, padding: 4 }} value={bg2} onChange={(e) => setBg2(e.target.value)} />
              </div>
              <div>
                <label style={{ fontSize: "0.82rem", fontWeight: 600 }}>Text Color</label>
                <input type="color" className="input" style={{ height: 40, padding: 4 }} value={textColor} onChange={(e) => setTextColor(e.target.value)} />
              </div>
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
                <label style={{ fontSize: "0.82rem", fontWeight: 600 }}>Also Send to Groups</label>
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

        {/* Right: Draggable Canva-Style Canvas Preview */}
        <div
          ref={previewRef}
          onMouseMove={handlePointerMove}
          onMouseUp={() => {
            draggingIdRef.current = null;
          }}
          onMouseLeave={() => {
            draggingIdRef.current = null;
          }}
          className="card"
          style={{
            background: `linear-gradient(145deg, ${bg1} 0%, ${bg2} 100%)`,
            color: textColor,
            border: `3px solid ${primaryColor}`,
            textAlign: "center",
            padding: "2rem 1.5rem",
            fontFamily,
            position: "relative",
            overflow: "hidden",
            userSelect: "none",
            minHeight: 560,
          }}
        >
          <span style={{ background: primaryColor, color: "#fff", padding: "0.35rem 1.1rem", borderRadius: 999, fontSize: "0.76rem", fontWeight: 800 }}>
            {clubName.toUpperCase()}
          </span>

          <h2 style={{ color: templateId === "editorial_magazine" ? primaryColor : accentColor, fontSize: "1.95rem", fontWeight: 900, marginTop: "0.9rem", marginBottom: "1.1rem" }}>
            {wishTitle.toUpperCase()}
          </h2>

          <div style={{ display: "inline-block", padding: 6, borderRadius: frameShape === "circle" ? "50%" : "26px", border: `4px solid ${primaryColor}`, boxShadow: `0 0 36px ${primaryColor}55`, marginBottom: "0.9rem" }}>
            {activePhoto ? (
              <img
                src={activePhoto}
                alt={selectedPerson?.full_name || "Member"}
                style={{ width: 150, height: 150, borderRadius: frameShape === "circle" ? "50%" : "20px", objectFit: "cover", display: "block" }}
              />
            ) : (
              <div style={{ width: 150, height: 150, borderRadius: frameShape === "circle" ? "50%" : "20px", background: primaryColor, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "3.2rem", fontWeight: 900 }}>
                {(selectedPerson?.full_name || "U")[0].toUpperCase()}
              </div>
            )}
          </div>

          <div style={{ background: primaryColor, color: "#fff", padding: "0.55rem 1.25rem", borderRadius: 12, fontWeight: 900, fontSize: "1.3rem", maxWidth: 320, margin: "0 auto 0.5rem" }}>
            {selectedPerson?.full_name || "Select a Member"}
          </div>

          {selectedPerson?.area_city_name && (
            <div style={{ color: primaryColor, fontWeight: 700, fontSize: "0.84rem", marginBottom: "0.85rem" }}>
              📍 {selectedPerson.area_city_name.toUpperCase()}
            </div>
          )}

          <div style={{ background: textColor === "#FFFFFF" ? "rgba(255,255,255,0.08)" : "#FFFFFF", border: `2px solid ${primaryColor}`, borderRadius: 14, padding: "0.95rem", fontSize: "0.92rem", fontWeight: 500 }}>
            &ldquo;{wishMessage}&rdquo;
          </div>

          <div style={{ marginTop: "0.9rem", color: primaryColor, fontWeight: 800, fontSize: "0.85rem" }}>
            🎂 {birthDate} &bull; {clubName}
          </div>

          {/* Draggable Canva Elements */}
          {elements.map((el) => (
            <div
              key={el.id}
              onMouseDown={() => {
                draggingIdRef.current = el.id;
                setSelectedElemId(el.id);
              }}
              title="Drag to move"
              style={{
                position: "absolute",
                left: `${el.x}%`,
                top: `${el.y}%`,
                transform: "translate(-50%, -50%)",
                cursor: "grab",
                outline: selectedElemId === el.id ? `2px dashed ${primaryColor}` : "none",
                padding: 4,
                borderRadius: 6,
                zIndex: 10,
              }}
            >
              {el.kind === "logo" ? (
                <img src={el.content} alt="Logo" style={{ width: Math.round(el.size * 0.45), height: Math.round(el.size * 0.45), objectFit: "contain", pointerEvents: "none" }} />
              ) : el.kind === "sticker" ? (
                <span style={{ fontSize: `${Math.round(el.size * 0.45)}px` }}>{el.content}</span>
              ) : (
                <span style={{ fontSize: `${Math.round(el.size * 0.45)}px`, fontWeight: 800, color: el.color }}>{el.content}</span>
              )}
            </div>
          ))}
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
