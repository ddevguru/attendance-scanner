"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await apiFetch("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password, client_type: "web" }),
      });
      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="authSplit">
      <div className="authHero">
        <span className="brandBadge" style={{ width: "fit-content", marginBottom: "1rem" }}>
          SMART ATTENDANCE PORTAL
        </span>
        <h1 style={{ fontSize: "2.3rem", fontWeight: 800, lineHeight: 1.15, marginBottom: "1rem" }}>
          Fast, Verified &amp; Geo-Fenced Check-In
        </h1>
        <p style={{ color: "#cbd5e1", fontSize: "1rem", maxWidth: 440 }}>
          Sign in to scan attendance QR codes within your authorized location radius, view live window availability, and track your history.
        </p>
      </div>

      <div className="authFormPane">
        <div className="card" style={{ width: "100%", maxWidth: 430, padding: "2rem" }}>
          <h2 style={{ fontSize: "1.55rem", fontWeight: 800, marginBottom: "0.35rem" }}>
            Welcome Back
          </h2>
          <p style={{ color: "var(--text-muted)", marginBottom: "1.4rem", fontSize: "0.9rem" }}>
            Sign in to your SmartQR Attendance account
          </p>
          {error && <div className="alert alertError">{error}</div>}
          <form onSubmit={handleSubmit}>
            <div className="formGroup">
              <label className="label" htmlFor="email">Email Address</label>
              <input
                id="email"
                type="email"
                className="input"
                placeholder="you@example.com"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="formGroup">
              <label className="label" htmlFor="password">Password</label>
              <input
                id="password"
                type="password"
                className="input"
                placeholder="••••••••"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btnPrimary" style={{ width: "100%", padding: "0.78rem" }} disabled={loading}>
              {loading ? "Signing in..." : "Sign In"}
            </button>
          </form>
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: "1.15rem", fontSize: "0.88rem", fontWeight: 600 }}>
            <Link href="/register">Create account</Link>
            <Link href="/forgot-password">Forgot password?</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
