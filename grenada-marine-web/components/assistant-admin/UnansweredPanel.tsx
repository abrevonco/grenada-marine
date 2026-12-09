"use client";

import type { ListUnansweredResponse, UnansweredQuestion, UnansweredStatus } from "@abrevon/chatbot-contracts";
import { useEffect, useState, type FormEvent } from "react";
import { adminApi, formatDate } from "./api";
import { Badge, Field, Notice, Panel, smallBtn } from "./ui";

const REASON: Record<UnansweredQuestion["reason"], string> = {
  no_match: "Nothing in the knowledge base",
  low_confidence: "Only weak matches",
  llm_declined: "AI found no supporting information",
};

export function UnansweredPanel() {
  const [status, setStatus] = useState<UnansweredStatus>("open");
  const [items, setItems] = useState<UnansweredQuestion[] | null>(null);
  const [answering, setAnswering] = useState<{ q: UnansweredQuestion; question: string; answer: string; category: string; url: string } | null>(null);
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const [version, setVersion] = useState(0);
  const load = () => setVersion((v) => v + 1);

  useEffect(() => {
    adminApi<ListUnansweredResponse>(`/unanswered?status=${status}`)
      .then((r) => setItems(r.items))
      .catch((e) => setMessage({ tone: "error", text: (e as Error).message }));
  }, [status, version]);

  async function resolve(e: FormEvent) {
    e.preventDefault();
    if (!answering) return;
    setBusy(true);
    try {
      await adminApi(`/unanswered/${answering.q.id}/resolve`, {
        method: "POST",
        json: {
          question: answering.question,
          answer: answering.answer,
          category: answering.category || null,
          url: answering.url || null,
          publish: true,
        },
      });
      setMessage({ tone: "success", text: "Answer published as a new question & answer entry. Visitors asking this will now get it." });
      setAnswering(null);
      load();
    } catch (err) {
      setMessage({ tone: "error", text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function setQuestionStatus(q: UnansweredQuestion, next: UnansweredStatus) {
    try {
      await adminApi(`/unanswered/${q.id}`, { method: "PATCH", json: { status: next } });
      load();
    } catch (err) {
      setMessage({ tone: "error", text: (err as Error).message });
    }
  }

  return (
    <Panel
      title="Unanswered questions"
      intro="Questions visitors asked that the assistant could not answer from published knowledge. Similar questions are grouped, so the most frequent gaps rise to the top. Answer one to publish it as a question-and-answer entry, or update an existing entry under Knowledge."
      actions={
        <select className="field-input !min-h-0 !py-2 text-sm" value={status} onChange={(e) => setStatus(e.target.value as UnansweredStatus)} aria-label="Show">
          <option value="open">Open</option>
          <option value="resolved">Resolved</option>
          <option value="dismissed">Dismissed</option>
        </select>
      }
    >
      {message && (
        <div className="mb-5">
          <Notice tone={message.tone}>{message.text}</Notice>
        </div>
      )}
      <ul className="space-y-3">
        {items?.map((q) => (
          <li key={q.id} className="border hairline bg-white p-4">
            <div className="flex flex-col justify-between gap-3 md:flex-row md:items-start">
              <div>
                <p className="font-heading text-lg text-navy">{q.question}</p>
                <p className="type-mono mt-1 text-xs text-muted">
                  asked {q.occurrences}× · last {formatDate(q.lastAskedAt)} · {REASON[q.reason]}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Badge value={q.status} />
                {q.status === "open" && (
                  <>
                    <button
                      type="button"
                      className={`${smallBtn} btn-primary`}
                      onClick={() => setAnswering({ q, question: q.question, answer: "", category: "", url: "" })}
                    >
                      Write answer
                    </button>
                    <button type="button" className={`${smallBtn} btn-secondary`} onClick={() => setQuestionStatus(q, "dismissed")}>
                      Dismiss
                    </button>
                  </>
                )}
                {q.status !== "open" && (
                  <button type="button" className={`${smallBtn} btn-secondary`} onClick={() => setQuestionStatus(q, "open")}>
                    Reopen
                  </button>
                )}
              </div>
            </div>
            {answering?.q.id === q.id && (
              <form onSubmit={resolve} className="mt-4 grid gap-4 border-t border-line pt-4 md:grid-cols-2">
                <div className="md:col-span-2">
                  <Field label="Question as it will appear" hint="Tidy the wording if you like; similar questions will still match.">
                    <input className="field-input" required value={answering.question} onChange={(e) => setAnswering({ ...answering, question: e.target.value })} />
                  </Field>
                </div>
                <div className="md:col-span-2">
                  <Field label="Answer" hint="Only include information you are happy for the assistant to state as fact.">
                    <textarea className="field-input" required value={answering.answer} onChange={(e) => setAnswering({ ...answering, answer: e.target.value })} />
                  </Field>
                </div>
                <Field label="Category" hint="Optional">
                  <input className="field-input" value={answering.category} onChange={(e) => setAnswering({ ...answering, category: e.target.value })} />
                </Field>
                <Field label="Link" hint="Optional, e.g. /facilities">
                  <input className="field-input" value={answering.url} onChange={(e) => setAnswering({ ...answering, url: e.target.value })} />
                </Field>
                <div className="flex gap-3 md:col-span-2">
                  <button className="btn btn-primary" disabled={busy}>
                    {busy ? "Publishing…" : "Publish answer"}
                  </button>
                  <button type="button" className="btn btn-secondary" onClick={() => setAnswering(null)}>
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </li>
        ))}
        {items && items.length === 0 && (
          <li className="border hairline bg-white px-4 py-8 text-center text-muted">
            {status === "open" ? "No open questions. Every recent question had an answer in the knowledge base." : `No ${status} questions.`}
          </li>
        )}
      </ul>
    </Panel>
  );
}
