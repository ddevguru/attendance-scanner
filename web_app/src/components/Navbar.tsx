"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";

const LINKS = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/scan", label: "Scan QR" },
  { href: "/scan/history", label: "History" },
  { href: "/profile", label: "Profile" },
  { href: "/settings", label: "Settings" },
];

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
  );
}
