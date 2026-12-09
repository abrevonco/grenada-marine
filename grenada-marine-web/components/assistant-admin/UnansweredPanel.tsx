"use client";

import type { ListUnansweredResponse, UnansweredQuestion, UnansweredStatus } from "@abrevon/chatbot-contracts";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { adminApi, formatDate } from "./api";
import { Notice, smallBtn } from "./ui";

const WHY: Record<UnansweredQuestion["reason"], string> = {
  no_match: "Nothing about this is in the knowledge yet.",
  low_confidence: "The closest information wasn’t a good enough match. Add an answer written for this question.",
  llm_declined: "The assistant found nothing it could safely say.",
};

const VIEWS: { id: UnansweredStatus; label: string }[] = [
  { id: "open", label: "To answer" },
  { id: "resolved", label: "Answered" },
  { id: "dismissed", label: "Not needed" },
];

/**
 * A to-do list: every question a visitor asked that the assistant could not
 * answer, with the answer box already open. Publishing adds it to the knowledge.
 */
export function UnansweredPanel({ onChange }: { onChange?: () => void }) {
  const [view, setView] = useState<UnansweredStatus>("open");
  const [items, setItems] = useState<UnansweredQuestion[] | null>(null);
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string } | null>(null);

  const load = useCallback(async () => {
    try {
      setItems((await adminApi<ListUnansweredResponse>(`/unanswered?status=${view}`)).items);
    } catch (e) {
      setMessage({ tone: "error", text: (e as Error).message });
    }
  }, [view]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loading data on view change
    void load();
  }, [load]);

  const changed = async (text?: string) => {
    if (text) setMessage({ tone: "success", text });
    await load();
    onChange?.();
  };

  const open = view === "open" ? items?.length ?? 0 : 0;

  return (
    <section>
      <h2 className="type-h3">Questions the assistant couldn’t answer</h2>
      <p className="mt-2 max-w-3xl text-[0.9375rem] text-muted">
        Visitors asked these and the assistant had nothing to say. Write the answer below each one and publish it: the assistant will use it
        straight away. Similar questions are grouped, with the most asked first.
      </p>

      <div role="tablist" aria-label="Show" className="mt-6 flex gap-1 border-b border-line">
        {VIEWS.map((v) => (
          <button
            key={v.id}
            type="button"
            role="tab"
            aria-selected={view === v.id}
            onClick={() => {
              setItems(null);
              setView(v.id);
            }}
            className={`-mb-px border-b-2 px-4 py-2.5 font-heading text-[0.9375rem] font-semibold ${
              view === v.id ? "border-navy text-navy" : "border-transparent text-muted hover:text-navy"
            }`}
          >
            {v.label}
          </button>
        ))}
      </div>

      {message && (
        <div className="mt-5">
          <Notice tone={message.tone}>{message.text}</Notice>
        </div>
      )}

      {view === "open" && open > 0 && (
        <div role="status" className="mt-6 border-l-4 border-brass bg-[#fbf4e6] px-5 py-4 text-[0.9375rem] text-graphite">
          <strong className="font-heading text-navy">
            {open} {open === 1 ? "question needs" : "questions need"} an answer.
          </strong>{" "}
          Until you add them, visitors asking these get “I couldn’t find that”.
        </div>
      )}

      <ul className="mt-6 space-y-5">
        {items?.map((q) => (
          <Item key={q.id} q={q} onChanged={changed} />
        ))}
        {items && items.length === 0 && (
          <li className="border hairline bg-white px-5 py-12 text-center">
            <p className="font-heading text-lg text-navy">
              {view === "open" ? "Nothing to answer right now." : view === "resolved" ? "No answered questions yet." : "Nothing here."}
            </p>
            {view === "open" && (
              <p className="mx-auto mt-2 max-w-md text-[0.9375rem] text-muted">
                Every question visitors asked has been answered from your knowledge. New gaps will appear here as soon as someone asks.
              </p>
            )}
          </li>
        )}
      </ul>
    </section>
  );
}

function Item({ q, onChanged }: { q: UnansweredQuestion; onChanged: (text?: string) => Promise<void> }) {
  const [question, setQuestion] = useState(q.question);
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function publish(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await adminApi(`/unanswered/${q.id}/resolve`, { method: "POST", json: { question, answer, category: null, url: null, publish: true } });
      await onChanged("Published. The assistant can answer this now.");
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  async function setStatus(status: UnansweredStatus) {
    try {
      await adminApi(`/unanswered/${q.id}`, { method: "PATCH", json: { status } });
      await onChanged();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <li className="border hairline bg-white">
      <div className="flex flex-col justify-between gap-3 px-5 pt-5 sm:flex-row sm:items-start">
        <div className="min-w-0">
          <p className="font-heading text-xl text-navy">“{q.question}”</p>
          <p className="mt-2 text-sm text-muted">{WHY[q.reason]}</p>
        </div>
        <p className="type-mono flex-none text-xs text-muted sm:text-right">
          <span className="block font-heading text-lg text-navy">
            {q.occurrences}× asked
          </span>
          last {formatDate(q.lastAskedAt)}
        </p>
      </div>

      {q.status === "open" ? (
        <form onSubmit={publish} className="mt-4 grid gap-4 border-t border-line bg-warm px-5 py-5">
          <label className="block">
            <span className="field-label">Your answer</span>
            <textarea
              className="field-input min-h-[7rem] font-[inherit]"
              required
              value={answer}
              placeholder="Write the answer exactly as the assistant should say it."
              onChange={(e) => setAnswer(e.target.value)}
            />
          </label>
          <details>
            <summary className="cursor-pointer text-sm font-semibold text-teal-ink">Change how the question is worded</summary>
            <input className="field-input mt-3" required value={question} onChange={(e) => setQuestion(e.target.value)} aria-label="Question wording" />
          </details>
          {error && <Notice tone="error">{error}</Notice>}
          <div className="flex flex-wrap items-center gap-3">
            <button className="btn btn-primary" disabled={busy || answer.trim() === ""}>
              {busy ? "Publishing…" : "Publish answer"}
            </button>
            <button type="button" className={`${smallBtn} btn-secondary`} onClick={() => setStatus("dismissed")}>
              Not needed
            </button>
            <span className="text-xs text-muted">Use “Not needed” for spam or questions the assistant shouldn’t answer.</span>
          </div>
        </form>
      ) : (
        <div className="mt-4 flex items-center justify-between gap-3 border-t border-line px-5 py-3">
          <span className="text-sm text-muted">{q.status === "resolved" ? "Answered and published." : "Marked as not needed."}</span>
          <button type="button" className={`${smallBtn} btn-secondary`} onClick={() => setStatus("open")}>
            Move back to “To answer”
          </button>
        </div>
      )}
    </li>
  );
}
