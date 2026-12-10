"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";
import Brand from "@/components/Brand";
import { IconAlert, IconArrowLeft, IconArrowRight, IconLock, IconUser } from "@/components/Icons";
import { api } from "@/lib/client";

export default function AdminLoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/api/admin/login", { method: "POST", json: { username, password } });
      router.replace("/admin");
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="page">
      <header className="topbar">
        <Brand />
        <button className="btn btn-ghost" onClick={() => router.push("/")}>
          <IconArrowLeft size={18} /> Candidate portal
        </button>
      </header>
      <div className="login-wrap">
        <form className="login-card glass-strong rise" onSubmit={submit}>
          <div className="login-logo">
            <Image src="/logo.png" alt="Sobadhanavi Limited" width={190} height={122} priority />
          </div>
          <div style={{ textAlign: "center" }}>
            <h1 style={{ fontSize: 24 }}>Administrator sign in</h1>
            <p className="muted" style={{ marginTop: 6 }}>Manage questions, results and examination settings.</p>
          </div>
          <div className="field">
            <label htmlFor="u">Username</label>
            <div className="input-wrap">
              <IconUser size={18} />
              <input id="u" className="input" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" autoFocus />
            </div>
          </div>
          <div className="field">
            <label htmlFor="p">Password</label>
            <div className="input-wrap">
              <IconLock size={18} />
              <input id="p" type="password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
            </div>
          </div>
          {error && <div className="form-error"><IconAlert size={16} /> {error}</div>}
          <button className="btn btn-navy btn-block" disabled={busy}>
            {busy ? <span className="spinner" /> : null} Sign in <IconArrowRight size={18} />
          </button>
        </form>
      </div>
    </div>
  );
}
