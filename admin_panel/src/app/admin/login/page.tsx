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
    <main style={{ maxWidth: 420, margin: "4rem auto", padding: "0 1rem" }}>
      <div className="card">
        <h1 style={{ color: "var(--navy)", marginBottom: "0.35rem" }}>Admin Console</h1>
        <p style={{ color: "var(--text-muted)", marginBottom: "1.25rem", fontSize: "0.9rem" }}>
          Sign in with your administrator credentials
        </p>
        {error && <div className="alertError">{error}</div>}
        <form onSubmit={handleLogin} style={{ display: "grid", gap: "0.9rem" }}>
          <div>
            <label style={{ fontSize: "0.85rem", fontWeight: 600 }}>Email</label>
            <input
              type="email"
              className="input"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div>
            <label style={{ fontSize: "0.85rem", fontWeight: 600 }}>Password</label>
            <input
              type="password"
              className="input"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btnPrimary" disabled={loading}>
            {loading ? "Authenticating..." : "Sign In to Admin"}
          </button>
        </form>
      </div>
    </main>
  );
}

