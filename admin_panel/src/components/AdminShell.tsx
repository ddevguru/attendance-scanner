"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { adminFetch } from "@/lib/api";

const NAV_ITEMS = [
  { href: "/admin/dashboard", label: "Dashboard", icon: "📊" },
  { href: "/admin/approved-users", label: "Approved Excel List", icon: "📑" },
  { href: "/admin/users", label: "Registered Users", icon: "👥" },
  { href: "/admin/locations", label: "Locations & Geofence", icon: "📍" },
  { href: "/admin/qr-codes", label: "QR Codes & Sessions", icon: "🔲" },
  { href: "/admin/schedules", label: "Schedules", icon: "🕒" },
  { href: "/admin/scan-policies", label: "Scan Policies", icon: "🛡️" },
  { href: "/admin/scans", label: "Scan Records", icon: "✅" },
  { href: "/admin/scan-attempts", label: "Rejected Attempts", icon: "⚠️" },
  { href: "/admin/whatsapp-reports", label: "WhatsApp Auto-Reports", icon: "💬" },
  { href: "/admin/match-banners", label: "Match Banner Maker", icon: "🏏" },
  { href: "/admin/birthday-posters", label: "Birthday Posters", icon: "🎂" },
  { href: "/admin/audit-logs", label: "Audit Logs", icon: "📜" },
];

export default function AdminShell({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  async function logout() {
    try {
      await adminFetch("/auth/logout", { method: "POST" });
    } finally {
      router.push("/admin/login");
    }
  }

  return (
    <div className="adminLayout">
      <aside className={`sidebar ${open ? "sidebarOpen" : ""}`}>
        <div className="sidebarTitle">
          <span>SmartQR</span>
          <span className="brandPill">ADMIN</span>
        </div>
        <nav className="sideNav">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`sideLink ${pathname.startsWith(item.href) ? "sideLinkActive" : ""}`}
              onClick={() => setOpen(false)}
            >
              <span>{item.icon}</span>
              <span>{item.label}</span>
            </Link>
          ))}
        </nav>
      </aside>
      <div className="mainArea">
        <header className="topBar">
          <div style={{ display: "flex", alignItems: "center", gap: "0.85rem" }}>
            <button type="button" className="hamburger" onClick={() => setOpen((o) => !o)}>
              ☰ Menu
            </button>
            <h1 style={{ fontSize: "1.25rem", fontWeight: 700, color: "var(--slate-950)" }}>
              {title}
            </h1>
          </div>
          <button type="button" className="btn btnOutline" onClick={logout}>
            Sign Out
          </button>
        </header>
        <div className="content">{children}</div>
      </div>
    </div>
  );
}
