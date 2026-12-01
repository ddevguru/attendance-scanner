"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);
    try {
      const res = await apiFetch<{ message: string }>("/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      setMessage(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="container" style={{ maxWidth: 440, marginTop: "3rem" }}>
      <div className="card">
        <h1 style={{ color: "var(--navy)", marginBottom: "0.35rem" }}>Reset Password</h1>
        <p style={{ color: "var(--text-muted)", marginBottom: "1.25rem", fontSize: "0.92rem" }}>
          Enter your registered email to receive reset instructions.
        </p>
        {message && <div className="alert alertSuccess">{message}</div>}
        {error && <div className="alert alertError">{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="formGroup">
            <label className="label">Email Address</label>
            <input
              type="email"
              className="input"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btnPrimary" style={{ width: "100%" }} disabled={loading}>
            {loading ? "Sending..." : "Send Reset Link"}
          </button>
        </form>
        <p style={{ marginTop: "1rem", fontSize: "0.88rem", textAlign: "center" }}>
          <Link href="/login">Back to Sign In</Link>
        </p>
      </div>
    </main>
  );
}

