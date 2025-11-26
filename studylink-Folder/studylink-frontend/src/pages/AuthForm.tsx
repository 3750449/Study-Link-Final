import React, { useState } from "react";

type Mode = "login" | "register";

type AuthSuccess = {
  token: string;
  user: {
    id?: string | number;
    email?: string;
    name?: string;
    [k: string]: unknown;
  };
};

type ApiError = { error?: string; message?: string } | string;

const API_BASE =
  (import.meta as any)?.env?.VITE_API_BASE?.replace(/\/$/, "") || "";

/**
 * POST helper that first tries /api/... then gracefully retries without /api
 * in case your server isn’t prefixed. Keeps your existing UI unchanged.
 */
async function postJSON<T>(path: string, body: unknown): Promise<T> {
  async function tryOnce(url: string) {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      // try to read json; fall back to text
      let details: ApiError = "";
      try {
        details = await res.json();
      } catch {
        try {
          details = await res.text();
        } catch {
          /* ignore */
        }
      }
      const msg =
        (typeof details === "string" ? details : details?.error || details?.message) ||
        `Request failed (${res.status})`;
      throw new Error(msg);
    }
    return (await res.json()) as T;
  }

  // 1) primary attempt (e.g. /api/auth/login)
  try {
    return await tryOnce(`${API_BASE}${path}`);
  } catch (e: any) {
    // 2) if the path is /api/... also try without /api (e.g. /auth/login)
    if (path.startsWith("/api/")) {
      const alt = path.replace(/^\/api/, "");
      return await tryOnce(`${API_BASE}${alt}`);
    }
    throw e;
  }
}

export default function AuthForm({
  onAuth,
}: {
  onAuth?: (auth: AuthSuccess) => void;
}) {
  // === keep your original state shape/names ===
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [message, setMessage] = useState<string>("");
  const [loading, setLoading] = useState(false);

  function switchMode(next: Mode) {
    if (next === mode) return;
    setMode(next);
    setMessage("");
    setPassword("");
    setConfirm("");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMessage("");

    if (!email || !password) {
      setMessage("Please enter email and password.");
      return;
    }
    if (mode === "register" && password !== confirm) {
      setMessage("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const path =
        mode === "login" ? "/api/auth/login" : "/api/auth/register";

      const data = await postJSON<AuthSuccess>(path, { email, password });

      // persist + notify app (doesn’t change your UI formatting)
      localStorage.setItem("auth", JSON.stringify(data));
      setMessage(mode === "login" ? "Logged in successfully." : "Registered successfully.");
      onAuth?.(data);
    } catch (err: any) {
      setMessage(err?.message || "Request failed.");
    } finally {
      setLoading(false);
    }
  }

  // === keep your original markup & classes ===
  return (
    <div className="auth-container">
      <div className="auth-card">
        <div className="auth-header">
          <h2 className="auth-title">StudyLink</h2>
          <div className="auth-tabs">
            <button
              type="button"
              className={mode === "login" ? "tab active" : "tab"}
              onClick={() => switchMode("login")}
              disabled={loading}
            >
              Login
            </button>
            <button
              type="button"
              className={mode === "register" ? "tab active" : "tab"}
              onClick={() => switchMode("register")}
              disabled={loading}
            >
              Register
            </button>
          </div>
        </div>

        <div className="auth-body">
          <form onSubmit={handleSubmit}>
            <div className="field">
              <label htmlFor="email">Email</label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@school.edu"
              />
            </div>

            <div className="field">
              <label htmlFor="password">Password</label>
              <input
                id="password"
                type="password"
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
              />
            </div>

            {mode === "register" && (
              <div className="field">
                <label htmlFor="confirm">Confirm Password</label>
                <input
                  id="confirm"
                  type="password"
                  autoComplete="new-password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  placeholder="••••••••"
                />
              </div>
            )}

            <button className="auth-submit" type="submit" disabled={loading}>
              {loading ? (mode === "login" ? "Logging in..." : "Registering...") : (mode === "login" ? "Login" : "Register")}
            </button>
          </form>
        </div>

        <div className="auth-footer">
          {message ? <div className="auth-message">{message}</div> : null}
        </div>
      </div>
    </div>
  );
}
