"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { adminFetch } from "@/lib/api";

const NAV_ITEMS = [
  { href: "/admin/dashboard", label: "Dashboard" },
  { href: "/admin/users", label: "Users" },
  { href: "/admin/locations", label: "Locations & Geofence" },
  { href: "/admin/qr-codes", label: "QR Codes & Sessions" },
  { href: "/admin/schedules", label: "Schedules" },
  { href: "/admin/scan-policies", label: "Scan Policies" },
  { href: "/admin/scans", label: "Scan Records" },
  { href: "/admin/scan-attempts", label: "Rejected Attempts" },
  { href: "/admin/audit-logs", label: "Audit Logs" },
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
          <span className="goldPill">ADMIN</span>
        </div>
        <nav className="sideNav">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`sideLink ${pathname.startsWith(item.href) ? "sideLinkActive" : ""}`}
              onClick={() => setOpen(false)}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </aside>
      <div className="mainArea">
        <header className="topBar">
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
            <button type="button" className="hamburger" onClick={() => setOpen((o) => !o)}>
              Menu
            </button>
            <h1 style={{ fontSize: "1.2rem", color: "var(--navy)" }}>{title}</h1>
          </div>
          <button type="button" className="btn btnGold" onClick={logout}>
            Logout
          </button>
        </header>
        <div className="content">{children}</div>
      </div>
    </div>
  );
}

