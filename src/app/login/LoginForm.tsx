"use client";

import { useActionState } from "react";
import { login } from "./actions";

export default function LoginForm() {
  const [error, action, pending] = useActionState(login, null);
  return (
    <form action={action} className="glass w-full max-w-sm rounded-3xl p-8 space-y-6">
      <div className="space-y-2 text-center">
        <p className="text-sm uppercase tracking-[0.3em] text-lilac/70">Writer’s door</p>
        <h1 className="font-display text-4xl text-moon">VijaySRJ’s Stories</h1>
        <p className="text-sm text-moon/60">Whisper the password to write.</p>
      </div>
      <input
        name="password"
        type="password"
        autoComplete="current-password"
        autoFocus
        required
        placeholder="Password"
        aria-label="Password"
        className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-moon placeholder:text-moon/30 outline-none focus:border-lilac/60 focus:ring-2 focus:ring-lilac/30 transition"
      />
      {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
      <button
        type="submit"
        disabled={pending}
        className="btn-glow w-full rounded-2xl px-4 py-3 font-medium text-night disabled:opacity-60"
      >
        {pending ? "Opening…" : "Enter"}
      </button>
    </form>
  );
}
