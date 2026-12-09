"use client";

import type { AnswerMode, Plan, PlaygroundResponse } from "@abrevon/chatbot-contracts";
import { useState, type FormEvent } from "react";
import { MessageContent } from "../assistant/MessageContent";
import { adminApi } from "./api";
import { Badge, Notice, Panel, smallBtn } from "./ui";

type Turn = { question: string; response: PlaygroundResponse };

export function Playground({ plan }: { plan: Plan }) {
  const [question, setQuestion] = useState("");
  const [mode, setMode] = useState<"" | AnswerMode>("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [conversationId, setConversationId] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!question.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const response = await adminApi<PlaygroundResponse>("/playground/messages", {
        method: "POST",
        json: { message: question, conversationId, ...(mode ? { mode } : {}) },
      });
      setConversationId(response.conversation.id);
      setTurns((t) => [...t, { question, response }]);
      setQuestion("");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel
      title="Playground"
      intro="Ask questions the way a visitor would and see exactly what the assistant retrieved, how it scored each passage and which answer mode it used. Playground questions are not added to the unanswered list."
      actions={
        turns.length > 0 && (
          <button type="button" className={`${smallBtn} btn-secondary`} onClick={() => (setTurns([]), setConversationId(undefined))}>
            New conversation
          </button>
        )
      }
    >
      <form onSubmit={submit} className="grid gap-3 md:grid-cols-[1fr_auto_auto] md:items-end">
        <label className="block">
          <span className="field-label">Question</span>
          <input className="field-input" value={question} onChange={(e) => setQuestion(e.target.value)} maxLength={1000} placeholder="How much is the haul reservation deposit?" />
        </label>
        <label className="block">
          <span className="field-label">Answer mode</span>
          <select className="field-input" value={mode} onChange={(e) => setMode(e.target.value as "" | AnswerMode)}>
            <option value="">As configured</option>
            <option value="extractive">Knowledge (free)</option>
            <option value="llm">AI answer (paid){plan === "free" ? " — not on plan" : ""}</option>
          </select>
        </label>
        <button className="btn btn-primary" disabled={busy}>
          {busy ? "Asking…" : "Ask"}
        </button>
      </form>
      {error && (
        <div className="mt-4">
          <Notice tone="error">{error}</Notice>
        </div>
      )}

      <ol className="mt-8 space-y-10">
        {[...turns].reverse().map(({ question: q, response: r }) => (
          <li key={r.message.id} className="border hairline bg-white">
            <div className="border-b border-line bg-mist px-5 py-3 font-heading font-semibold text-navy">{q}</div>
            <div className="grid gap-0 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
              <div className="p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge value={r.debug.effectiveMode === "llm" ? "published" : "draft"} label={r.debug.effectiveMode === "llm" ? "AI answer" : "Knowledge answer"} />
                  <Badge value={r.message.confidence ?? "none"} label={`confidence: ${r.message.confidence ?? "none"}`} />
                  {r.message.answered === false && <Badge value="failed" label="not answered" />}
                </div>
                {(r.debug.modeReason || r.debug.fallbackReason) && (
                  <p className="mt-3 text-sm text-brass-ink">{r.debug.fallbackReason ?? r.debug.modeReason}</p>
                )}
                <div className="mt-4 text-[0.9375rem]">
                  <MessageContent text={r.message.content} sources={r.message.sources} />
                </div>
                {r.message.sources.length > 0 && (
                  <ol className="mt-4 space-y-1 text-sm">
                    {r.message.sources.map((s, i) => (
                      <li key={s.entryId}>
                        <span className="type-mono text-xs text-muted">[{i + 1}]</span> {s.url ? <a className="text-link" href={s.url}>{s.title}</a> : s.title}
                      </li>
                    ))}
                  </ol>
                )}
                {r.suggestions.length > 0 && <p className="mt-4 text-sm text-muted">Suggested next: {r.suggestions.join(" · ")}</p>}
                <p className="type-mono mt-5 text-xs text-muted">
                  retrieval {r.debug.timings.retrievalMs} ms · answer {r.debug.timings.answerMs} ms · total {r.debug.timings.totalMs} ms
                  {r.debug.usage && ` · ${r.debug.usage.provider}/${r.debug.usage.model} ${r.debug.usage.inputTokens}+${r.debug.usage.outputTokens} tokens`}
                </p>
              </div>
              <div className="border-t border-line p-5 lg:border-t-0 lg:border-l">
                <p className="type-eyebrow text-muted">Retrieved passages</p>
                <p className="type-mono mt-1 text-xs text-muted">
                  query “{r.debug.retrievalQuery}” · min {r.debug.thresholds.minSimilarity} · confident {r.debug.thresholds.confidentSimilarity}
                </p>
                <ol className="mt-3 space-y-3">
                  {r.debug.passages.slice(0, 8).map((p) => {
                    const used = p.score >= r.debug.thresholds.minSimilarity;
                    return (
                      <li key={p.chunkId} className={`border-l-2 pl-3 text-sm ${used ? "border-teal" : "border-line opacity-60"}`}>
                        <p className="type-mono text-xs text-muted">
                          score {p.score.toFixed(3)} · similarity {p.similarity.toFixed(3)} · keywords {p.keywordScore.toFixed(2)}
                        </p>
                        <p className="font-heading font-semibold text-navy">
                          {p.title}
                          {p.heading && p.heading !== p.title && <span className="font-normal text-muted"> › {p.heading}</span>}
                        </p>
                        <p className="mt-1 line-clamp-3 text-graphite">{p.content}</p>
                      </li>
                    );
                  })}
                  {r.debug.passages.length === 0 && <li className="text-sm text-muted">No passages matched.</li>}
                </ol>
              </div>
            </div>
          </li>
        ))}
      </ol>
    </Panel>
  );
}
