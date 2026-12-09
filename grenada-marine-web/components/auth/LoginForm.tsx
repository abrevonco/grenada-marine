"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Notice } from "@/components/assistant-admin/ui";
import { SessionProvider, safeNext, useSession } from "@/components/portal/session";

export function LoginForm() {
  return (
    <SessionProvider>
      <Form />
    </SessionProvider>
  );
}

function Form() {
  const { state, signIn } = useSession();
  const router = useRouter();
  const next = safeNext(useSearchParams().get("next"));
  const [key, setKey] = useState("");
  const [reveal, setReveal] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Someone who is already signed in goes straight through.
  useEffect(() => {
    if (state.status === "authenticated") router.replace(next);
  }, [state.status, router, next]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await signIn(key.trim());
      router.replace(next);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  const unavailable = state.status === "unavailable" ? state.message : null;

  return (
    <form onSubmit={submit} className="mt-8 space-y-5" noValidate>
      <label className="block">
        <span className="field-label">Secret admin key</span>
        <span className="relative block">
          <input
            type={reveal ? "text" : "password"}
            name="apiKey"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            required
            autoFocus
            value={key}
            onChange={(e) => setKey(e.target.value)}
            placeholder="abv_sk_…"
            className="field-input type-mono pr-20"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "login-error" : undefined}
          />
          <button
            type="button"
            onClick={() => setReveal((r) => !r)}
            aria-pressed={reveal}
            className="absolute inset-y-0 right-0 px-4 text-xs font-semibold text-muted hover:text-navy"
          >
            {reveal ? "Hide" : "Show"}
          </button>
        </span>
      </label>

      <div id="login-error" aria-live="polite">
        {(error || unavailable) && <Notice tone="error">{error ?? unavailable}</Notice>}
      </div>

      <button type="submit" className="btn btn-primary w-full justify-center" disabled={busy || key.trim() === "" || !!unavailable}>
        {busy ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
