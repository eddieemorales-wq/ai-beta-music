"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [sessionEmail, setSessionEmail] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => {
      if (active) setSessionEmail(data.user?.email ?? null);
    });
    return () => {
      active = false;
    };
  }, []);

  async function handleSignIn(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setStatus("");
    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        setStatus(error.message);
        return;
      }
      setSessionEmail(data.user?.email ?? null);
      setStatus("Signed in. Redirecting to dashboard...");
      router.refresh();
      router.push("/dashboard");
    } catch {
      setStatus("Sign-in request failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSignOut() {
    setBusy(true);
    setStatus("");
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      setSessionEmail(null);
      setStatus("Signed out.");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      style={{
        maxWidth: "420px",
        padding: "22px",
        borderRadius: "16px",
        background: "#11152b",
        border: "1px solid rgba(232, 121, 168, 0.3)",
        display: "flex",
        flexDirection: "column",
        gap: "14px",
      }}
    >
      <h1 style={{ margin: 0, fontSize: "1.35rem", color: "#eef7ff" }}>
        Sandbox Sign In
      </h1>
      <p style={{ margin: 0, fontSize: "0.86rem", color: "#8fb3d4" }}>
        Current session: {sessionEmail ? sessionEmail : "Signed out"}
      </p>

      <form
        onSubmit={(e) => void handleSignIn(e)}
        style={{ display: "flex", flexDirection: "column", gap: "10px" }}
      >
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Test user email"
          autoComplete="email"
          style={{
            padding: "10px 12px",
            borderRadius: "10px",
            border: "1px solid rgba(56, 232, 255, 0.35)",
            background: "#090b16",
            color: "#eef7ff",
          }}
        />
        <input
          type="password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password"
          autoComplete="current-password"
          style={{
            padding: "10px 12px",
            borderRadius: "10px",
            border: "1px solid rgba(56, 232, 255, 0.35)",
            background: "#090b16",
            color: "#eef7ff",
          }}
        />
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <button
            type="submit"
            disabled={busy}
            style={{
              padding: "9px 16px",
              borderRadius: "999px",
              border: "1px solid #38e8ff",
              background: "#38e8ff",
              color: "#090b16",
              fontWeight: 800,
              cursor: "pointer",
            }}
          >
            Sign In
          </button>
          {sessionEmail ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleSignOut()}
              style={{
                padding: "9px 14px",
                borderRadius: "999px",
                border: "1px solid rgba(232, 121, 168, 0.45)",
                background: "transparent",
                color: "#f4b8d1",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Sign Out
            </button>
          ) : null}
          <Link
            href="/dashboard"
            style={{
              padding: "9px 14px",
              borderRadius: "999px",
              border: "1px solid rgba(56, 232, 255, 0.35)",
              color: "#38e8ff",
              textDecoration: "none",
              fontSize: "0.86rem",
            }}
          >
            Dashboard
          </Link>
        </div>
      </form>

      {status ? (
        <div role="status" style={{ fontSize: "0.85rem", color: "#38e8ff" }}>
          {status}
        </div>
      ) : null}
    </div>
  );
}