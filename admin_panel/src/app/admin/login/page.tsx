"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { adminFetch } from "@/lib/api";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await adminFetch<{ user: { role: string } }>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password, client_type: "web" }),
      });
      if (res.user.role !== "ADMIN" && res.user.role !== "SUPER_ADMIN") {
        setError("Access denied. Administrator privileges are required.");
        return;
      }
      router.push("/admin/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="authSplit">
      <div className="authHero">
        <span className="brandPill" style={{ width: "fit-content", marginBottom: "1rem" }}>
          ENTERPRISE ATTENDANCE SUITE
        </span>
        <h1 style={{ fontSize: "2.3rem", fontWeight: 800, lineHeight: 1.15, marginBottom: "1rem" }}>
          SmartQR Geo-Fencing &amp; Verification Console
        </h1>
        <p style={{ color: "#cbd5e1", fontSize: "1rem", maxWidth: 440 }}>
          Manage approved employee Excel lists, configure GPS geofences, launch live rotating QR sessions, and monitor attendance in real time.
        </p>
      </div>

      <div className="authFormPane">
        <div className="card" style={{ width: "100%", maxWidth: 420, padding: "2rem" }}>
          <h2 style={{ fontSize: "1.5rem", fontWeight: 800, marginBottom: "0.35rem" }}>
            Admin Sign In
          </h2>
          <p style={{ color: "var(--text-muted)", marginBottom: "1.5rem", fontSize: "0.9rem" }}>
            Enter your administrator credentials to continue
          </p>
          {error && <div className="alertError">{error}</div>}
          <form onSubmit={handleLogin} style={{ display: "grid", gap: "1rem" }}>
            <div>
              <label style={{ fontSize: "0.84rem", fontWeight: 600, display: "block", marginBottom: "0.35rem" }}>
                Email Address
              </label>
              <input
                type="email"
                className="input"
                placeholder="admin@example.com"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div>
              <label style={{ fontSize: "0.84rem", fontWeight: 600, display: "block", marginBottom: "0.35rem" }}>
                Password
              </label>
              <input
                type="password"
                className="input"
                placeholder="••••••••"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btnPrimary" style={{ padding: "0.78rem" }} disabled={loading}>
              {loading ? "Authenticating..." : "Sign In to Console"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
