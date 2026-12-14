"use client";

import { FormEvent, useEffect, useState } from "react";
import AdminShell from "@/components/AdminShell";
import { adminFetch } from "@/lib/api";

interface ExcelPlayer {
  id: string;
  full_name: string;
  area_city_name: string;
  phone: string;
}

interface SquadPlayer {
  id?: string;
  name: string;
  area_city_name?: string;
  phone?: string;
  badge?: string;
}

interface StyleConfig {
  design: "classic_slanted" | "modern_rounded" | "dark_stadium";
  primaryColor: string;
  secondaryColor: string;
  bgColor: string;
  headerTextColor: string;
}

interface SavedBanner {
  id: string;
  banner_mode?: "TWO_TEAM" | "SINGLE_TEAM";
  club_name: string;
  match_title: string;
  team_a_name: string;
  team_b_name: string;
  match_date: string;
  play_time: string;
  report_by: string;
  venue: string;
  format: string;
  dress_code: string;
  footer_left: string;
  footer_right: string;
  team_a_players: SquadPlayer[];
  team_b_players: SquadPlayer[];
  style_config?: Partial<StyleConfig>;
  created_at: string;
}

const COLOR_PRESETS: { name: string; style: Omit<StyleConfig, "design"> }[] = [
  {
    name: "Cricket Orange",
    style: { primaryColor: "#EA580C", secondaryColor: "#0F172A", bgColor: "#F4EFE6", headerTextColor: "#FFFFFF" },
  },
  {
    name: "Royal Indigo",
    style: { primaryColor: "#4F46E5", secondaryColor: "#0F172A", bgColor: "#EEF2FF", headerTextColor: "#FFFFFF" },
  },
  {
    name: "Emerald Turf",
    style: { primaryColor: "#059669", secondaryColor: "#064E3B", bgColor: "#ECFDF5", headerTextColor: "#FFFFFF" },
  },
  {
    name: "Crimson Clash",
    style: { primaryColor: "#DC2626", secondaryColor: "#111827", bgColor: "#FEF2F2", headerTextColor: "#FFFFFF" },
  },
  {
    name: "Gold & Charcoal",
    style: { primaryColor: "#D97706", secondaryColor: "#18181B", bgColor: "#FFFBEB", headerTextColor: "#FFFFFF" },
  },
];

export default function MatchBannersPage() {
  const [excelPlayers, setExcelPlayers] = useState<ExcelPlayer[]>([]);
  const [savedBanners, setSavedBanners] = useState<SavedBanner[]>([]);

  const [bannerMode, setBannerMode] = useState<"TWO_TEAM" | "SINGLE_TEAM">("TWO_TEAM");
  const [design, setDesign] = useState<StyleConfig["design"]>("classic_slanted");
  const [primaryColor, setPrimaryColor] = useState("#EA580C");
  const [secondaryColor, setSecondaryColor] = useState("#0F172A");
  const [bgColor, setBgColor] = useState("#F4EFE6");
  const [headerTextColor, setHeaderTextColor] = useState("#FFFFFF");

  const [clubName, setClubName] = useState("DEVPUR CRICKET CLUB");
  const [matchTitle, setMatchTitle] = useState("PRACTICE MATCH 01");
  const [teamAName, setTeamAName] = useState("Devpur CC A");
  const [teamBName, setTeamBName] = useState("Devpur CC B");
  const [matchDate, setMatchDate] = useState("Fri, 02 Oct 2026");
  const [playTime, setPlayTime] = useState("9:30 – 4:30");
  const [reportBy, setReportBy] = useState("8:30 AM");
  const [venue, setVenue] = useState("Dadar Union, Matunga");
  const [format, setFormat] = useState("Red Ball • 40 overs");
  const [dressCode, setDressCode] = useState("Whites (Full cricket whites)");
  const [footerLeft, setFooterLeft] = useState("www.cricclubs.com");
  const [footerRight, setFooterRight] = useState("@devpurcricketclub");

  const [teamAPlayers, setTeamAPlayers] = useState<SquadPlayer[]>([]);
  const [teamBPlayers, setTeamBPlayers] = useState<SquadPlayer[]>([]);

  const [selectedPlayerId, setSelectedPlayerId] = useState("");
  const [targetGroup, setTargetGroup] = useState<"A" | "B">("A");
  const [playerBadge, setPlayerBadge] = useState("");

  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [saving, setSaving] = useState(false);

  async function loadData() {
    const [pRes, bRes] = await Promise.all([
      adminFetch<{ items: ExcelPlayer[] }>("/admin/approved-users"),
      adminFetch<{ items: SavedBanner[] }>("/admin/match-banners"),
    ]);
    setExcelPlayers(pRes.items);
    setSavedBanners(bRes.items);
    if (!selectedPlayerId && pRes.items.length > 0) {
      setSelectedPlayerId(pRes.items[0].id);
    }
  }

  useEffect(() => {
    loadData().catch((e) => setErr(e.message));
  }, []);

  function addPlayerToGroup() {
    const found = excelPlayers.find((p) => p.id === selectedPlayerId);
    if (!found) return;
    const entry: SquadPlayer = {
      id: found.id,
      name: found.full_name,
      area_city_name: found.area_city_name,
      phone: found.phone,
      badge: playerBadge,
    };
    const activeGroup = bannerMode === "SINGLE_TEAM" ? "A" : targetGroup;
    if (activeGroup === "A") {
      if (teamAPlayers.some((p) => p.id === found.id)) return;
      setTeamAPlayers((prev) => [...prev, entry]);
    } else {
      if (teamBPlayers.some((p) => p.id === found.id)) return;
      setTeamBPlayers((prev) => [...prev, entry]);
    }
  }

  async function saveBanner(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg("");
    setErr("");
    try {
      await adminFetch("/admin/match-banners", {
        method: "POST",
        body: JSON.stringify({
          banner_mode: bannerMode,
          club_name: clubName,
          match_title: matchTitle,
          team_a_name: teamAName,
          team_b_name: bannerMode === "SINGLE_TEAM" ? "" : teamBName,
          match_date: matchDate,
          play_time: playTime,
          report_by: reportBy,
          venue,
          format,
          dress_code: dressCode,
          footer_left: footerLeft,
          footer_right: footerRight,
          team_a_players: teamAPlayers,
          team_b_players: bannerMode === "SINGLE_TEAM" ? [] : teamBPlayers,
          style_config: { design, primaryColor, secondaryColor, bgColor, headerTextColor },
        }),
      });
      setMsg("Cricket match banner saved!");
      loadData();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to save banner");
    } finally {
      setSaving(false);
    }
  }

  function loadBannerIntoEditor(b: SavedBanner) {
    setBannerMode(b.banner_mode || "TWO_TEAM");
    setClubName(b.club_name);
    setMatchTitle(b.match_title);
    setTeamAName(b.team_a_name);
    setTeamBName(b.team_b_name || "Devpur CC B");
    setMatchDate(b.match_date);
    setPlayTime(b.play_time);
    setReportBy(b.report_by);
    setVenue(b.venue);
    setFormat(b.format);
    setDressCode(b.dress_code);
    setFooterLeft(b.footer_left);
    setFooterRight(b.footer_right);
    setTeamAPlayers(b.team_a_players || []);
    setTeamBPlayers(b.team_b_players || []);
    if (b.style_config) {
      if (b.style_config.design) setDesign(b.style_config.design);
      if (b.style_config.primaryColor) setPrimaryColor(b.style_config.primaryColor);
      if (b.style_config.secondaryColor) setSecondaryColor(b.style_config.secondaryColor);
      if (b.style_config.bgColor) setBgColor(b.style_config.bgColor);
      if (b.style_config.headerTextColor) setHeaderTextColor(b.style_config.headerTextColor);
    }
  }

  async function deleteBanner(id: string) {
    await adminFetch(`/admin/match-banners/${id}`, { method: "DELETE" });
    loadData();
  }

  const isDark = design === "dark_stadium";
  const effectiveBg = isDark ? "#0B1120" : bgColor;
  const effectiveCardBg = isDark ? "#1E293B" : "#FFFFFF";
  const effectiveText = isDark ? "#F8FAFC" : "#111827";

  function downloadPng() {
    const W = 1080;
    const H = 1350;
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = effectiveBg;
    ctx.fillRect(0, 0, W, H);

    // Header shapes per design
    ctx.fillStyle = primaryColor;
    if (design === "classic_slanted") {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(W, 0);
      ctx.lineTo(W, 210);
      ctx.lineTo(0, 260);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = secondaryColor;
      ctx.globalAlpha = 0.25;
      ctx.beginPath();
      ctx.arc(980, 65, 95, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    } else if (design === "modern_rounded") {
      ctx.beginPath();
      ctx.roundRect(36, 28, W - 72, 215, 28);
      ctx.fill();
    } else {
      const g = ctx.createLinearGradient(0, 0, W, 240);
      g.addColorStop(0, secondaryColor);
      g.addColorStop(1, primaryColor);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, 245);
    }

    ctx.fillStyle = headerTextColor;
    ctx.font = "800 34px sans-serif";
    ctx.fillText(clubName.toUpperCase(), 60, 96);
    ctx.font = "900 68px sans-serif";
    ctx.fillText(matchTitle.toUpperCase(), 60, 184);

    ctx.fillStyle = effectiveText;
    ctx.font = "800 38px sans-serif";
    ctx.fillText(
      bannerMode === "SINGLE_TEAM"
        ? `${teamAName}  —  OFFICIAL SQUAD`
        : `${teamAName}  vs  ${teamBName}`,
      48,
      325
    );

    const cards = [
      { label: "DATE", val: matchDate, dark: false },
      { label: "PLAY", val: playTime, dark: false },
      { label: "REPORT BY", val: reportBy, dark: true },
      { label: "VENUE", val: venue, dark: false },
      { label: "FORMAT", val: format, dark: false },
      { label: "DRESS CODE", val: dressCode, dark: false },
    ];
    cards.forEach((c, idx) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      const x = 48 + col * 334;
      const y = 355 + row * 108;
      ctx.fillStyle = c.dark ? secondaryColor : effectiveCardBg;
      ctx.strokeStyle = c.dark ? secondaryColor : "#CBD5E1";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(x, y, 316, 92, 14);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = primaryColor;
      ctx.font = "700 18px sans-serif";
      ctx.fillText(c.label, x + 20, y + 32);
      ctx.fillStyle = c.dark ? "#FFFFFF" : effectiveText;
      ctx.font = "700 24px sans-serif";
      ctx.fillText(c.val.slice(0, 22), x + 20, y + 68);
    });

    const drawSquad = (
      x: number,
      width: number,
      title: string,
      players: SquadPlayer[],
      isPrimaryHeader: boolean
    ) => {
      ctx.fillStyle = effectiveCardBg;
      ctx.strokeStyle = secondaryColor;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(x, 600, width, 635, 16);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isPrimaryHeader ? primaryColor : secondaryColor;
      ctx.beginPath();
      ctx.roundRect(x, 600, width, 62, [16, 16, 0, 0]);
      ctx.fill();

      ctx.fillStyle = "#FFFFFF";
      ctx.font = "800 26px sans-serif";
      ctx.fillText(title, x + 20, 640);
      ctx.font = "700 18px sans-serif";
      ctx.fillText(`SQUAD · ${players.length}`, x + width - 135, 639);

      players.slice(0, 14).forEach((p, idx) => {
        const py = 702 + idx * 39;
        ctx.fillStyle = primaryColor;
        ctx.font = "700 20px sans-serif";
        ctx.fillText(String(idx + 1).padStart(2, "0"), x + 20, py);
        ctx.fillStyle = effectiveText;
        ctx.font = "600 22px sans-serif";
        ctx.fillText(`${p.name} ${p.badge || ""}`.trim(), x + 64, py);
        ctx.strokeStyle = isDark ? "#334155" : "#E2E8F0";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x + 20, py + 11);
        ctx.lineTo(x + width - 20, py + 11);
        ctx.stroke();
      });
    };

    if (bannerMode === "SINGLE_TEAM") {
      drawSquad(48, 984, teamAName, teamAPlayers, true);
    } else {
      drawSquad(48, 470, teamAName, teamAPlayers, true);
      drawSquad(562, 470, teamBName, teamBPlayers, false);

      ctx.fillStyle = effectiveCardBg;
      ctx.strokeStyle = secondaryColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(540, 626, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = primaryColor;
      ctx.font = "800 22px sans-serif";
      ctx.fillText("VS", 525, 634);
    }

    ctx.fillStyle = secondaryColor;
    ctx.fillRect(0, 1275, W, 75);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "700 24px sans-serif";
    ctx.fillText(`LIVE SCORES ON  ${footerLeft}`, 48, 1321);
    ctx.fillText(footerRight, 760, 1321);

    const url = canvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = `${matchTitle.toLowerCase().replace(/\s+/g, "_")}_banner.png`;
    a.click();
  }

  return (
    <AdminShell title="Cricket Match Banner Maker">
      {msg && <div className="alertSuccess">{msg}</div>}
      {err && <div className="alertError">{err}</div>}

      {/* Template, Design & Color Customizer Bar */}
      <div className="card" style={{ marginBottom: "1.25rem", display: "grid", gap: "1rem" }}>
        <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between" }}>
          <div>
            <h2 style={{ fontSize: "1.05rem", fontWeight: 700 }}>Template, Design &amp; Color Theme</h2>
            <p style={{ fontSize: "0.84rem", color: "var(--text-muted)" }}>
              Choose 2 Teams or Single Team, pick a design style, and customize banner colors.
            </p>
          </div>
          <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
            <button
              type="button"
              className={`btn ${bannerMode === "TWO_TEAM" ? "btnPrimary" : "btnOutline"}`}
              onClick={() => setBannerMode("TWO_TEAM")}
            >
              2 Teams (VS)
            </button>
            <button
              type="button"
              className={`btn ${bannerMode === "SINGLE_TEAM" ? "btnPrimary" : "btnOutline"}`}
              onClick={() => setBannerMode("SINGLE_TEAM")}
            >
              Single Team
            </button>
          </div>
        </div>

        <div className="formGrid" style={{ alignItems: "end" }}>
          <div>
            <label style={{ fontSize: "0.8rem", fontWeight: 600 }}>Design Layout</label>
            <select
              className="select"
              value={design}
              onChange={(e) => setDesign(e.target.value as StyleConfig["design"])}
            >
              <option value="classic_slanted">Classic Slanted Sport</option>
              <option value="modern_rounded">Modern Rounded Card</option>
              <option value="dark_stadium">Night Stadium (Dark Mode)</option>
            </select>
          </div>

          <div>
            <label style={{ fontSize: "0.8rem", fontWeight: 600 }}>Primary Color</label>
            <input type="color" className="input" style={{ height: 40, padding: 4 }} value={primaryColor} onChange={(e) => setPrimaryColor(e.target.value)} />
          </div>
          <div>
            <label style={{ fontSize: "0.8rem", fontWeight: 600 }}>Secondary / Dark</label>
            <input type="color" className="input" style={{ height: 40, padding: 4 }} value={secondaryColor} onChange={(e) => setSecondaryColor(e.target.value)} />
          </div>
          <div>
            <label style={{ fontSize: "0.8rem", fontWeight: 600 }}>Background</label>
            <input type="color" className="input" style={{ height: 40, padding: 4 }} value={bgColor} onChange={(e) => setBgColor(e.target.value)} />
          </div>
          <div>
            <label style={{ fontSize: "0.8rem", fontWeight: 600 }}>Header Text</label>
            <input type="color" className="input" style={{ height: 40, padding: 4 }} value={headerTextColor} onChange={(e) => setHeaderTextColor(e.target.value)} />
          </div>
        </div>

        <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", alignItems: "center" }}>
          <span style={{ fontSize: "0.8rem", fontWeight: 700, color: "var(--text-muted)" }}>Quick Palettes:</span>
          {COLOR_PRESETS.map((p) => (
            <button
              key={p.name}
              type="button"
              className="btn btnOutline"
              style={{ padding: "0.35rem 0.75rem", fontSize: "0.78rem" }}
              onClick={() => {
                setPrimaryColor(p.style.primaryColor);
                setSecondaryColor(p.style.secondaryColor);
                setBgColor(p.style.bgColor);
                setHeaderTextColor(p.style.headerTextColor);
              }}
            >
              <span style={{ width: 10, height: 10, borderRadius: "50%", background: p.style.primaryColor, display: "inline-block" }} />
              {p.name}
            </button>
          ))}
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(380px, 1fr))", gap: "1.25rem", alignItems: "start" }}>
        <div className="card">
          <h2 style={{ fontSize: "1.1rem", fontWeight: 700, marginBottom: "0.85rem" }}>
            1. Match Details &amp; Excel Squad Selection
          </h2>

          <form onSubmit={saveBanner} style={{ display: "grid", gap: "0.85rem" }}>
            <div className="formGrid">
              <div>
                <label style={{ fontSize: "0.8rem", fontWeight: 600 }}>Club Name</label>
                <input className="input" value={clubName} onChange={(e) => setClubName(e.target.value)} required />
              </div>
              <div>
                <label style={{ fontSize: "0.8rem", fontWeight: 600 }}>Match Title</label>
                <input className="input" value={matchTitle} onChange={(e) => setMatchTitle(e.target.value)} required />
              </div>
              <div>
                <label style={{ fontSize: "0.8rem", fontWeight: 600 }}>
                  {bannerMode === "SINGLE_TEAM" ? "Team Name" : "Team A Name"}
                </label>
                <input className="input" value={teamAName} onChange={(e) => setTeamAName(e.target.value)} required />
              </div>
              {bannerMode === "TWO_TEAM" && (
                <div>
                  <label style={{ fontSize: "0.8rem", fontWeight: 600 }}>Team B Name</label>
                  <input className="input" value={teamBName} onChange={(e) => setTeamBName(e.target.value)} required />
                </div>
              )}
              <div>
                <label style={{ fontSize: "0.8rem", fontWeight: 600 }}>Date</label>
                <input className="input" value={matchDate} onChange={(e) => setMatchDate(e.target.value)} required />
              </div>
              <div>
                <label style={{ fontSize: "0.8rem", fontWeight: 600 }}>Play Time</label>
                <input className="input" value={playTime} onChange={(e) => setPlayTime(e.target.value)} required />
              </div>
              <div>
                <label style={{ fontSize: "0.8rem", fontWeight: 600 }}>Report By</label>
                <input className="input" value={reportBy} onChange={(e) => setReportBy(e.target.value)} required />
              </div>
              <div>
                <label style={{ fontSize: "0.8rem", fontWeight: 600 }}>Venue</label>
                <input className="input" value={venue} onChange={(e) => setVenue(e.target.value)} required />
              </div>
              <div>
                <label style={{ fontSize: "0.8rem", fontWeight: 600 }}>Format</label>
                <input className="input" value={format} onChange={(e) => setFormat(e.target.value)} required />
              </div>
              <div>
                <label style={{ fontSize: "0.8rem", fontWeight: 600 }}>Dress Code</label>
                <input className="input" value={dressCode} onChange={(e) => setDressCode(e.target.value)} required />
              </div>
              <div>
                <label style={{ fontSize: "0.8rem", fontWeight: 600 }}>Footer Website</label>
                <input className="input" value={footerLeft} onChange={(e) => setFooterLeft(e.target.value)} />
              </div>
              <div>
                <label style={{ fontSize: "0.8rem", fontWeight: 600 }}>Footer Handle</label>
                <input className="input" value={footerRight} onChange={(e) => setFooterRight(e.target.value)} />
              </div>
            </div>

            <div style={{ borderTop: "1px solid var(--border)", paddingTop: "0.9rem" }}>
              <h3 style={{ fontSize: "0.95rem", fontWeight: 700, marginBottom: "0.6rem" }}>
                Add Players from Excel Whitelist Only
              </h3>
              <div className="formGrid" style={{ alignItems: "end" }}>
                <div>
                  <label style={{ fontSize: "0.8rem", fontWeight: 600 }}>Select Excel Player</label>
                  <select
                    className="select"
                    value={selectedPlayerId}
                    onChange={(e) => setSelectedPlayerId(e.target.value)}
                  >
                    {excelPlayers.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.full_name} ({p.area_city_name})
                      </option>
                    ))}
                  </select>
                </div>
                {bannerMode === "TWO_TEAM" && (
                  <div>
                    <label style={{ fontSize: "0.8rem", fontWeight: 600 }}>Group / Team</label>
                    <select
                      className="select"
                      value={targetGroup}
                      onChange={(e) => setTargetGroup(e.target.value as "A" | "B")}
                    >
                      <option value="A">{teamAName} (Group A)</option>
                      <option value="B">{teamBName} (Group B)</option>
                    </select>
                  </div>
                )}
                <div>
                  <label style={{ fontSize: "0.8rem", fontWeight: 600 }}>Badge</label>
                  <select
                    className="select"
                    value={playerBadge}
                    onChange={(e) => setPlayerBadge(e.target.value)}
                  >
                    <option value="">None</option>
                    <option value="✈">Travel (✈)</option>
                    <option value="(C)">Captain (C)</option>
                    <option value="(WK)">Keeper (WK)</option>
                  </select>
                </div>
                <button type="button" className="btn btnPrimary" onClick={addPlayerToGroup}>
                  + Add Player
                </button>
              </div>
            </div>

            <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", marginTop: "0.5rem" }}>
              <button type="submit" className="btn btnPrimary" disabled={saving}>
                {saving ? "Saving..." : "Save Banner"}
              </button>
              <button type="button" className="btn btnGold" onClick={downloadPng}>
                Download HD PNG
              </button>
            </div>
          </form>
        </div>

        {/* Right: Live Banner Preview */}
        <div className="card" style={{ background: effectiveBg, border: `2px solid ${secondaryColor}`, color: effectiveText }}>
          <div
            style={{
              background:
                design === "dark_stadium"
                  ? `linear-gradient(135deg, ${secondaryColor} 0%, ${primaryColor} 100%)`
                  : primaryColor,
              color: headerTextColor,
              padding: "1.25rem",
              borderRadius: design === "classic_slanted" ? "12px 12px 28px 12px" : "18px",
              marginBottom: "1rem",
            }}
          >
            <div style={{ fontWeight: 800, fontSize: "0.95rem" }}>{clubName.toUpperCase()}</div>
            <div style={{ fontWeight: 900, fontSize: "1.8rem", lineHeight: 1.1 }}>{matchTitle.toUpperCase()}</div>
          </div>

          <div style={{ fontWeight: 800, fontSize: "1.15rem", marginBottom: "0.75rem", color: effectiveText }}>
            {bannerMode === "SINGLE_TEAM" ? (
              <span>{teamAName} &mdash; Official Squad</span>
            ) : (
              <>
                {teamAName} <span style={{ color: primaryColor, fontStyle: "italic" }}>vs</span> {teamBName}
              </>
            )}
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "0.5rem", marginBottom: "1rem" }}>
            {[
              { l: "DATE", v: matchDate, d: false },
              { l: "PLAY", v: playTime, d: false },
              { l: "REPORT BY", v: reportBy, d: true },
              { l: "VENUE", v: venue, d: false },
              { l: "FORMAT", v: format, d: false },
              { l: "DRESS CODE", v: dressCode, d: false },
            ].map((c) => (
              <div
                key={c.l}
                style={{
                  background: c.d ? secondaryColor : effectiveCardBg,
                  color: c.d ? "#fff" : effectiveText,
                  border: `1px solid ${c.d ? secondaryColor : "#cbd5e1"}`,
                  borderRadius: 10,
                  padding: "0.55rem",
                }}
              >
                <div style={{ fontSize: "0.65rem", fontWeight: 800, color: primaryColor }}>{c.l}</div>
                <div style={{ fontSize: "0.8rem", fontWeight: 700 }}>{c.v}</div>
              </div>
            ))}
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: bannerMode === "SINGLE_TEAM" ? "1fr" : "1fr 1fr",
              gap: "0.75rem",
            }}
          >
            {(bannerMode === "SINGLE_TEAM"
              ? [{ title: teamAName, list: teamAPlayers, primary: true, group: "A" as const }]
              : [
                  { title: teamAName, list: teamAPlayers, primary: true, group: "A" as const },
                  { title: teamBName, list: teamBPlayers, primary: false, group: "B" as const },
                ]
            ).map((sq) => (
              <div key={sq.group} style={{ background: effectiveCardBg, border: `1.5px solid ${secondaryColor}`, borderRadius: 12, overflow: "hidden" }}>
                <div
                  style={{
                    background: sq.primary ? primaryColor : secondaryColor,
                    color: "#fff",
                    padding: "0.55rem 0.75rem",
                    display: "flex",
                    justifyContent: "space-between",
                    fontWeight: 800,
                    fontSize: "0.85rem",
                  }}
                >
                  <span>{sq.title}</span>
                  <span>SQUAD · {sq.list.length}</span>
                </div>
                <div style={{ padding: "0.5rem" }}>
                  {sq.list.map((p, i) => (
                    <div
                      key={`${p.name}-${i}`}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        padding: "0.3rem 0.25rem",
                        borderBottom: `1px solid ${isDark ? "#334155" : "#e2e8f0"}`,
                        fontSize: "0.82rem",
                      }}
                    >
                      <span>
                        <strong style={{ color: primaryColor, marginRight: 6 }}>
                          {String(i + 1).padStart(2, "0")}
                        </strong>
                        {p.name} {p.badge}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          if (sq.group === "A") {
                            setTeamAPlayers((prev) => prev.filter((_, idx) => idx !== i));
                          } else {
                            setTeamBPlayers((prev) => prev.filter((_, idx) => idx !== i));
                          }
                        }}
                        style={{ border: "none", background: "transparent", color: "#ef4444", cursor: "pointer", fontWeight: 700 }}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                  {sq.list.length === 0 && (
                    <p style={{ fontSize: "0.78rem", color: "#64748b", padding: "0.5rem" }}>
                      Select players from Excel dropdown to add.
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div
            style={{
              background: secondaryColor,
              color: "#fff",
              padding: "0.65rem 1rem",
              borderRadius: 10,
              marginTop: "0.9rem",
              display: "flex",
              justifyContent: "space-between",
              fontSize: "0.78rem",
              fontWeight: 700,
            }}
          >
            <span>LIVE SCORES ON {footerLeft}</span>
            <span>{footerRight}</span>
          </div>
        </div>
      </div>

      {savedBanners.length > 0 && (
        <div className="card tableWrap" style={{ marginTop: "1.25rem" }}>
          <h3 style={{ fontSize: "1.05rem", fontWeight: 700, marginBottom: "0.75rem" }}>
            Saved Match Banners
          </h3>
          <table>
            <thead>
              <tr>
                <th>Template</th>
                <th>Match</th>
                <th>Teams</th>
                <th>Date</th>
                <th>Venue</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {savedBanners.map((b) => (
                <tr key={b.id}>
                  <td>
                    <span className={`badge ${b.banner_mode === "SINGLE_TEAM" ? "badgeSuccess" : "badgeWarning"}`}>
                      {b.banner_mode === "SINGLE_TEAM" ? "Single Team" : "2 Teams"}
                    </span>
                  </td>
                  <td style={{ fontWeight: 600 }}>{b.match_title}</td>
                  <td>{b.banner_mode === "SINGLE_TEAM" ? b.team_a_name : `${b.team_a_name} vs ${b.team_b_name}`}</td>
                  <td>{b.match_date}</td>
                  <td>{b.venue}</td>
                  <td>
                    <div style={{ display: "flex", gap: "0.5rem" }}>
                      <button type="button" className="btn btnOutline" onClick={() => loadBannerIntoEditor(b)}>
                        Load
                      </button>
                      <button type="button" className="btn btnDanger" onClick={() => deleteBanner(b.id)}>
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AdminShell>
  );
}
