"use client";

import { FormEvent, useEffect, useState } from "react";
import Navbar from "@/components/Navbar";
import { apiFetch } from "@/lib/api";

export default function ProfilePage() {
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    apiFetch<{ profile: { full_name: string; phone: string; email: string; role: string } }>("/users/profile")
      .then((res) => {
        setFullName(res.profile.full_name);
        setPhone(res.profile.phone);
        setEmail(res.profile.email);
        setRole(res.profile.role);
      })
      .catch((e) => setErr(e.message));
  }, []);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setMsg("");
    setErr("");
    try {
      await apiFetch("/users/profile", {
        method: "PUT",
        body: JSON.stringify({ full_name: fullName, phone }),
      });
      setMsg("Profile updated successfully.");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Update failed");
    }
  }

  return (
    <>
      <Navbar />
      <main className="container" style={{ maxWidth: 540 }}>
        <div className="card">
          <h1 style={{ color: "var(--navy)", marginBottom: "1rem" }}>My Profile</h1>
          {msg && <div className="alert alertSuccess">{msg}</div>}
          {err && <div className="alert alertError">{err}</div>}
          <form onSubmit={handleSave}>
            <div className="formGroup">
              <label className="label">Email</label>
              <input className="input" value={email} disabled />
            </div>
            <div className="formGroup">
              <label className="label">Role</label>
              <input className="input" value={role} disabled />
            </div>
            <div className="formGroup">
              <label className="label">Full Name</label>
              <input className="input" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
            </div>
            <div className="formGroup">
              <label className="label">Mobile Number</label>
              <input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} required />
            </div>
            <button type="submit" className="btn btnPrimary">Save Changes</button>
          </form>
        </div>
      </main>
    </>
  );
}

