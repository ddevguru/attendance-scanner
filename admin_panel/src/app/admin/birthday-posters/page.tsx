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
    subtitle: "Luxury Foil & Script",
    bg1: "#14110F",
    bg2: "#050507",
    primary: "#D4AF37",
    accent: "#FFF1B8",
    text: "#FFFFFF",
    previewGrad: "linear-gradient(135deg, #1b1712 0%, #050507 100%)",
  },
  {
    id: "editorial_magazine",
    name: "Canva Editorial",
    subtitle: "Arch Frame & Serif",
    bg1: "#FAF6F0",
    bg2: "#F1EAE0",
    primary: "#1E1B4B",
    accent: "#E07A5F",
    text: "#1E1B4B",
    previewGrad: "linear-gradient(135deg, #FAF6F0 0%, #E07A5F 100%)",
  },
  {
    id: "festive_party",
    name: "Festive Balloons",
    subtitle: "3D Balloons & Polaroid",
    bg1: "#FFF5F7",
    bg2: "#FFE4EC",
    primary: "#E11D48",
    accent: "#F59E0B",
    text: "#1F2937",
    previewGrad: "linear-gradient(135deg, #FFF1F2 0%, #FECDD3 100%)",
  },
  {
    id: "stadium_hero",
    name: "Cricket MVP",
    subtitle: "Stadium Spotlights",
    bg1: "#0B1120",
    bg2: "#030712",
    primary: "#F97316",
    accent: "#38BDF8",
    text: "#FFFFFF",
    previewGrad: "linear-gradient(135deg, #0F172A 0%, #F97316 100%)",
  },
];

const STICKERS = ["👑", "🎂", "🏏", "🏆", "🎉", "⭐", "🔥", "🎈", "🥳", "💐", "✨", "🥂"];

const FONT_OPTIONS = [
  { label: "Playfair Editorial", value: "'Playfair Display', Georgia, serif" },
  { label: "Montserrat Bold", value: "'Montserrat', 'Plus Jakarta Sans', sans-serif" },
  { label: "Oswald Athletic", value: "'Oswald', Impact, sans-serif" },
  { label: "Modern Sans", value: "'Plus Jakarta Sans', Arial, sans-serif" },
];

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number
) {
  const imgRatio = img.width / img.height;
  const boxRatio = dw / dh;
  let sx = 0;
  let sy = 0;
  let sw = img.width;
  let sh = img.height;
  if (imgRatio > boxRatio) {
    sw = img.height * boxRatio;
    sx = (img.width - sw) / 2;
  } else {
    sh = img.width / boxRatio;
    sy = (img.height - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

function drawFourPointStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string, alpha = 0.85) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.moveTo(0, -r);
    ctx.quadraticCurveTo(0, 0, r * 0.28, 0);
    ctx.lineTo(0, 0);
  }
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(r * 0.15, -r * 0.15, r, 0);
  ctx.quadraticCurveTo(r * 0.15, r * 0.15, 0, r);
  ctx.quadraticCurveTo(-r * 0.15, r * 0.15, -r, 0);
  ctx.quadraticCurveTo(-r * 0.15, -r * 0.15, 0, -r);
  ctx.fill();
  ctx.restore();
}

function draw3DBalloon(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, baseColor: string, highlightColor: string, stringLen = 140) {
  ctx.save();
  // String
  ctx.strokeStyle = "rgba(100,116,139,0.55)";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(x, y + r * 1.15);
  ctx.bezierCurveTo(x + 26, y + r * 1.15 + stringLen * 0.35, x - 24, y + r * 1.15 + stringLen * 0.7, x + 8, y + r * 1.15 + stringLen);
  ctx.stroke();

  // Balloon shadow
  ctx.shadowColor = "rgba(15,23,42,0.22)";
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 10;

  const grad = ctx.createRadialGradient(x - r * 0.32, y - r * 0.35, r * 0.08, x, y, r * 1.18);
  grad.addColorStop(0, "#FFFFFF");
  grad.addColorStop(0.22, highlightColor);
  grad.addColorStop(0.75, baseColor);
  grad.addColorStop(1, "rgba(0,0,0,0.28)");

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(x, y, r * 0.88, r * 1.12, 0, 0, Math.PI * 2);
  ctx.fill();

  // Knot
  ctx.shadowColor = "transparent";
  ctx.fillStyle = baseColor;
  ctx.beginPath();
  ctx.moveTo(x - 8, y + r * 1.12);
  ctx.lineTo(x + 8, y + r * 1.12);
  ctx.lineTo(x, y + r * 1.24);
  ctx.closePath();
  ctx.fill();

  // Glossy specular crescent
  ctx.fillStyle = "rgba(255,255,255,0.48)";
  ctx.beginPath();
  ctx.ellipse(x - r * 0.34, y - r * 0.36, r * 0.14, r * 0.32, -0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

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

  const [bg1, setBg1] = useState("#14110F");
  const [bg2, setBg2] = useState("#050507");
  const [primaryColor, setPrimaryColor] = useState("#D4AF37");
  const [accentColor, setAccentColor] = useState("#FFF1B8");
  const [textColor, setTextColor] = useState("#FFFFFF");
  const [fontFamily, setFontFamily] = useState(FONT_OPTIONS[0].value);
  const [frameShape, setFrameShape] = useState<"circle" | "arch" | "rounded">("circle");

  const [elements, setElements] = useState<CanvasElement[]>([]);
  const [selectedElemId, setSelectedElemId] = useState<string | null>(null);
  const [newText, setNewText] = useState("");

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const artboardRef = useRef<HTMLDivElement | null>(null);
  const draggingIdRef = useRef<string | null>(null);

  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [saving, setSaving] = useState(false);
  const [waSession, setWaSession] = useState<{ status: string; phoneNumber: string | null }>({
    status: "DISCONNECTED",
    phoneNumber: null,
  });

  const selectedPerson = candidates.find((c) => c.id === selectedId) || null;
  const activePhoto = customPhoto || selectedPerson?.profile_photo || null;
  const selectedElem = elements.find((e) => e.id === selectedElemId) || null;

  async function loadAll() {
    const [cRes, pRes, sRes] = await Promise.all([
      adminFetch<{ items: Candidate[] }>("/admin/birthday-posters/candidates"),
      adminFetch<{ items: SavedBirthdayPoster[] }>("/admin/birthday-posters"),
      adminFetch<{ status: string; phoneNumber: string | null }>("/admin/whatsapp/session?channel=birthday_posters").catch(() => ({
        status: "DISCONNECTED",
        phoneNumber: null,
      })),
    ]);
    setCandidates(cRes.items);
    setPosters(pRes.items);
    setWaSession({ status: sRes.status, phoneNumber: sRes.phoneNumber });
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
    if (id === "editorial_magazine") {
      setFrameShape("arch");
      setFontFamily(FONT_OPTIONS[0].value);
    } else if (id === "stadium_hero") {
      setFrameShape("rounded");
      setFontFamily(FONT_OPTIONS[2].value);
    } else if (id === "festive_party") {
      setFrameShape("rounded");
      setFontFamily(FONT_OPTIONS[1].value);
    } else {
      setFrameShape("circle");
      setFontFamily(FONT_OPTIONS[0].value);
    }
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
        { id, kind: "logo", content: String(reader.result), x: 84, y: 12, size: 130, rotate: 0, color: "#FFFFFF" },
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
      { id, kind: "text", content: txt, x: 50, y: 88, size: 42, rotate: 0, color: accentColor },
    ]);
    setSelectedElemId(id);
    if (!preset) setNewText("");
  }

  function addSticker(emoji: string) {
    const id = `stk-${Date.now()}`;
    setElements((prev) => [
      ...prev,
      { id, kind: "sticker", content: emoji, x: 22 + (prev.length * 11) % 56, y: 32, size: 74, rotate: -6, color: primaryColor },
    ]);
    setSelectedElemId(id);
  }

  function addShape(shapeType: "PILL_BADGE" | "STARBURST" | "RIBBON") {
    const id = `shp-${Date.now()}`;
    setElements((prev) => [
      ...prev,
      { id, kind: "shape", content: shapeType, x: 50, y: 18, size: 180, rotate: 0, color: primaryColor },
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

  function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
    const words = text.split(" ");
    const lines: string[] = [];
    let current = "";
    for (const w of words) {
      const test = current ? `${current} ${w}` : w;
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current);
        current = w;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);
    return lines;
  }

  // Authentic Canva-grade 1080x1350 Artwork Renderer with 4 Distinct Compositions
  const drawCanvaPoster = useCallback(
    async (ctx: CanvasRenderingContext2D, includeCustomElements: boolean) => {
      if (typeof document !== "undefined" && document.fonts) {
        await document.fonts.ready;
      }
      const W = 1080;
      const H = 1350;
      const memberName = selectedPerson?.full_name || "Member Name";
      const areaName = selectedPerson?.area_city_name || "";

      // Load photo early if present
      let loadedImg: HTMLImageElement | null = null;
      if (activePhoto) {
        try {
          loadedImg = await new Promise<HTMLImageElement>((resolve, reject) => {
            const el = new Image();
            el.crossOrigin = "anonymous";
            el.onload = () => resolve(el);
            el.onerror = reject;
            el.src = activePhoto;
          });
        } catch {
          loadedImg = null;
        }
      }

      const drawPortraitAt = (cx: number, cy: number, w: number, h: number, shape: "circle" | "arch" | "rounded") => {
        ctx.save();
        ctx.beginPath();
        if (shape === "circle") {
          ctx.arc(cx, cy, w / 2, 0, Math.PI * 2);
        } else if (shape === "arch") {
          ctx.roundRect(cx - w / 2, cy - h / 2, w, h, [w / 2, w / 2, 22, 22]);
        } else {
          ctx.roundRect(cx - w / 2, cy - h / 2, w, h, 36);
        }
        ctx.clip();

        if (loadedImg) {
          drawCoverImage(ctx, loadedImg, cx - w / 2, cy - h / 2, w, h);
        } else {
          const fallbackGrad = ctx.createLinearGradient(cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2);
          fallbackGrad.addColorStop(0, primaryColor);
          fallbackGrad.addColorStop(1, accentColor);
          ctx.fillStyle = fallbackGrad;
          ctx.fillRect(cx - w / 2, cy - h / 2, w, h);
          ctx.fillStyle = "#FFFFFF";
          ctx.font = `900 130px ${fontFamily}`;
          ctx.textAlign = "center";
          ctx.fillText(memberName[0].toUpperCase(), cx, cy + 45);
        }
        ctx.restore();
      };

      if (templateId === "editorial_magazine") {
        // ============================================================
        // TEMPLATE 2: CANVA EDITORIAL MAGAZINE COVER
        // ============================================================
        const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
        bgGrad.addColorStop(0, bg1);
        bgGrad.addColorStop(1, bg2);
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, W, H);

        // Asymmetric color-block top & left accent
        ctx.fillStyle = primaryColor;
        ctx.fillRect(0, 0, W, 310);

        // Subtle giant watermark behind photo
        ctx.save();
        ctx.fillStyle = primaryColor;
        ctx.globalAlpha = 0.05;
        ctx.font = `900 220px 'Montserrat', sans-serif`;
        ctx.textAlign = "center";
        ctx.fillText("HAPPY", W / 2, 560);
        ctx.fillText("DAY", W / 2, 770);
        ctx.restore();

        // Subtle dot-grid pattern top-right
        ctx.fillStyle = accentColor;
        for (let gx = 840; gx < 1030; gx += 26) {
          for (let gy = 340; gy < 520; gy += 26) {
            ctx.globalAlpha = 0.45;
            ctx.beginPath();
            ctx.arc(gx, gy, 3.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.globalAlpha = 1;

        // Top editorial masthead
        ctx.fillStyle = accentColor;
        ctx.font = `700 22px 'Montserrat', sans-serif`;
        ctx.textAlign = "center";
        ctx.fillText(`★  ${clubName.toUpperCase()}  •  SPECIAL EDITION  ★`, W / 2, 74);

        ctx.fillStyle = "#FFFFFF";
        ctx.font = `italic 700 72px 'Playfair Display', Georgia, serif`;
        ctx.fillText("Happy", W / 2, 162);

        ctx.font = `900 92px ${fontFamily}`;
        ctx.fillText(wishTitle.toUpperCase(), W / 2, 258);

        // Arch Portrait with offset solid accent shadow block
        const pcx = W / 2;
        const pcy = 585;
        const pw = 430;
        const ph = 510;

        ctx.save();
        ctx.fillStyle = accentColor;
        ctx.beginPath();
        ctx.roundRect(pcx - pw / 2 + 24, pcy - ph / 2 + 24, pw, ph, [pw / 2, pw / 2, 24, 24]);
        ctx.fill();
        ctx.restore();

        ctx.save();
        ctx.shadowColor = "rgba(15,23,42,0.22)";
        ctx.shadowBlur = 32;
        ctx.shadowOffsetY = 14;
        ctx.fillStyle = "#FFFFFF";
        ctx.beginPath();
        ctx.roundRect(pcx - pw / 2 - 12, pcy - ph / 2 - 12, pw + 24, ph + 24, [pw / 2 + 12, pw / 2 + 12, 30, 30]);
        ctx.fill();
        ctx.restore();

        drawPortraitAt(pcx, pcy, pw, ph, frameShape === "circle" ? "arch" : frameShape);

        // Editorial circular stamp on corner
        ctx.save();
        ctx.translate(pcx + 195, pcy - 175);
        ctx.rotate(0.18);
        ctx.fillStyle = primaryColor;
        ctx.beginPath();
        ctx.arc(0, 0, 62, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#FFFFFF";
        ctx.lineWidth = 3;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.arc(0, 0, 52, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = "#FFFFFF";
        ctx.font = `800 18px 'Montserrat', sans-serif`;
        ctx.textAlign = "center";
        ctx.fillText("VIP", 0, -4);
        ctx.font = `700 15px 'Montserrat', sans-serif`;
        ctx.fillText("MEMBER", 0, 18);
        ctx.restore();

        // Editorial Name & Pull-Quote
        ctx.fillStyle = textColor;
        ctx.font = `900 58px 'Playfair Display', Georgia, serif`;
        ctx.textAlign = "center";
        ctx.fillText(memberName, W / 2, 945);

        if (areaName) {
          ctx.fillStyle = accentColor;
          ctx.font = `800 24px 'Montserrat', sans-serif`;
          ctx.fillText(areaName.toUpperCase(), W / 2, 992);
        }

        // Thin divider
        ctx.strokeStyle = primaryColor;
        ctx.globalAlpha = 0.25;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(220, 1025);
        ctx.lineTo(W - 220, 1025);
        ctx.stroke();
        ctx.globalAlpha = 1;

        ctx.fillStyle = textColor;
        ctx.font = `italic 600 29px 'Playfair Display', Georgia, serif`;
        const lines = wrapLines(ctx, `“${wishMessage}”`, W - 210);
        let wy = 1085;
        for (const ln of lines.slice(0, 4)) {
          ctx.fillText(ln, W / 2, wy);
          wy += 42;
        }

        // Bottom pill
        ctx.fillStyle = primaryColor;
        ctx.beginPath();
        ctx.roundRect(W / 2 - 220, 1255, 440, 48, 999);
        ctx.fill();
        ctx.fillStyle = "#FFFFFF";
        ctx.font = `700 20px 'Montserrat', sans-serif`;
        ctx.fillText(`${birthDate}  •  ${clubName}`, W / 2, 1286);
      } else if (templateId === "festive_party") {
        // ============================================================
        // TEMPLATE 3: FESTIVE 3D BALLOONS & POLAROID CELEBRATION
        // ============================================================
        const bgGrad = ctx.createRadialGradient(W / 2, H * 0.45, 80, W / 2, H / 2, 900);
        bgGrad.addColorStop(0, bg1);
        bgGrad.addColorStop(1, bg2);
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, W, H);

        // Organic Confetti Streamers & Rectangles (edges only)
        const confettiPalette = [primaryColor, accentColor, "#38BDF8", "#10B981", "#A855F7"];
        for (let i = 0; i < 64; i++) {
          const cx = (i * 173 + 47) % W;
          const cy = (i * 251 + 31) % H;
          // Skip center portrait zone
          if (cx > 230 && cx < 850 && cy > 270 && cy < 920) continue;
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate((i * 37) % 360);
          ctx.fillStyle = confettiPalette[i % confettiPalette.length];
          ctx.globalAlpha = 0.78;
          if (i % 3 === 0) {
            ctx.beginPath();
            ctx.arc(0, 0, 7, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillRect(-10, -4, 20, 8);
          }
          ctx.restore();
        }
        ctx.globalAlpha = 1;

        // Glossy 3D Balloons
        draw3DBalloon(ctx, 118, 175, 68, primaryColor, "#FDA4AF", 150);
        draw3DBalloon(ctx, 212, 245, 52, accentColor, "#FDE68A", 125);
        draw3DBalloon(ctx, W - 118, 175, 68, "#38BDF8", "#BAE6FD", 150);
        draw3DBalloon(ctx, W - 212, 245, 52, "#A855F7", "#E9D5FF", 125);

        // Brush Script Heading
        ctx.save();
        ctx.shadowColor = "rgba(0,0,0,0.12)";
        ctx.shadowBlur = 12;
        ctx.shadowOffsetY = 6;
        ctx.fillStyle = primaryColor;
        ctx.font = `400 84px 'Pacifico', Georgia, serif`;
        ctx.textAlign = "center";
        ctx.fillText("Happy", W / 2, 145);

        ctx.fillStyle = textColor;
        ctx.font = `900 92px ${fontFamily}`;
        ctx.fillText(wishTitle.toUpperCase(), W / 2, 242);
        ctx.restore();

        // Tilted Polaroid Photo Card
        ctx.save();
        ctx.translate(W / 2, 575);
        ctx.rotate(-0.035);
        ctx.shadowColor = "rgba(15,23,42,0.22)";
        ctx.shadowBlur = 38;
        ctx.shadowOffsetY = 18;
        ctx.fillStyle = "#FFFFFF";
        ctx.beginPath();
        ctx.roundRect(-245, -265, 490, 560, 20);
        ctx.fill();
        ctx.restore();

        ctx.save();
        ctx.translate(W / 2, 555);
        ctx.rotate(-0.035);
        drawPortraitAt(0, 0, 430, 430, frameShape === "circle" ? "circle" : "rounded");
        ctx.fillStyle = primaryColor;
        ctx.font = `400 42px 'Pacifico', Georgia, serif`;
        ctx.textAlign = "center";
        ctx.fillText(memberName, 0, 272);
        ctx.restore();

        if (areaName) {
          ctx.fillStyle = primaryColor;
          ctx.font = `800 24px 'Montserrat', sans-serif`;
          ctx.textAlign = "center";
          ctx.fillText(`📍 ${areaName.toUpperCase()}`, W / 2, 920);
        }

        // Clean White Celebration Card
        ctx.save();
        ctx.shadowColor = "rgba(15,23,42,0.08)";
        ctx.shadowBlur = 24;
        ctx.shadowOffsetY = 10;
        ctx.fillStyle = "#FFFFFF";
        ctx.beginPath();
        ctx.roundRect(100, 955, W - 200, 225, 28);
        ctx.fill();
        ctx.restore();

        ctx.fillStyle = textColor;
        ctx.font = `600 29px ${fontFamily}`;
        ctx.textAlign = "center";
        const lines = wrapLines(ctx, wishMessage, W - 270);
        let wy = 1025;
        for (const ln of lines.slice(0, 4)) {
          ctx.fillText(ln, W / 2, wy);
          wy += 42;
        }

        ctx.fillStyle = primaryColor;
        ctx.font = `800 22px 'Montserrat', sans-serif`;
        ctx.fillText(`🎂 ${birthDate}  •  ${clubName}`, W / 2, 1265);
      } else if (templateId === "stadium_hero") {
        // ============================================================
        // TEMPLATE 4: CRICKET STADIUM MVP POSTER
        // ============================================================
        const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
        bgGrad.addColorStop(0, bg1);
        bgGrad.addColorStop(1, bg2);
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, W, H);

        // Dual Volumetric Stadium Floodlight Beams
        [
          { sx: 0, tx1: 260, tx2: 740 },
          { sx: W, tx1: W - 740, tx2: W - 260 },
        ].forEach((beam) => {
          const bGrad = ctx.createLinearGradient(beam.sx, 0, W / 2, 900);
          bGrad.addColorStop(0, `${accentColor}44`);
          bGrad.addColorStop(1, "transparent");
          ctx.fillStyle = bGrad;
          ctx.beginPath();
          ctx.moveTo(beam.sx, 0);
          ctx.lineTo(beam.tx1, H);
          ctx.lineTo(beam.tx2, H);
          ctx.closePath();
          ctx.fill();
        });

        // Diagonal Speed Stripes
        ctx.save();
        ctx.fillStyle = primaryColor;
        ctx.globalAlpha = 0.14;
        for (let i = -2; i < 5; i++) {
          ctx.beginPath();
          ctx.moveTo(i * 260, 0);
          ctx.lineTo(i * 260 + 70, 0);
          ctx.lineTo(i * 260 - 240, H);
          ctx.lineTo(i * 260 - 310, H);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();

        // Top Club Tag
        ctx.fillStyle = primaryColor;
        ctx.beginPath();
        ctx.roundRect(W / 2 - 230, 58, 460, 44, 8);
        ctx.fill();
        ctx.fillStyle = "#FFFFFF";
        ctx.font = `700 22px 'Oswald', sans-serif`;
        ctx.textAlign = "center";
        ctx.fillText(clubName.toUpperCase(), W / 2, 88);

        // Knockout + Solid Sports Display Title
        ctx.font = `700 116px 'Oswald', Impact, sans-serif`;
        ctx.strokeStyle = `${primaryColor}55`;
        ctx.lineWidth = 4;
        ctx.strokeText("HAPPY", W / 2, 205);

        ctx.fillStyle = "#FFFFFF";
        ctx.font = `700 108px 'Oswald', Impact, sans-serif`;
        ctx.fillText(wishTitle.toUpperCase(), W / 2, 305);

        // Glowing MVP Portrait Ring
        const pcx = W / 2;
        const pcy = 565;
        const pr = 205;
        ctx.save();
        ctx.shadowColor = primaryColor;
        ctx.shadowBlur = 45;
        ctx.strokeStyle = primaryColor;
        ctx.lineWidth = 14;
        ctx.beginPath();
        if (frameShape === "circle") ctx.arc(pcx, pcy, pr + 8, 0, Math.PI * 2);
        else ctx.roundRect(pcx - pr - 8, pcy - pr - 8, (pr + 8) * 2, (pr + 8) * 2, 42);
        ctx.stroke();
        ctx.restore();

        drawPortraitAt(pcx, pcy, pr * 2, pr * 2, frameShape);

        // Skewed MVP Nameplate
        ctx.save();
        ctx.translate(W / 2, 825);
        ctx.transform(1, 0, -0.14, 1, 0, 0);
        ctx.fillStyle = primaryColor;
        ctx.beginPath();
        ctx.roundRect(-390, -48, 780, 96, 12);
        ctx.fill();
        ctx.restore();

        ctx.fillStyle = "#FFFFFF";
        ctx.font = `700 54px 'Oswald', sans-serif`;
        ctx.textAlign = "center";
        ctx.fillText(memberName.toUpperCase(), W / 2, 844);

        if (areaName) {
          ctx.fillStyle = accentColor;
          ctx.font = `700 26px 'Montserrat', sans-serif`;
          ctx.fillText(`★  ${areaName.toUpperCase()}  ★`, W / 2, 916);
        }

        // Glassmorphic Wish Bar
        ctx.fillStyle = "rgba(255,255,255,0.07)";
        ctx.strokeStyle = "rgba(255,255,255,0.22)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(96, 955, W - 192, 215, 18);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = textColor;
        ctx.font = `600 28px 'Montserrat', sans-serif`;
        const lines = wrapLines(ctx, wishMessage, W - 260);
        let wy = 1022;
        for (const ln of lines.slice(0, 4)) {
          ctx.fillText(ln, W / 2, wy);
          wy += 42;
        }

        ctx.fillStyle = accentColor;
        ctx.font = `700 22px 'Montserrat', sans-serif`;
        ctx.fillText(`BIRTHDAY MVP  •  ${birthDate}`, W / 2, 1265);
      } else {
        // ============================================================
        // TEMPLATE 1: ROYAL GOLD FOIL GALA (DEFAULT)
        // ============================================================
        const bgGrad = ctx.createRadialGradient(W / 2, 490, 60, W / 2, H / 2, 900);
        bgGrad.addColorStop(0, "#241E18");
        bgGrad.addColorStop(0.55, bg1);
        bgGrad.addColorStop(1, bg2);
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, W, H);

        // Metallic Gold Foil Gradient
        const foilGrad = ctx.createLinearGradient(140, 80, W - 140, H - 120);
        foilGrad.addColorStop(0, "#BF953F");
        foilGrad.addColorStop(0.28, accentColor);
        foilGrad.addColorStop(0.55, primaryColor);
        foilGrad.addColorStop(0.78, accentColor);
        foilGrad.addColorStop(1, "#AA771C");

        // Soft Sunburst Rays behind portrait
        ctx.save();
        ctx.translate(W / 2, 540);
        for (let i = 0; i < 24; i++) {
          ctx.rotate((Math.PI * 2) / 24);
          ctx.fillStyle = primaryColor;
          ctx.globalAlpha = i % 2 === 0 ? 0.055 : 0.015;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(-70, -820);
          ctx.lineTo(70, -820);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
        ctx.globalAlpha = 1;

        // Golden Bokeh & 4-point Sparkles
        for (let i = 0; i < 38; i++) {
          const bx = ((i * 211) % (W - 80)) + 40;
          const by = ((i * 293) % (H - 80)) + 40;
          const br = (i % 4) * 7 + 5;
          ctx.fillStyle = i % 2 === 0 ? primaryColor : accentColor;
          ctx.globalAlpha = 0.14 + (i % 3) * 0.05;
          ctx.beginPath();
          ctx.arc(bx, by, br, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        drawFourPointStar(ctx, 145, 225, 22, accentColor, 0.9);
        drawFourPointStar(ctx, W - 145, 225, 22, accentColor, 0.9);
        drawFourPointStar(ctx, 185, 760, 16, primaryColor, 0.8);
        drawFourPointStar(ctx, W - 185, 760, 16, primaryColor, 0.8);

        // Delicate Hairline Gold Frame + Corner Flourishes
        ctx.strokeStyle = foilGrad;
        ctx.lineWidth = 2;
        ctx.strokeRect(42, 42, W - 84, H - 84);

        // Club Header with flanking gold lines
        ctx.fillStyle = accentColor;
        ctx.font = `700 21px 'Montserrat', sans-serif`;
        ctx.textAlign = "center";
        ctx.fillText(clubName.toUpperCase(), W / 2, 102);

        // Calligraphy Script "Happy" + Gold Foil Display Title
        ctx.fillStyle = accentColor;
        ctx.font = `400 108px 'Great Vibes', Georgia, serif`;
        ctx.fillText("Happy", W / 2, 206);

        ctx.fillStyle = foilGrad;
        ctx.font = `900 92px ${fontFamily}`;
        ctx.fillText(wishTitle.toUpperCase(), W / 2, 292);

        // Halo + Foil Ring Portrait
        const cx = W / 2;
        const cy = 545;
        const r = 195;
        const halo = ctx.createRadialGradient(cx, cy, r * 0.65, cx, cy, r + 150);
        halo.addColorStop(0, `${primaryColor}55`);
        halo.addColorStop(1, "transparent");
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(cx, cy, r + 150, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = foilGrad;
        ctx.lineWidth = 10;
        ctx.beginPath();
        if (frameShape === "circle") ctx.arc(cx, cy, r + 12, 0, Math.PI * 2);
        else if (frameShape === "arch") ctx.roundRect(cx - r - 12, cy - r - 12, (r + 12) * 2, (r + 12) * 2, [r, r, 24, 24]);
        else ctx.roundRect(cx - r - 12, cy - r - 12, (r + 12) * 2, (r + 12) * 2, 42);
        ctx.stroke();

        drawPortraitAt(cx, cy, r * 2, r * 2, frameShape);

        // Typographic Foil Name (no clunky rectangle)
        ctx.fillStyle = foilGrad;
        ctx.font = `900 62px 'Playfair Display', Georgia, serif`;
        ctx.textAlign = "center";
        ctx.fillText(memberName, W / 2, 845);

        // Ornamental Diamond Divider
        ctx.strokeStyle = primaryColor;
        ctx.globalAlpha = 0.6;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(260, 882);
        ctx.lineTo(W / 2 - 28, 882);
        ctx.moveTo(W / 2 + 28, 882);
        ctx.lineTo(W - 260, 882);
        ctx.stroke();
        ctx.globalAlpha = 1;
        drawFourPointStar(ctx, W / 2, 882, 12, accentColor, 1);

        if (areaName) {
          ctx.fillStyle = accentColor;
          ctx.font = `700 24px 'Montserrat', sans-serif`;
          ctx.fillText(areaName.toUpperCase(), W / 2, 932);
        }

        // Minimalist Editorial Wish Quote
        ctx.fillStyle = textColor;
        ctx.globalAlpha = 0.92;
        ctx.font = `italic 600 30px 'Playfair Display', Georgia, serif`;
        const lines = wrapLines(ctx, `“${wishMessage}”`, W - 210);
        let wy = 1015;
        for (const ln of lines.slice(0, 4)) {
          ctx.fillText(ln, W / 2, wy);
          wy += 46;
        }
        ctx.globalAlpha = 1;

        ctx.fillStyle = primaryColor;
        ctx.font = `700 21px 'Montserrat', sans-serif`;
        ctx.fillText(`${birthDate}  •  ${clubName}`, W / 2, 1265);
      }

      // Custom Draggable Elements (only baked into final PNG export)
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
    },
    [
      bg1,
      bg2,
      primaryColor,
      accentColor,
      textColor,
      templateId,
      fontFamily,
      frameShape,
      activePhoto,
      selectedPerson,
      clubName,
      wishTitle,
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

      <div className="card" style={{ marginBottom: "0.85rem", padding: "0.7rem 1.1rem", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.75rem" }}>
        <div style={{ fontSize: "0.86rem" }}>
          <strong>Birthday Posters WhatsApp:</strong>{" "}
          <span className={`badge ${waSession.status === "CONNECTED" ? "badgeSuccess" : "badgeWarning"}`}>
            {waSession.status} {waSession.phoneNumber ? `(+${waSession.phoneNumber})` : ""}
          </span>
        </div>
        <a href="/admin/whatsapp-reports" className="btn btnOutline" style={{ fontSize: "0.8rem" }}>
          Manage 3 WhatsApp Scanners
        </a>
      </div>

      {/* Canva Top Studio Bar */}
      <div
        className="card"
        style={{
          marginBottom: "1rem",
          padding: "0.75rem 1.15rem",
          display: "flex",
          gap: "0.85rem",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          background: "#0F172A",
          color: "#FFFFFF",
          borderColor: "#1E293B",
        }}
      >
        <div style={{ display: "flex", gap: "0.9rem", alignItems: "center", flexWrap: "wrap" }}>
          <span
            style={{
              background: "linear-gradient(135deg, #00C4CC 0%, #7D2AE8 100%)",
              padding: "0.35rem 0.75rem",
              borderRadius: 8,
              fontWeight: 800,
              fontSize: "0.82rem",
              letterSpacing: "0.03em",
            }}
          >
            CANVA STUDIO • 1080×1350
          </span>
          {selectedElem ? (
            <>
              <span style={{ fontSize: "0.8rem", color: "#38BDF8", fontWeight: 700 }}>
                {selectedElem.kind.toUpperCase()}
              </span>
              <label style={{ fontSize: "0.78rem", display: "flex", alignItems: "center", gap: 6 }}>
                Size
                <input
                  type="range"
                  min={22}
                  max={220}
                  value={selectedElem.size}
                  onChange={(e) =>
                    setElements((prev) =>
                      prev.map((x) => (x.id === selectedElem.id ? { ...x, size: Number(e.target.value) } : x))
                    )
                  }
                />
              </label>
              <label style={{ fontSize: "0.78rem", display: "flex", alignItems: "center", gap: 6 }}>
                Rotate
                <input
                  type="range"
                  min={-180}
                  max={180}
                  value={selectedElem.rotate}
                  onChange={(e) =>
                    setElements((prev) =>
                      prev.map((x) => (x.id === selectedElem.id ? { ...x, rotate: Number(e.target.value) } : x))
                    )
                  }
                />
              </label>
              <input
                type="color"
                value={selectedElem.color}
                onChange={(e) =>
                  setElements((prev) =>
                    prev.map((x) => (x.id === selectedElem.id ? { ...x, color: e.target.value } : x))
                  )
                }
                style={{ width: 30, height: 28, border: "none", background: "transparent", cursor: "pointer" }}
              />
              <button
                type="button"
                onClick={() => duplicateElement(selectedElem)}
                style={{ background: "#1E293B", color: "#fff", border: "1px solid #334155", borderRadius: 6, padding: "0.3rem 0.65rem", fontSize: "0.78rem", cursor: "pointer" }}
              >
                Duplicate
              </button>
              <button
                type="button"
                onClick={() => deleteElement(selectedElem.id)}
                style={{ background: "#DC2626", color: "#fff", border: "none", borderRadius: 6, padding: "0.3rem 0.65rem", fontSize: "0.78rem", fontWeight: 700, cursor: "pointer" }}
              >
                Delete
              </button>
            </>
          ) : (
            <span style={{ fontSize: "0.8rem", color: "#94A3B8" }}>
              Pick a template on the left or drag stickers/text directly on the artboard.
            </span>
          )}
        </div>
        <div style={{ display: "flex", gap: "0.5rem" }}>
          <button type="button" className="btn btnGold" onClick={handleDownloadPng}>
            Download HD PNG
          </button>
        </div>
      </div>

      {/* 3-Pane Canva Studio */}
      <div style={{ display: "grid", gridTemplateColumns: "310px minmax(360px, 1fr) 330px", gap: "1.15rem", alignItems: "start" }}>
        {/* Pane 1: Canva Left Rail + Drawer */}
        <div className="card" style={{ padding: 0, overflow: "hidden", display: "grid", gridTemplateColumns: "74px 1fr", minHeight: 580 }}>
          <div style={{ background: "#0F172A", color: "#94A3B8", display: "flex", flexDirection: "column", gap: "0.35rem", padding: "0.65rem 0.4rem" }}>
            {[
              { id: "templates" as StudioTab, icon: "🎨", label: "Design" },
              { id: "text" as StudioTab, icon: "T", label: "Text" },
              { id: "elements" as StudioTab, icon: "✨", label: "Elements" },
              { id: "layers" as StudioTab, icon: "🗂", label: "Layers" },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                style={{
                  border: "none",
                  borderRadius: 10,
                  padding: "0.7rem 0.25rem",
                  background: activeTab === t.id ? "#1E293B" : "transparent",
                  color: activeTab === t.id ? "#FFFFFF" : "#94A3B8",
                  cursor: "pointer",
                  display: "grid",
                  gap: 3,
                  justifyItems: "center",
                  fontSize: "0.7rem",
                  fontWeight: 700,
                }}
              >
                <span style={{ fontSize: "1.1rem" }}>{t.icon}</span>
                {t.label}
              </button>
            ))}
          </div>

          <div style={{ padding: "0.95rem", display: "grid", gap: "0.85rem", alignContent: "start" }}>
            {activeTab === "templates" && (
              <>
                <strong style={{ fontSize: "0.85rem" }}>Canva Templates</strong>
                <div style={{ display: "grid", gap: "0.6rem" }}>
                  {TEMPLATES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => applyTemplate(t.id)}
                      style={{
                        display: "grid",
                        gridTemplateColumns: "48px 1fr",
                        gap: "0.65rem",
                        alignItems: "center",
                        textAlign: "left",
                        padding: "0.5rem",
                        borderRadius: 10,
                        border: templateId === t.id ? "2px solid var(--primary)" : "1px solid var(--border)",
                        background: templateId === t.id ? "#F5F3FF" : "#FFFFFF",
                        cursor: "pointer",
                      }}
                    >
                      <div
                        style={{
                          width: 48,
                          height: 60,
                          borderRadius: 6,
                          background: t.previewGrad,
                          border: `2px solid ${t.primary}`,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          color: t.primary,
                          fontWeight: 900,
                          fontSize: "0.7rem",
                        }}
                      >
                        HB
                      </div>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: "0.82rem" }}>{t.name}</div>
                        <div style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}>{t.subtitle}</div>
                      </div>
                    </button>
                  ))}
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.5rem" }}>
                  <label style={{ fontSize: "0.72rem", fontWeight: 600 }}>
                    Bg Top <input type="color" className="input" value={bg1} onChange={(e) => setBg1(e.target.value)} style={{ height: 34, padding: 2 }} />
                  </label>
                  <label style={{ fontSize: "0.72rem", fontWeight: 600 }}>
                    Bg Bottom <input type="color" className="input" value={bg2} onChange={(e) => setBg2(e.target.value)} style={{ height: 34, padding: 2 }} />
                  </label>
                  <label style={{ fontSize: "0.72rem", fontWeight: 600 }}>
                    Primary <input type="color" className="input" value={primaryColor} onChange={(e) => setPrimaryColor(e.target.value)} style={{ height: 34, padding: 2 }} />
                  </label>
                  <label style={{ fontSize: "0.72rem", fontWeight: 600 }}>
                    Accent <input type="color" className="input" value={accentColor} onChange={(e) => setAccentColor(e.target.value)} style={{ height: 34, padding: 2 }} />
                  </label>
                </div>
              </>
            )}

            {activeTab === "text" && (
              <>
                <strong style={{ fontSize: "0.85rem" }}>Add Text Layer</strong>
                <input className="input" placeholder="e.g. TEAM CAPTAIN" value={newText} onChange={(e) => setNewText(e.target.value)} />
                <button type="button" className="btn btnPrimary" onClick={() => addCustomText()}>
                  + Add Text to Poster
                </button>
                <div style={{ display: "grid", gap: "0.4rem" }}>
                  {["ALL-ROUNDER", "STAR PLAYER", "STAY BLESSED", "TEAM CAPTAIN"].map((preset) => (
                    <button key={preset} type="button" className="btn btnOutline" onClick={() => addCustomText(preset)}>
                      + {preset}
                    </button>
                  ))}
                </div>
              </>
            )}

            {activeTab === "elements" && (
              <>
                <strong style={{ fontSize: "0.85rem" }}>Stickers &amp; Club Logo</strong>
                <input type="file" accept="image/*" className="input" onChange={handleAddLogo} />
                <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "0.4rem" }}>
                  {STICKERS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => addSticker(s)}
                      style={{ fontSize: "1.35rem", padding: "0.45rem", borderRadius: 8, border: "1px solid var(--border)", background: "#fff", cursor: "pointer" }}
                    >
                      {s}
                    </button>
                  ))}
                </div>
                <div style={{ display: "grid", gap: "0.4rem" }}>
                  <button type="button" className="btn btnOutline" onClick={() => addShape("PILL_BADGE")}>+ Pill Badge</button>
                  <button type="button" className="btn btnOutline" onClick={() => addShape("RIBBON")}>+ Ribbon Strip</button>
                  <button type="button" className="btn btnOutline" onClick={() => addShape("STARBURST")}>+ Circle Accent</button>
                </div>
              </>
            )}

            {activeTab === "layers" && (
              <div style={{ display: "grid", gap: "0.5rem" }}>
                <strong style={{ fontSize: "0.85rem" }}>Custom Layers ({elements.length})</strong>
                {elements.length === 0 && (
                  <p style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>No custom elements added yet.</p>
                )}
                {elements.map((el) => (
                  <div
                    key={el.id}
                    onClick={() => setSelectedElemId(el.id)}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      padding: "0.45rem 0.6rem",
                      borderRadius: 8,
                      border: selectedElemId === el.id ? "2px solid var(--primary)" : "1px solid var(--border)",
                      cursor: "pointer",
                      fontSize: "0.8rem",
                    }}
                  >
                    <span style={{ fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 115 }}>
                      {el.kind === "logo" ? "🖼 Logo" : el.content}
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

        {/* Pane 2: Center Canva Artboard */}
        <div
          style={{
            background: "#EBEEF2",
            padding: "1.75rem",
            borderRadius: 16,
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            border: "1px solid #CBD5E1",
          }}
        >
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
              maxWidth: 460,
              aspectRatio: "4 / 5",
              position: "relative",
              borderRadius: 10,
              overflow: "hidden",
              userSelect: "none",
              boxShadow: "0 24px 60px rgba(15, 23, 42, 0.25)",
            }}
          >
            <canvas
              ref={previewCanvasRef}
              width={1080}
              height={1350}
              style={{ width: "100%", height: "100%", display: "block" }}
            />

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
                    outline: isSelected ? "2px solid #00C4CC" : "none",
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
                    <img src={el.content} alt="Logo" style={{ width: Math.round(el.size * 0.42), height: Math.round(el.size * 0.42), objectFit: "contain", pointerEvents: "none" }} />
                  ) : el.kind === "sticker" ? (
                    <span style={{ fontSize: `${Math.round(el.size * 0.42)}px` }}>{el.content}</span>
                  ) : el.kind === "shape" ? (
                    <div
                      style={{
                        width: Math.round(el.size * 0.42),
                        height: el.content === "STARBURST" ? Math.round(el.size * 0.42) : 18,
                        borderRadius: el.content === "RIBBON" ? 4 : 999,
                        background: el.color,
                      }}
                    />
                  ) : (
                    <span style={{ fontSize: `${Math.round(el.size * 0.42)}px`, fontWeight: 800, color: el.color, whiteSpace: "nowrap" }}>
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
                <label style={{ fontSize: "0.78rem", fontWeight: 600 }}>Photo Frame</label>
                <select className="select" value={frameShape} onChange={(e) => setFrameShape(e.target.value as "circle" | "arch" | "rounded")}>
                  <option value="circle">Circle</option>
                  <option value="arch">Canva Arch</option>
                  <option value="rounded">Rounded Square</option>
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
