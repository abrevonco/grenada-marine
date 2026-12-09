"use client";

import type { AdminSessionResponse } from "@abrevon/chatbot-contracts";
import { useEffect, useState, type FormEvent } from "react";
import { adminApi, ApiError } from "./api";
import { KnowledgePanel } from "./KnowledgePanel";
import { Playground } from "./Playground";
import { SettingsPanel } from "./SettingsPanel";
import { SourcesPanel } from "./SourcesPanel";
import { UnansweredPanel } from "./UnansweredPanel";
import { UsagePanel } from "./UsagePanel";
import { Notice } from "./ui";

const TABS = [
  { id: "playground", label: "Playground" },
  { id: "knowledge", label: "Knowledge" },
  { id: "sources", label: "Documents & website" },
  { id: "unanswered", label: "Unanswered" },
  { id: "settings", label: "Settings" },
  { id: "usage", label: "Usage" },
] as const;
type TabId = (typeof TABS)[number]["id"];

export function AdminApp() {
  const [session, setSession] = useState<AdminSessionResponse | null | undefined>(undefined);
  const [tab, setTab] = useState<TabId>("playground");
  const [startupError, setStartupError] = useState<string | null>(null);

  useEffect(() => {
    adminApi<AdminSessionResponse>("/admin/session")
      .then((s) => {
        const fromHash = window.location.hash.slice(1) as TabId;
        if (TABS.some((t) => t.id === fromHash)) setTab(fromHash);
        setSession(s);
      })
      .catch((e: ApiError) => {
        if (e.status === 503) setStartupError(e.message);
        setSession(null);
      });
  }, []);

  const select = (id: TabId) => {
    setTab(id);
    history.replaceState(null, "", `#${id}`);
  };

  const signOut = async () => {
    await adminApi("/admin/session", { method: "DELETE" }).catch(() => undefined);
    setSession(null);
  };

  if (session === undefined) return <p className="text-muted">Loading…</p>;
  if (startupError) {
    return (
      <Notice tone="error">
        {startupError} Check the server log, and that the database and embedding provider configured in .env.local are running
        (see docs/CHATBOT.md).
      </Notice>
    );
  }
  if (!session) return <SignIn onSignedIn={setSession} />;

  return (
    <div>
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="type-eyebrow text-teal-ink">Knowledge assistant</p>
          <h1 className="type-h2 mt-3">{session.tenant.name}</h1>
          <p className="type-mono mt-2 text-xs text-muted">
            {session.tenant.slug} · {session.tenant.plan === "paid" ? "Paid plan — AI answers available" : "Free plan — knowledge answers"}
          </p>
        </div>
        <button type="button" onClick={signOut} className="btn btn-secondary !min-h-0 !py-2.5 !text-sm">
          Sign out
        </button>
      </div>

      <nav aria-label="Assistant administration" className="mt-8 overflow-x-auto border-b border-line">
        <ul className="flex min-w-max gap-1">
          {TABS.map((t) => (
            <li key={t.id}>
              <button
                type="button"
                onClick={() => select(t.id)}
                aria-current={tab === t.id ? "page" : undefined}
                className={`-mb-px border-b-2 px-4 py-3 font-heading text-[0.9375rem] font-semibold transition-colors ${
                  tab === t.id ? "border-navy text-navy" : "border-transparent text-muted hover:text-navy"
                }`}
              >
                {t.label}
              </button>
            </li>
          ))}
        </ul>
      </nav>

      <div className="mt-8">
        {tab === "playground" && <Playground plan={session.tenant.plan} />}
        {tab === "knowledge" && <KnowledgePanel />}
        {tab === "sources" && <SourcesPanel />}
        {tab === "unanswered" && <UnansweredPanel />}
        {tab === "settings" && <SettingsPanel />}
        {tab === "usage" && <UsagePanel />}
      </div>
    </div>
  );
}

function SignIn({ onSignedIn }: { onSignedIn: (s: AdminSessionResponse) => void }) {
  const [key, setKey] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      onSignedIn(await adminApi<AdminSessionResponse>("/admin/session", { method: "POST", json: { apiKey: key } }));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-lg">
      <p className="type-eyebrow text-teal-ink">Knowledge assistant</p>
      <h1 className="type-h2 mt-3">Sign in</h1>
      <p className="mt-4 text-muted">
        Use your business&apos;s secret admin key (it starts with <code className="type-mono text-sm">abv_sk_</code>). It is exchanged for a
        12-hour session and is never stored in the browser.
      </p>
      <form onSubmit={submit} className="mt-8 space-y-5">
        <label className="block">
          <span className="field-label">Secret admin key</span>
          <input
            type="password"
            autoComplete="off"
            required
            value={key}
            onChange={(e) => setKey(e.target.value)}
            className="field-input type-mono"
            aria-invalid={error ? true : undefined}
          />
        </label>
        {error && <Notice tone="error">{error}</Notice>}
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </div>
  );
}
