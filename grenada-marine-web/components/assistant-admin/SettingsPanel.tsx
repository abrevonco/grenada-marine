"use client";

import type { TenantConfig, TenantConfigResponse } from "@abrevon/chatbot-contracts";
import { useEffect, useState, type FormEvent } from "react";
import { adminApi } from "./api";
import { Field, Notice, Panel } from "./ui";

const lines = (s: string) => s.split("\n").map((l) => l.trim()).filter(Boolean);
const numOrNull = (s: string) => (s.trim() === "" ? null : Number(s));

export function SettingsPanel() {
  const [data, setData] = useState<TenantConfigResponse | null>(null);
  const [form, setForm] = useState<TenantConfig | null>(null);
  const [suggested, setSuggested] = useState("");
  const [origins, setOrigins] = useState("");
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const apply = (r: TenantConfigResponse) => {
    setData(r);
    setForm(r.config);
    setSuggested(r.config.assistant.suggestedQuestions.join("\n"));
    setOrigins(r.config.allowedOrigins.join("\n"));
  };

  useEffect(() => {
    adminApi<TenantConfigResponse>("/config")
      .then(apply)
      .catch((e) => setMessage({ tone: "error", text: (e as Error).message }));
  }, []);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!form) return;
    setBusy(true);
    setMessage(null);
    try {
      apply(
        await adminApi<TenantConfigResponse>("/config", {
          method: "PATCH",
          json: {
            assistant: { ...form.assistant, suggestedQuestions: lines(suggested) },
            answering: form.answering,
            retrieval: form.retrieval,
            limits: form.limits,
            allowedOrigins: lines(origins),
          },
        }),
      );
      setMessage({ tone: "success", text: "Settings saved. They apply to the next question." });
    } catch (err) {
      setMessage({ tone: "error", text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  if (!form || !data) return message ? <Notice tone={message.tone}>{message.text}</Notice> : <p className="text-muted">Loading…</p>;

  const set = <K extends keyof TenantConfig>(section: K, patch: Partial<TenantConfig[K]>) =>
    setForm({ ...form, [section]: { ...(form[section] as object), ...patch } });
  const paid = data.entitlements.answerModes.includes("llm");
  const provider = data.availableLlmProviders.find((p) => p.id === (form.answering.llmProvider ?? data.availableLlmProviders[0]?.id));

  return (
    <form onSubmit={save} className="space-y-14">
      <Panel title="Assistant" intro="What visitors see in the chat window.">
        <div className="grid gap-5 md:grid-cols-2">
          <Field label="Name">
            <input className="field-input" value={form.assistant.name} onChange={(e) => set("assistant", { name: e.target.value })} />
          </Field>
          <Field label="Input placeholder">
            <input className="field-input" value={form.assistant.inputPlaceholder} onChange={(e) => set("assistant", { inputPlaceholder: e.target.value })} />
          </Field>
          <div className="md:col-span-2">
            <Field label="Greeting">
              <textarea className="field-input !min-h-[5rem]" value={form.assistant.greeting} onChange={(e) => set("assistant", { greeting: e.target.value })} />
            </Field>
          </div>
          <div className="md:col-span-2">
            <Field label="Fallback message" hint="Shown when the knowledge base cannot support an answer. Say how to reach a person.">
              <textarea className="field-input !min-h-[5rem]" value={form.assistant.fallbackMessage} onChange={(e) => set("assistant", { fallbackMessage: e.target.value })} />
            </Field>
          </div>
          <Field label="Suggested questions" hint="One per line, up to 8. Shown before the first question.">
            <textarea className="field-input" value={suggested} onChange={(e) => setSuggested(e.target.value)} />
          </Field>
          <Field label="Disclaimer" hint="Short line under the input.">
            <textarea className="field-input" value={form.assistant.disclaimer} onChange={(e) => set("assistant", { disclaimer: e.target.value })} />
          </Field>
        </div>
      </Panel>

      <Panel
        title="Answering"
        intro={
          <>
            Visitors currently get <strong>{data.effectiveMode === "llm" ? "AI answers" : "knowledge answers"}</strong>
            {data.effectiveModeReason ? ` — ${data.effectiveModeReason}` : "."} Knowledge answers quote your published content directly; AI answers
            write a reply from the same content and cite it.
          </>
        }
      >
        <div className="grid gap-5 md:grid-cols-2">
          <Field label="Answer mode" hint={paid ? undefined : "AI answers are part of the paid plan."}>
            <select
              className="field-input"
              value={form.answering.mode}
              onChange={(e) => set("answering", { mode: e.target.value as "extractive" | "llm" })}
            >
              <option value="extractive">Knowledge answers (quote passages)</option>
              <option value="llm" disabled={!paid}>
                AI answers (generated from passages)
              </option>
            </select>
          </Field>
          <Field label="AI provider" hint="Configured on the server; keys never reach the browser.">
            <select
              className="field-input"
              disabled={!paid || data.availableLlmProviders.length === 0}
              value={form.answering.llmProvider ?? ""}
              onChange={(e) => set("answering", { llmProvider: e.target.value || null, llmModel: null })}
            >
              <option value="">{data.availableLlmProviders.length ? "Default" : "None configured"}</option>
              {data.availableLlmProviders.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Model" hint={provider ? `Leave empty for ${provider.defaultModel}` : undefined}>
            <input
              className="field-input type-mono"
              disabled={!paid}
              value={form.answering.llmModel ?? ""}
              onChange={(e) => set("answering", { llmModel: e.target.value.trim() || null })}
            />
          </Field>
          <Field label="Maximum response tokens" hint={`Plan ceiling ${data.entitlements.maxOutputTokens || "—"}`}>
            <input
              type="number"
              min={64}
              max={4096}
              className="field-input"
              disabled={!paid}
              value={form.answering.maxOutputTokens}
              onChange={(e) => set("answering", { maxOutputTokens: Number(e.target.value) })}
            />
          </Field>
          <div className="md:col-span-2">
            <Field label="Tone and terminology" hint="Optional guidance for AI answers. It cannot allow the assistant to go beyond your published information.">
              <textarea className="field-input !min-h-[5rem]" disabled={!paid} value={form.answering.instructions} onChange={(e) => set("answering", { instructions: e.target.value })} />
            </Field>
          </div>
        </div>
      </Panel>

      <Panel
        title="Retrieval and limits"
        intro={`Embedding model ${data.embedding.model}. Similarity thresholds decide when a passage is relevant enough to use; leave empty for the model's recommended values (${data.embedding.recommendedMinSimilarity} / ${data.embedding.recommendedConfidentSimilarity}). Use the Playground scores to tune them.`}
      >
        <div className="grid gap-5 md:grid-cols-3">
          <Field label="Passages per answer">
            <input type="number" min={1} max={12} className="field-input" value={form.retrieval.topK} onChange={(e) => set("retrieval", { topK: Number(e.target.value) })} />
          </Field>
          <Field label="Minimum similarity">
            <input
              type="number"
              step="0.01"
              min={0}
              max={1}
              className="field-input"
              placeholder={String(data.embedding.recommendedMinSimilarity)}
              value={form.retrieval.minSimilarity ?? ""}
              onChange={(e) => set("retrieval", { minSimilarity: numOrNull(e.target.value) })}
            />
          </Field>
          <Field label="Confident similarity">
            <input
              type="number"
              step="0.01"
              min={0}
              max={1}
              className="field-input"
              placeholder={String(data.embedding.recommendedConfidentSimilarity)}
              value={form.retrieval.confidentSimilarity ?? ""}
              onChange={(e) => set("retrieval", { confidentSimilarity: numOrNull(e.target.value) })}
            />
          </Field>
          <Field label="Monthly question limit" hint={`Plan maximum ${data.entitlements.monthlyMessageLimit.toLocaleString()}`}>
            <input
              type="number"
              min={0}
              className="field-input"
              placeholder={String(data.entitlements.monthlyMessageLimit)}
              value={form.limits.monthlyMessageLimit ?? ""}
              onChange={(e) => set("limits", { monthlyMessageLimit: numOrNull(e.target.value) })}
            />
          </Field>
          <Field label="Monthly AI token limit" hint={paid ? `Plan maximum ${data.entitlements.monthlyTokenLimit.toLocaleString()}` : "Paid plan"}>
            <input
              type="number"
              min={0}
              className="field-input"
              disabled={!paid}
              placeholder={String(data.entitlements.monthlyTokenLimit)}
              value={form.limits.monthlyTokenLimit ?? ""}
              onChange={(e) => set("limits", { monthlyTokenLimit: numOrNull(e.target.value) })}
            />
          </Field>
          <Field label="Other websites allowed to embed the assistant" hint="One origin per line, e.g. https://example.com. Your own site is always allowed.">
            <textarea className="field-input !min-h-[5rem] type-mono text-sm" value={origins} onChange={(e) => setOrigins(e.target.value)} />
          </Field>
        </div>
      </Panel>

      <div className="sticky bottom-0 flex items-center gap-4 border-t border-line bg-warm py-4">
        <button className="btn btn-primary" disabled={busy}>
          {busy ? "Saving…" : "Save settings"}
        </button>
        {message && <Notice tone={message.tone}>{message.text}</Notice>}
      </div>
    </form>
  );
}
