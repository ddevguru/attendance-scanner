"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";

const LINKS = [
  { href: "/dashboard", label: "Dashboard", short: "Home", icon: "🏠" },
  { href: "/scan", label: "Scan QR", short: "Scan QR", icon: "📷" },
  { href: "/scan/history", label: "History", short: "History", icon: "🕒" },
  { href: "/profile", label: "Profile", short: "Profile", icon: "👤" },
  { href: "/settings", label: "Settings", short: "Settings", icon: "⚙️" },
];

const BOTTOM_LINKS = LINKS.slice(0, 4);

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();

  async function handleLogout() {
    try {
      await apiFetch("/auth/logout", { method: "POST" });
    } finally {
      router.push("/login");
    }
  }

  return (
    <>
      <header className="topNav">
        <Link href="/dashboard" className="brand">
          <span>SmartQR Attendance</span>
          <span className="brandBadge">PORTAL</span>
        </Link>
        <nav className="navLinks">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={`navLink ${pathname === l.href ? "navLinkActive" : ""}`}
            >
              {l.label}
            </Link>
          ))}
          <button type="button" onClick={handleLogout} className="btn btnOutline" style={{ padding: "0.45rem 0.95rem" }}>
            Sign Out
          </button>
        </nav>
      </header>

      <nav className="bottomNav" aria-label="Bottom Navigation">
        {BOTTOM_LINKS.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className={`bottomNavItem ${pathname === l.href ? "bottomNavItemActive" : ""}`}
          >
            <span style={{ fontSize: "1.15rem" }}>{l.icon}</span>
            <span>{l.short}</span>
          </Link>
        ))}
      </nav>
    </>
  );
}
