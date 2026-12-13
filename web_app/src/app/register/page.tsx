"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import PhotoPicker from "@/components/PhotoPicker";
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
  const [profilePhoto, setProfilePhoto] = useState<string | null>(null);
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
        body: JSON.stringify({ ...form, profile_photo: profilePhoto }),
      });
      router.push("/login");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="authSplit">
      <div className="authHero">
        <span className="brandBadge" style={{ width: "fit-content", marginBottom: "1rem" }}>
          PRE-APPROVED REGISTRATION
        </span>
        <h1 style={{ fontSize: "2.3rem", fontWeight: 800, lineHeight: 1.15, marginBottom: "1rem" }}>
          Create Your Verified Profile
        </h1>
        <p style={{ color: "#cbd5e1", fontSize: "1rem", maxWidth: 440 }}>
          Enter the mobile number approved by your administrator and capture or upload your profile photo to get started.
        </p>
      </div>

      <div className="authFormPane">
        <div className="card" style={{ width: "100%", maxWidth: 480, padding: "1.85rem" }}>
          <h2 style={{ fontSize: "1.5rem", fontWeight: 800, marginBottom: "0.3rem" }}>
            Create Account
          </h2>
          <p style={{ color: "var(--text-muted)", marginBottom: "1.1rem", fontSize: "0.88rem" }}>
            Your mobile number must match the administrator&apos;s Excel list.
          </p>
          {error && <div className="alert alertError">{error}</div>}
          <form onSubmit={handleSubmit}>
            <PhotoPicker value={profilePhoto} onChange={setProfilePhoto} />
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
              <label className="label">Approved Mobile Number</label>
              <input
                type="tel"
                className="input"
                placeholder="e.g. 9876543210"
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
            <button type="submit" className="btn btnPrimary" style={{ width: "100%", padding: "0.78rem" }} disabled={loading}>
              {loading ? "Verifying & Creating Account..." : "Register"}
            </button>
          </form>
          <p style={{ marginTop: "1rem", fontSize: "0.88rem", textAlign: "center", fontWeight: 600 }}>
            Already registered? <Link href="/login">Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
