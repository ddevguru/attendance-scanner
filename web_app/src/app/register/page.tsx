"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    full_name: "",
    email: "",
    phone: "",
    password: "",
    confirm_password: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (form.password !== form.confirm_password) {
      setError("Passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      await apiFetch("/auth/register", {
        method: "POST",
        body: JSON.stringify(form),
      });
      router.push("/login");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="container" style={{ maxWidth: 480, marginTop: "2rem" }}>
      <div className="card">
        <h1 style={{ color: "var(--navy)", marginBottom: "0.35rem" }}>Create Account</h1>
        <p style={{ color: "var(--text-muted)", marginBottom: "1.25rem", fontSize: "0.92rem" }}>
          Register for SmartQR Attendance
        </p>
        {error && <div className="alert alertError">{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="formGroup">
            <label className="label">Full Name</label>
            <input
              type="text"
              className="input"
              required
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
            />
          </div>
          <div className="formGroup">
            <label className="label">Email Address</label>
            <input
              type="email"
              className="input"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </div>
          <div className="formGroup">
            <label className="label">Mobile Number</label>
            <input
              type="tel"
              className="input"
              required
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </div>
          <div className="formGroup">
            <label className="label">Password (min 8 chars)</label>
            <input
              type="password"
              className="input"
              minLength={8}
              required
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
          </div>
          <div className="formGroup">
            <label className="label">Confirm Password</label>
            <input
              type="password"
              className="input"
              minLength={8}
              required
              value={form.confirm_password}
              onChange={(e) => setForm({ ...form, confirm_password: e.target.value })}
            />
          </div>
          <button type="submit" className="btn btnPrimary" style={{ width: "100%" }} disabled={loading}>
            {loading ? "Creating Account..." : "Register"}
          </button>
        </form>
        <p style={{ marginTop: "1rem", fontSize: "0.88rem", textAlign: "center" }}>
          Already registered? <Link href="/login">Sign in</Link>
        </p>
      </div>
    </main>
  );
}

