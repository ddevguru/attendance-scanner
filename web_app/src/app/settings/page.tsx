"use client";

import Navbar from "@/components/Navbar";

export default function SettingsPage() {
  return (
    <>
      <Navbar />
      <main className="container" style={{ maxWidth: 680 }}>
        <div className="card">
          <h1 style={{ color: "var(--navy)", marginBottom: "0.75rem" }}>Settings &amp; Security</h1>
          <p style={{ color: "var(--text-muted)", marginBottom: "1rem" }}>
            Browser attendance scanning relies on WebRTC Camera Access and HTML5 Geolocation APIs.
          </p>
          <ul style={{ paddingLeft: "1.25rem", display: "grid", gap: "0.5rem" }}>
            <li>Ensure your browser has <strong>Camera</strong> and <strong>Location</strong> permissions enabled for this site.</li>
            <li>In production, both permissions require a valid <strong>HTTPS</strong> connection.</li>
            <li>Note: Standard browser geolocation cannot provide native hardware device-integrity signals (such as Android Play Integrity). For high-assurance verification, use the official Android mobile application.</li>
          </ul>
        </div>
      </main>
    </>
  );
}

