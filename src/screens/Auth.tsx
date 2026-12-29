import { useState } from "react";
import { api, ApiError } from "../api/client";
import { Logo } from "../components/Layout";
import { Button } from "../components/ui";
import RefMascot from "../components/RefMascot";
import { PixelBackdrop } from "../components/PixelWorld";

export default function Auth({ onAuthed }: { onAuthed: () => void }) {
  const [mode, setMode] = useState<"login" | "register">("register");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      if (mode === "register")
        await api.register({ email, password, name: name.trim() || "Developer" });
      else await api.login({ email, password });
      onAuthed();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not reach the server");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center px-4">
      <PixelBackdrop />
      <div className="soft-card relative z-10 w-full max-w-md rounded-[32px] p-7">
        <Logo />
        <div className="mt-6 flex items-center gap-3">
          <RefMascot size={96} />
          <div>
            <h1 className="text-[28px] font-black tracking-tight text-[#1d1848]">
              {mode === "register" ? "Create your account" : "Welcome back"}
            </h1>
            <p className="text-sm text-ink-soft">
              Sessions, decisions and saved code stay with your account.
            </p>
          </div>
        </div>
        <div className="mt-5 space-y-3">
          {mode === "register" && (
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              aria-label="Name"
              className="w-full rounded-2xl bg-white/90 px-4 py-3 outline-none focus:ring-2 focus:ring-violet"
            />
          )}
          <input
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email"
            type="email"
            aria-label="Email"
            className="w-full rounded-2xl bg-white/90 px-4 py-3 outline-none focus:ring-2 focus:ring-violet"
          />
          <input
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password (8+ characters)"
            type="password"
            aria-label="Password"
            onKeyDown={(e) => e.key === "Enter" && submit()}
            className="w-full rounded-2xl bg-white/90 px-4 py-3 outline-none focus:ring-2 focus:ring-violet"
          />
        </div>
        {error && <p className="mt-3 text-sm font-bold text-pink-deep">{error}</p>}
        <Button
          className="mt-5 w-full"
          size="lg"
          disabled={busy || !email || password.length < 8}
          onClick={submit}
        >
          {busy ? "Working…" : mode === "register" ? "Create account" : "Sign in"}
        </Button>
        <button
          className="mt-4 w-full text-sm font-extrabold text-violet"
          onClick={() => {
            setMode(mode === "register" ? "login" : "register");
            setError("");
          }}
        >
          {mode === "register" ? "Already have an account? Sign in" : "Need an account? Register"}
        </button>
      </div>
    </div>
  );
}
