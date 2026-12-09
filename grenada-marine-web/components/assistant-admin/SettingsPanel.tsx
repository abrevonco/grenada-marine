"use client";

import type { TenantConfig, TenantConfigResponse } from "@abrevon/chatbot-contracts";
import { useEffect, useState, type FormEvent } from "react";
import { adminApi } from "./api";
import { Field, Notice, Panel } from "./ui";

const lines = (s: string) => s.split("\n").map((l) => l.trim()).filter(Boolean);

/** The few things the business owns: what the assistant says. Everything technical stays out of sight. */
export function SettingsPanel() {
  const [config, setConfig] = useState<TenantConfig | null>(null);
  const [suggested, setSuggested] = useState("");
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const apply = (r: TenantConfigResponse) => {
    setConfig(r.config);
    setSuggested(r.config.assistant.suggestedQuestions.join("\n"));
  };

  useEffect(() => {
    adminApi<TenantConfigResponse>("/config")
      .then(apply)
      .catch((e) => setMessage({ tone: "error", text: (e as Error).message }));
  }, []);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!config) return;
    setBusy(true);
    setMessage(null);
    try {
      apply(
        await adminApi<TenantConfigResponse>("/config", {
          method: "PATCH",
          json: {
            assistant: { ...config.assistant, suggestedQuestions: lines(suggested) },
            scope: { outOfScopeMessage: config.scope.outOfScopeMessage },
          },
        }),
      );
      setMessage({ tone: "success", text: "Saved. Visitors see the change on their next question." });
    } catch (err) {
      setMessage({ tone: "error", text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  if (!config) return message ? <Notice tone={message.tone}>{message.text}</Notice> : <p className="text-muted">Loading…</p>;

  const setAssistant = (patch: Partial<TenantConfig["assistant"]>) => setConfig({ ...config, assistant: { ...config.assistant, ...patch } });

  return (
    <form onSubmit={save}>
      <Panel title="What the assistant says" intro="The wording visitors see in the chat window.">
        <div className="grid max-w-3xl gap-6">
          <Field label="Assistant name" hint="Shown at the top of the chat.">
            <input className="field-input" required value={config.assistant.name} onChange={(e) => setAssistant({ name: e.target.value })} />
          </Field>
          <Field label="Welcome message" hint="The first thing visitors read.">
            <textarea className="field-input !min-h-[5rem]" required value={config.assistant.greeting} onChange={(e) => setAssistant({ greeting: e.target.value })} />
          </Field>
          <Field label="When it can’t find an answer" hint="Shown when the question is about the yard but isn’t covered yet. Say how to reach the office.">
            <textarea
              className="field-input !min-h-[5rem]"
              required
              value={config.assistant.fallbackMessage}
              onChange={(e) => setAssistant({ fallbackMessage: e.target.value })}
            />
          </Field>
          <Field label="When asked about something unrelated" hint="For questions that have nothing to do with the yard, like the weather or sports.">
            <textarea
              className="field-input !min-h-[5rem]"
              required
              value={config.scope.outOfScopeMessage}
              onChange={(e) => setConfig({ ...config, scope: { ...config.scope, outOfScopeMessage: e.target.value } })}
            />
          </Field>
          <Field label="Suggested questions" hint="One per line (up to 8). Shown to visitors before they type.">
            <textarea className="field-input !min-h-[7rem]" value={suggested} onChange={(e) => setSuggested(e.target.value)} />
          </Field>
        </div>
      </Panel>

      <div className="sticky bottom-0 mt-10 flex flex-wrap items-center gap-4 border-t border-line bg-warm py-4">
        <button className="btn btn-primary" disabled={busy}>
          {busy ? "Saving…" : "Save changes"}
        </button>
        {message && <Notice tone={message.tone}>{message.text}</Notice>}
      </div>
    </form>
  );
}
