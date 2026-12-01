"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";

export default function Navbar() {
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
        <span className="brandBadge">USER</span>
      </Link>
      <nav className="navLinks">
        <Link href="/dashboard" className="navLink">
          Dashboard
        </Link>
        <Link href="/scan" className="navLink">
          Scan QR
        </Link>
        <Link href="/scan/history" className="navLink">
          History
        </Link>
        <Link href="/profile" className="navLink">
          Profile
        </Link>
        <Link href="/settings" className="navLink">
          Settings
        </Link>
        <button type="button" onClick={handleLogout} className="btn btnGold">
          Logout
        </button>
      </nav>
    </header>
  );
}

