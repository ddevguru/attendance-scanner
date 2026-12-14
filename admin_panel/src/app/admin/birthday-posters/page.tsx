"use client";

import { ChangeEvent, FormEvent, MouseEvent, useCallback, useEffect, useRef, useState } from "react";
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
  kind: "text" | "sticker" | "logo" | "shape";
  content: string;
  x: number;
  y: number;
  size: number;
  rotate: number;
  color: string;
}

type StudioTab = "templates" | "text" | "elements" | "layers";

const TEMPLATES = [
  {
    id: "gala_gold",
    name: "Royal Gold Gala",
    bg1: "#070B14",
    bg2: "#1C1917",
    primary: "#F59E0B",
    accent: "#FDE68A",
    text: "#FFFFFF",
  },
  {
    id: "stadium_hero",
    name: "Cricket Stadium Pro",
    bg1: "#0F172A",
    bg2: "#1E293B",
    primary: "#F97316",
    accent: "#FED7AA",
    text: "#FFFFFF",
  },
  {
    id: "editorial_magazine",
    name: "Canva Editorial",
    bg1: "#F8FAFC",
    bg2: "#E0E7FF",
    primary: "#4F46E5",
    accent: "#C7D2FE",
    text: "#0F172A",
  },
  {
    id: "festive_party",
    name: "Festive Bloom",
    bg1: "#FFF1F2",
    bg2: "#FFE4E6",
    primary: "#E11D48",
    accent: "#FECDD3",
    text: "#1F2937",
  },
];

const STICKERS = ["👑", "🎂", "🏏", "🏆", "🎉", "⭐", "🔥", "🎈", "🥳", "💐"];

const FONT_OPTIONS = [
  { label: "Modern Sans", value: "Plus Jakarta Sans, Arial, sans-serif" },
  { label: "Sport Impact", value: "Impact, Arial Black, sans-serif" },
  { label: "Classic Serif", value: "Georgia, serif" },
  { label: "Bold Geometric", value: "Trebuchet MS, sans-serif" },
];

export default function BirthdayPostersPage() {
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [posters, setPosters] = useState<SavedBirthdayPoster[]>([]);
  const [activeTab, setActiveTab] = useState<StudioTab>("templates");

  const [selectedId, setSelectedId] = useState("");
  const [customPhoto, setCustomPhoto] = useState<string | null>(null);
  const [birthDate, setBirthDate] = useState("2000-01-01");
  const [templateId, setTemplateId] = useState("gala_gold");
  const [clubName, setClubName] = useState("DEVPUR CRICKET CLUB");
  const [wishTitle, setWishTitle] = useState("BIRTHDAY");
  const [wishMessage, setWishMessage] = useState(
    "Wishing you a smashing year ahead filled with big runs, good health, and endless joy!"
  );
  const [autoSend, setAutoSend] = useState(true);
  const [sendToGroups, setSendToGroups] = useState(true);

  const [bg1, setBg1] = useState("#070B14");
  const [bg2, setBg2] = useState("#1C1917");
  const [primaryColor, setPrimaryColor] = useState("#F59E0B");
  const [accentColor, setAccentColor] = useState("#FDE68A");
  const [textColor, setTextColor] = useState("#FFFFFF");
  const [fontFamily, setFontFamily] = useState(FONT_OPTIONS[0].value);
  const [frameShape, setFrameShape] = useState<"circle" | "rounded">("circle");

  const [elements, setElements] = useState<CanvasElement[]>([]);
  const [selectedElemId, setSelectedElemId] = useState<string | null>(null);
  const [newText, setNewText] = useState("");

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const artboardRef = useRef<HTMLDivElement | null>(null);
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
        { id, kind: "logo", content: String(reader.result), x: 84, y: 12, size: 120, rotate: 0, color: "#FFFFFF" },
      ]);
      setSelectedElemId(id);
    };
    reader.readAsDataURL(f);
  }

  function addCustomText(preset?: string) {
    const txt = (preset ?? newText).trim();
    if (!txt) return;
    const id = `txt-${Date.now()}`;
    setElements((prev) => [
      ...prev,
      { id, kind: "text", content: txt, x: 50, y: 88, size: 38, rotate: 0, color: accentColor },
    ]);
    setSelectedElemId(id);
    if (!preset) setNewText("");
  }

  function addSticker(emoji: string) {
    const id = `stk-${Date.now()}`;
    setElements((prev) => [
      ...prev,
      { id, kind: "sticker", content: emoji, x: 22 + (prev.length * 11) % 56, y: 32, size: 70, rotate: 0, color: primaryColor },
    ]);
    setSelectedElemId(id);
  }

  function addShape(shapeType: "PILL_BADGE" | "STARBURST" | "RIBBON") {
    const id = `shp-${Date.now()}`;
    setElements((prev) => [
      ...prev,
      { id, kind: "shape", content: shapeType, x: 50, y: 18, size: 160, rotate: 0, color: primaryColor },
    ]);
    setSelectedElemId(id);
  }

  function deleteElement(id: string) {
    setElements((prev) => prev.filter((el) => el.id !== id));
    if (selectedElemId === id) setSelectedElemId(null);
  }

  function duplicateElement(el: CanvasElement) {
    const id = `dup-${Date.now()}`;
    setElements((prev) => [
      ...prev,
      { ...el, id, x: Math.min(90, el.x + 6), y: Math.min(90, el.y + 6) },
    ]);
    setSelectedElemId(id);
  }

  function handlePointerMove(e: MouseEvent<HTMLDivElement>) {
    if (!draggingIdRef.current || !artboardRef.current) return;
    const rect = artboardRef.current.getBoundingClientRect();
    const x = Math.max(4, Math.min(96, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(4, Math.min(96, ((e.clientY - rect.top) / rect.height) * 100));
    const id = draggingIdRef.current;
    setElements((prev) => prev.map((el) => (el.id === id ? { ...el, x, y } : el)));
  }

  // Shared Canva-grade 1080x1350 Artwork Renderer
  const drawCanvaPoster = useCallback(
    async (ctx: CanvasRenderingContext2D, includeCustomElements: boolean) => {
      const W = 1080;
      const H = 1350;

      // 1. Rich Multi-Stop Background
      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, bg1);
      grad.addColorStop(1, bg2);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // 2. Sunburst Rays behind portrait (Canva signature effect)
      ctx.save();
      ctx.translate(W / 2, 520);
      for (let i = 0; i < 24; i++) {
        ctx.rotate((Math.PI * 2) / 24);
        ctx.fillStyle = primaryColor;
        ctx.globalAlpha = i % 2 === 0 ? 0.07 : 0.02;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-90, -900);
        ctx.lineTo(90, -900);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      ctx.globalAlpha = 1;

      // 3. Template-specific Canva Vector Artwork
      if (templateId === "stadium_hero") {
        ctx.fillStyle = primaryColor;
        ctx.globalAlpha = 0.14;
        for (let i = -2; i < 6; i++) {
          ctx.beginPath();
          ctx.moveTo(i * 220, 0);
          ctx.lineTo(i * 220 + 95, 0);
          ctx.lineTo(i * 220 - 210, H);
          ctx.lineTo(i * 220 - 305, H);
          ctx.closePath();
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      } else if (templateId === "editorial_magazine") {
        ctx.fillStyle = primaryColor;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(W, 0);
        ctx.lineTo(W, 380);
        ctx.lineTo(0, 460);
        ctx.closePath();
        ctx.fill();
      } else if (templateId === "festive_party") {
        // Festive corner balloons & arcs
        const balloonColors = [primaryColor, "#F59E0B", "#38BDF8", "#10B981"];
        [
          { x: 110, y: 140, r: 58 },
          { x: 185, y: 210, r: 46 },
          { x: W - 110, y: 140, r: 58 },
          { x: W - 185, y: 210, r: 46 },
        ].forEach((b, idx) => {
          ctx.fillStyle = balloonColors[idx % balloonColors.length];
          ctx.beginPath();
          ctx.ellipse(b.x, b.y, b.r * 0.85, b.r, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "rgba(255,255,255,0.45)";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(b.x, b.y + b.r);
          ctx.quadraticCurveTo(b.x + 15, b.y + b.r + 60, b.x - 10, b.y + b.r + 120);
          ctx.stroke();
        });
      }

      // 4. Golden Bokeh & Sparkle Particles
      for (let i = 0; i < 48; i++) {
        const bx = ((i * 211) % (W - 60)) + 30;
        const by = ((i * 293) % (H - 60)) + 30;
        const br = (i % 5) * 7 + 6;
        ctx.fillStyle = i % 2 === 0 ? primaryColor : accentColor;
        ctx.globalAlpha = 0.14 + (i % 3) * 0.06;
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // 5. Ornate Double Foil Border + Corner Brackets
      ctx.strokeStyle = primaryColor;
      ctx.lineWidth = 5;
      ctx.strokeRect(32, 32, W - 64, H - 64);
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 1.8;
      ctx.strokeRect(48, 48, W - 96, H - 96);

      // 6. Club Badge Ribbon
      ctx.fillStyle = primaryColor;
      ctx.beginPath();
      ctx.roundRect(W / 2 - 250, 74, 500, 48, 999);
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.font = `800 22px ${fontFamily}`;
      ctx.textAlign = "center";
      ctx.fillText(clubName.toUpperCase(), W / 2, 106);

      // 7. Canva Script + Bold Display Heading ("Happy" script + "BIRTHDAY" display)
      ctx.fillStyle = templateId === "editorial_magazine" ? "#FFFFFF" : accentColor;
      ctx.font = `italic 700 62px Georgia, serif`;
      ctx.fillText("Happy", W / 2, 192);

      ctx.fillStyle = templateId === "editorial_magazine" ? "#FFFFFF" : primaryColor;
      ctx.font = `900 94px ${fontFamily}`;
      ctx.fillText(wishTitle.toUpperCase(), W / 2, 278);

      // 8. Radial Halo Glow + Portrait Frame
      const cx = W / 2;
      const cy = 535;
      const r = 195;

      const halo = ctx.createRadialGradient(cx, cy, r * 0.6, cx, cy, r + 140);
      halo.addColorStop(0, `${primaryColor}66`);
      halo.addColorStop(1, "transparent");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, r + 140, 0, Math.PI * 2);
      ctx.fill();

      // Outer dashed gold ring + solid ring
      ctx.save();
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 4;
      ctx.setLineDash([14, 10]);
      ctx.beginPath();
      ctx.arc(cx, cy, r + 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      ctx.strokeStyle = primaryColor;
      ctx.lineWidth = 14;
      ctx.beginPath();
      if (frameShape === "circle") ctx.arc(cx, cy, r + 10, 0, Math.PI * 2);
      else ctx.roundRect(cx - r - 10, cy - r - 10, (r + 10) * 2, (r + 10) * 2, 48);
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

      // 9. Angled Name Ribbon Banner
      ctx.save();
      ctx.fillStyle = primaryColor;
      ctx.beginPath();
      ctx.roundRect(120, 760, W - 240, 96, 20);
      ctx.fill();
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = "#FFFFFF";
      ctx.font = `900 50px ${fontFamily}`;
      ctx.fillText(selectedPerson?.full_name || "Member Name", W / 2, 825);
      ctx.restore();

      if (selectedPerson?.area_city_name) {
        ctx.fillStyle = accentColor;
        ctx.font = `700 28px ${fontFamily}`;
        ctx.fillText(`📍 ${selectedPerson.area_city_name.toUpperCase()}`, W / 2, 898);
      }

      // 10. Glassmorphic / Shadowed Wish Card
      ctx.fillStyle = textColor === "#FFFFFF" ? "rgba(255,255,255,0.08)" : "#FFFFFF";
      ctx.strokeStyle = primaryColor;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(90, 930, W - 180, 235, 24);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = textColor;
      ctx.font = `600 30px ${fontFamily}`;
      const words = wishMessage.split(" ");
      let line = "";
      let y = 1002;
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

      // 11. Custom Draggable Elements (only when exporting final PNG)
      if (includeCustomElements) {
        for (const el of elements) {
          const ex = (el.x / 100) * W;
          const ey = (el.y / 100) * H;
          ctx.save();
          ctx.translate(ex, ey);
          ctx.rotate((el.rotate * Math.PI) / 180);

          if (el.kind === "logo") {
            try {
              const logoImg = await new Promise<HTMLImageElement>((resolve, reject) => {
                const i = new Image();
                i.onload = () => resolve(i);
                i.onerror = reject;
                i.src = el.content;
              });
              ctx.drawImage(logoImg, -el.size / 2, -el.size / 2, el.size, el.size);
            } catch {}
          } else if (el.kind === "sticker") {
            ctx.font = `${el.size}px sans-serif`;
            ctx.textAlign = "center";
            ctx.fillText(el.content, 0, el.size * 0.35);
          } else if (el.kind === "shape") {
            ctx.fillStyle = el.color;
            if (el.content === "PILL_BADGE") {
              ctx.beginPath();
              ctx.roundRect(-el.size / 2, -24, el.size, 48, 999);
              ctx.fill();
            } else if (el.content === "RIBBON") {
              ctx.fillRect(-el.size / 2, -22, el.size, 44);
            } else {
              ctx.beginPath();
              ctx.arc(0, 0, el.size / 3, 0, Math.PI * 2);
              ctx.fill();
            }
          } else {
            ctx.fillStyle = el.color;
            ctx.font = `800 ${el.size}px ${fontFamily}`;
            ctx.textAlign = "center";
            ctx.fillText(el.content, 0, 0);
          }
          ctx.restore();
        }
      }

      ctx.fillStyle = primaryColor;
      ctx.font = `800 24px ${fontFamily}`;
      ctx.textAlign = "center";
      ctx.fillText(`🎂 ${birthDate}  •  ${clubName}`, W / 2, 1265);
    },
    [
      bg1,
      bg2,
      primaryColor,
      accentColor,
      textColor,
      templateId,
      fontFamily,
      clubName,
      wishTitle,
      frameShape,
      activePhoto,
      selectedPerson,
      wishMessage,
      elements,
      birthDate,
    ]
  );

  // Live render Canva artwork directly onto the Artboard <canvas>
  useEffect(() => {
    const c = previewCanvasRef.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    drawCanvaPoster(ctx, false);
  }, [drawCanvaPoster]);

  async function renderPosterDataUrl(): Promise<string> {
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext("2d");
    if (!ctx) return "";
    await drawCanvaPoster(ctx, true);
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

      {selectedElem && (
        <div className="card" style={{ marginBottom: "1rem", padding: "0.75rem 1.1rem", display: "flex", gap: "0.9rem", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", borderColor: "var(--primary)" }}>
          <div style={{ display: "flex", gap: "0.85rem", flexWrap: "wrap", alignItems: "center" }}>
            <strong style={{ fontSize: "0.85rem", color: "var(--primary)" }}>
              Selected ({selectedElem.kind.toUpperCase()}):
            </strong>
            <label style={{ fontSize: "0.8rem" }}>
              Size ({selectedElem.size}px)
              <input
                type="range"
                min={24}
                max={220}
                value={selectedElem.size}
                onChange={(e) => {
                  const size = Number(e.target.value);
                  setElements((prev) => prev.map((el) => (el.id === selectedElem.id ? { ...el, size } : el)));
                }}
                style={{ marginLeft: 6 }}
              />
            </label>
            <label style={{ fontSize: "0.8rem" }}>
              Rotate ({selectedElem.rotate}&deg;)
              <input
                type="range"
                min={-45}
                max={45}
                value={selectedElem.rotate}
                onChange={(e) => {
                  const rotate = Number(e.target.value);
                  setElements((prev) => prev.map((el) => (el.id === selectedElem.id ? { ...el, rotate } : el)));
                }}
                style={{ marginLeft: 6 }}
              />
            </label>
            {(selectedElem.kind === "text" || selectedElem.kind === "shape") && (
              <input
                type="color"
                value={selectedElem.color}
                onChange={(e) => {
                  const color = e.target.value;
                  setElements((prev) => prev.map((el) => (el.id === selectedElem.id ? { ...el, color } : el)));
                }}
              />
            )}
          </div>
          <div style={{ display: "flex", gap: "0.5rem" }}>
            <button type="button" className="btn btnOutline" onClick={() => duplicateElement(selectedElem)}>
              Duplicate
            </button>
            <button type="button" className="btn btnDanger" onClick={() => deleteElement(selectedElem.id)}>
              Delete Element
            </button>
          </div>
        </div>
      )}

      {/* 3-Pane Canva Studio */}
      <div style={{ display: "grid", gridTemplateColumns: "310px 1fr 320px", gap: "1rem", alignItems: "start" }}>
        {/* Pane 1: Canva Left Tool Tabs */}
        <div className="card" style={{ padding: 0, overflow: "hidden" }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", background: "#0f172a", color: "#94a3b8" }}>
            {[
              { id: "templates" as const, label: "Templates" },
              { id: "text" as const, label: "Text" },
              { id: "elements" as const, label: "Elements" },
              { id: "layers" as const, label: `Layers (${elements.length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                style={{
                  padding: "0.75rem 0.4rem",
                  border: "none",
                  background: activeTab === tab.id ? "var(--primary)" : "transparent",
                  color: activeTab === tab.id ? "#fff" : "#94a3b8",
                  fontSize: "0.75rem",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div style={{ padding: "1rem", display: "grid", gap: "0.85rem" }}>
            {activeTab === "templates" && (
              <>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.6rem" }}>
                  {TEMPLATES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => applyTemplate(t.id)}
                      style={{
                        background: `linear-gradient(135deg, ${t.bg1}, ${t.bg2})`,
                        color: t.text,
                        border: templateId === t.id ? `3px solid ${t.primary}` : "1px solid var(--border)",
                        borderRadius: 12,
                        padding: "0.85rem 0.65rem",
                        textAlign: "left",
                        cursor: "pointer",
                      }}
                    >
                      <div style={{ width: 22, height: 6, borderRadius: 99, background: t.primary, marginBottom: 6 }} />
                      <div style={{ fontWeight: 800, fontSize: "0.8rem" }}>{t.name}</div>
                    </button>
                  ))}
                </div>
                <div className="formGrid">
                  <div>
                    <label style={{ fontSize: "0.75rem", fontWeight: 600 }}>Primary</label>
                    <input type="color" className="input" style={{ height: 36, padding: 2 }} value={primaryColor} onChange={(e) => setPrimaryColor(e.target.value)} />
                  </div>
                  <div>
                    <label style={{ fontSize: "0.75rem", fontWeight: 600 }}>Accent</label>
                    <input type="color" className="input" style={{ height: 36, padding: 2 }} value={accentColor} onChange={(e) => setAccentColor(e.target.value)} />
                  </div>
                  <div>
                    <label style={{ fontSize: "0.75rem", fontWeight: 600 }}>Bg Start</label>
                    <input type="color" className="input" style={{ height: 36, padding: 2 }} value={bg1} onChange={(e) => setBg1(e.target.value)} />
                  </div>
                  <div>
                    <label style={{ fontSize: "0.75rem", fontWeight: 600 }}>Bg End</label>
                    <input type="color" className="input" style={{ height: 36, padding: 2 }} value={bg2} onChange={(e) => setBg2(e.target.value)} />
                  </div>
                  <div>
                    <label style={{ fontSize: "0.75rem", fontWeight: 600 }}>Text Color</label>
                    <input type="color" className="input" style={{ height: 36, padding: 2 }} value={textColor} onChange={(e) => setTextColor(e.target.value)} />
                  </div>
                </div>
              </>
            )}

            {activeTab === "text" && (
              <>
                <input
                  className="input"
                  placeholder="Type custom text..."
                  value={newText}
                  onChange={(e) => setNewText(e.target.value)}
                />
                <button type="button" className="btn btnPrimary" onClick={() => addCustomText()}>
                  + Add Custom Text
                </button>
                <div style={{ display: "grid", gap: "0.45rem" }}>
                  <span style={{ fontSize: "0.76rem", fontWeight: 700, color: "var(--text-muted)" }}>Quick Headings</span>
                  {["ALL ROUNDER", "TEAM CAPTAIN", "MAN OF THE MATCH", "STAY BLESSED!"].map((preset) => (
                    <button key={preset} type="button" className="btn btnOutline" style={{ justifyContent: "flex-start" }} onClick={() => addCustomText(preset)}>
                      + {preset}
                    </button>
                  ))}
                </div>
              </>
            )}

            {activeTab === "elements" && (
              <>
                <label className="btn btnPrimary" style={{ cursor: "pointer" }}>
                  + Upload Logo / Graphic
                  <input type="file" accept="image/*" style={{ display: "none" }} onChange={handleAddLogo} />
                </label>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: "0.4rem" }}>
                  {STICKERS.map((s) => (
                    <button key={s} type="button" className="btn btnOutline" style={{ padding: "0.45rem", fontSize: "1.2rem" }} onClick={() => addSticker(s)}>
                      {s}
                    </button>
                  ))}
                </div>
                <div style={{ display: "grid", gap: "0.45rem" }}>
                  <span style={{ fontSize: "0.76rem", fontWeight: 700, color: "var(--text-muted)" }}>Shapes</span>
                  <button type="button" className="btn btnOutline" onClick={() => addShape("PILL_BADGE")}>+ Pill Badge</button>
                  <button type="button" className="btn btnOutline" onClick={() => addShape("RIBBON")}>+ Ribbon Strip</button>
                  <button type="button" className="btn btnOutline" onClick={() => addShape("STARBURST")}>+ Circle Accent</button>
                </div>
              </>
            )}

            {activeTab === "layers" && (
              <div style={{ display: "grid", gap: "0.5rem" }}>
                {elements.length === 0 && (
                  <p style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>No custom elements added yet.</p>
                )}
                {elements.map((el) => (
                  <div
                    key={el.id}
                    onClick={() => setSelectedElemId(el.id)}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      padding: "0.5rem 0.65rem",
                      borderRadius: 8,
                      border: selectedElemId === el.id ? "2px solid var(--primary)" : "1px solid var(--border)",
                      cursor: "pointer",
                      fontSize: "0.82rem",
                    }}
                  >
                    <span style={{ fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 165 }}>
                      {el.kind === "logo" ? "🖼 Uploaded Logo" : `${el.content}`}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteElement(el.id);
                      }}
                      style={{ border: "none", background: "#fee2e2", color: "#b91c1c", borderRadius: 6, padding: "0.2rem 0.5rem", fontWeight: 700, cursor: "pointer" }}
                    >
                      Delete
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Pane 2: Center Canva Artboard (Live 1080x1350 Artwork + Draggable Overlays) */}
        <div style={{ background: "#cbd5e1", padding: "1.5rem", borderRadius: 16, display: "flex", justifyContent: "center" }}>
          <div
            ref={artboardRef}
            onMouseMove={handlePointerMove}
            onMouseUp={() => {
              draggingIdRef.current = null;
            }}
            onMouseLeave={() => {
              draggingIdRef.current = null;
            }}
            style={{
              width: "100%",
              maxWidth: 440,
              aspectRatio: "4 / 5",
              position: "relative",
              borderRadius: 12,
              overflow: "hidden",
              userSelect: "none",
              boxShadow: "0 20px 50px rgba(15, 23, 42, 0.28)",
            }}
          >
            <canvas
              ref={previewCanvasRef}
              width={1080}
              height={1350}
              style={{ width: "100%", height: "100%", display: "block" }}
            />

            {/* Draggable Canva Elements */}
            {elements.map((el) => {
              const isSelected = selectedElemId === el.id;
              return (
                <div
                  key={el.id}
                  onMouseDown={(e) => {
                    e.stopPropagation();
                    draggingIdRef.current = el.id;
                    setSelectedElemId(el.id);
                  }}
                  style={{
                    position: "absolute",
                    left: `${el.x}%`,
                    top: `${el.y}%`,
                    transform: `translate(-50%, -50%) rotate(${el.rotate}deg)`,
                    cursor: "grab",
                    outline: isSelected ? "2px solid #38BDF8" : "none",
                    padding: 4,
                    borderRadius: 6,
                    zIndex: 10,
                  }}
                >
                  {isSelected && (
                    <button
                      type="button"
                      onMouseDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteElement(el.id);
                      }}
                      title="Delete element"
                      style={{
                        position: "absolute",
                        top: -10,
                        right: -10,
                        width: 22,
                        height: 22,
                        borderRadius: "50%",
                        border: "none",
                        background: "#ef4444",
                        color: "#fff",
                        fontWeight: 800,
                        fontSize: "0.75rem",
                        cursor: "pointer",
                        zIndex: 20,
                      }}
                    >
                      ×
                    </button>
                  )}

                  {el.kind === "logo" ? (
                    <img src={el.content} alt="Logo" style={{ width: Math.round(el.size * 0.41), height: Math.round(el.size * 0.41), objectFit: "contain", pointerEvents: "none" }} />
                  ) : el.kind === "sticker" ? (
                    <span style={{ fontSize: `${Math.round(el.size * 0.41)}px` }}>{el.content}</span>
                  ) : el.kind === "shape" ? (
                    <div
                      style={{
                        width: Math.round(el.size * 0.41),
                        height: el.content === "STARBURST" ? Math.round(el.size * 0.41) : 18,
                        borderRadius: el.content === "RIBBON" ? 4 : 999,
                        background: el.color,
                      }}
                    />
                  ) : (
                    <span style={{ fontSize: `${Math.round(el.size * 0.41)}px`, fontWeight: 800, color: el.color, whiteSpace: "nowrap" }}>
                      {el.content}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Pane 3: Member & Schedule Inspector */}
        <div className="card">
          <h3 style={{ fontSize: "1.02rem", fontWeight: 700, marginBottom: "0.75rem" }}>
            Member &amp; Schedule
          </h3>
          <form onSubmit={handleSave} style={{ display: "grid", gap: "0.75rem" }}>
            <div>
              <label style={{ fontSize: "0.78rem", fontWeight: 600 }}>Excel Member</label>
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
                    {c.full_name} ({c.area_city_name}) {c.profile_photo ? "📷" : ""}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label style={{ fontSize: "0.78rem", fontWeight: 600 }}>Override Photo</label>
              <input type="file" accept="image/*" className="input" onChange={handleCustomPhotoUpload} />
            </div>
            <div>
              <label style={{ fontSize: "0.78rem", fontWeight: 600 }}>Birth Date</label>
              <input type="date" className="input" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} required />
            </div>
            <div>
              <label style={{ fontSize: "0.78rem", fontWeight: 600 }}>Club Name</label>
              <input className="input" value={clubName} onChange={(e) => setClubName(e.target.value)} required />
            </div>
            <div>
              <label style={{ fontSize: "0.78rem", fontWeight: 600 }}>Wish Heading</label>
              <input className="input" value={wishTitle} onChange={(e) => setWishTitle(e.target.value)} required />
            </div>
            <div>
              <label style={{ fontSize: "0.78rem", fontWeight: 600 }}>Wish Message</label>
              <textarea className="input" rows={3} value={wishMessage} onChange={(e) => setWishMessage(e.target.value)} required />
            </div>
            <div className="formGrid">
              <div>
                <label style={{ fontSize: "0.78rem", fontWeight: 600 }}>Font Style</label>
                <select className="select" value={fontFamily} onChange={(e) => setFontFamily(e.target.value)}>
                  {FONT_OPTIONS.map((f) => (
                    <option key={f.label} value={f.value}>{f.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label style={{ fontSize: "0.78rem", fontWeight: 600 }}>Frame</label>
                <select className="select" value={frameShape} onChange={(e) => setFrameShape(e.target.value as "circle" | "rounded")}>
                  <option value="circle">Circle</option>
                  <option value="rounded">Rounded</option>
                </select>
              </div>
            </div>
            <div>
              <label style={{ fontSize: "0.78rem", fontWeight: 600 }}>Auto-Send on Birthday</label>
              <select className="select" value={autoSend ? "true" : "false"} onChange={(e) => setAutoSend(e.target.value === "true")}>
                <option value="true">Yes (Auto at 8:00 AM IST)</option>
                <option value="false">No (Manual Only)</option>
              </select>
            </div>
            <div>
              <label style={{ fontSize: "0.78rem", fontWeight: 600 }}>Send to WhatsApp Groups</label>
              <select className="select" value={sendToGroups ? "true" : "false"} onChange={(e) => setSendToGroups(e.target.value === "true")}>
                <option value="true">Yes (User + Groups)</option>
                <option value="false">User Only</option>
              </select>
            </div>

            <button type="submit" className="btn btnPrimary" disabled={saving || !selectedPerson}>
              {saving ? "Saving..." : "Save & Schedule Poster"}
            </button>
            <button type="button" className="btn btnGold" onClick={handleDownloadPng}>
              Download HD PNG
            </button>
          </form>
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
