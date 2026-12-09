"use client";

import type { AssistantMessage, Citation, UnansweredQuestion } from "@abrevon/chatbot-contracts";
import { Fragment, useRef, useState, useTransition } from "react";
import { MIN_THINKING_MS, prefersReducedMotion, RevealText, Thinking, wait } from "@/components/assistant/motion";
import { askPlayground, dismissPlaygroundUnanswered, listPlaygroundUnanswered } from "./actions";

type Turn =
  | { role: "user"; text: string }
  | { role: "assistant"; message: AssistantMessage; animate: boolean }
  | { role: "error"; text: string };

export function Playground({
  tenantName,
  suggestions,
  initialUnanswered,
}: {
  tenantName: string;
  suggestions: string[];
  initialUnanswered: UnansweredQuestion[];
}) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [conversationId, setConversationId] = useState<string>();
  const [unanswered, setUnanswered] = useState(initialUnanswered);
  const [draft, setDraft] = useState("");
  const [pending, startTransition] = useTransition();
  const [thinking, setThinking] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  const scrollToEnd = () =>
    requestAnimationFrame(() => endRef.current?.scrollIntoView({ block: "end", behavior: "smooth" }));

  function ask(question: string) {
    const text = question.trim();
    if (!text || pending || thinking) return;
    setDraft("");
    setTurns((t) => [...t, { role: "user", text }]);
    setThinking(true);
    scrollToEnd();
    startTransition(async () => {
      const motion = !prefersReducedMotion();
      // A short, honest pause: an instant wall of text reads as careless.
      const [result] = await Promise.all([askPlayground(text, conversationId), wait(motion ? MIN_THINKING_MS : 0)]);
      setThinking(false);
      if (result.ok) {
        setConversationId(result.data.conversationId);
        setTurns((t) => [...t, { role: "assistant", message: result.data.message, animate: motion }]);
        if (result.data.message.outcome === "not_found") await refreshUnanswered();
      } else {
        setTurns((t) => [...t, { role: "error", text: result.error }]);
      }
      scrollToEnd();
    });
  }

  async function refreshUnanswered() {
    const result = await listPlaygroundUnanswered();
    if (result.ok) setUnanswered(result.data);
  }

  function dismiss(id: string) {
    startTransition(async () => {
      const result = await dismissPlaygroundUnanswered(id);
      if (result.ok) setUnanswered((list) => list.filter((q) => q.id !== id));
    });
  }

  function reset() {
    setTurns([]);
    setConversationId(undefined);
  }

  const lastSuggestions =
    [...turns].reverse().find((t): t is Extract<Turn, { role: "assistant" }> => t.role === "assistant")?.message
      .suggestions ?? suggestions;

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_320px]">
      <section aria-labelledby="playground-title" className="min-w-0">
        <p className="font-mono text-xs uppercase tracking-[0.14em] text-teal-ink">Development tool · Free tier</p>
        <h1 id="playground-title" className="mt-2 font-heading text-3xl font-semibold text-navy">
          {tenantName} assistant playground
        </h1>
        <p className="mt-2 max-w-2xl text-muted">
          Answers come only from published knowledge, quoted verbatim with sources. Scores and the searched query
          are shown for tuning.
        </p>

        <div className="mt-8 min-h-64 space-y-5 rounded-lg border border-line bg-white p-5" aria-live="polite">
          {turns.length === 0 && <p className="text-muted">Ask something a visitor might ask.</p>}
          {turns.map((turn, i) => (
            <TurnView key={i} turn={turn} onReveal={scrollToEnd} />
          ))}
          {thinking && <Thinking />}
          <div ref={endRef} />
        </div>

        {lastSuggestions.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {lastSuggestions.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => ask(s)}
                disabled={pending || thinking}
                className="rounded-full border border-line-strong bg-white px-3 py-1 text-sm text-navy hover:border-teal disabled:opacity-50"
              >
                {s}
              </button>
            ))}
          </div>
        )}

        <form
          className="mt-4 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            ask(draft);
          }}
        >
          <label htmlFor="playground-input" className="sr-only">
            Question
          </label>
          <input
            id="playground-input"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={1000}
            placeholder="e.g. How much notice do you need for a haul-out?"
            className="min-w-0 flex-1 rounded-md border border-line-strong bg-white px-3 py-2 focus:border-teal focus:outline-none"
          />
          <button
            type="submit"
            disabled={pending || thinking || !draft.trim()}
            className="rounded-md bg-navy px-4 py-2 font-medium text-white disabled:opacity-50"
          >
            Ask
          </button>
          <button
            type="button"
            onClick={reset}
            className="rounded-md border border-line-strong px-3 py-2 text-sm text-muted"
          >
            New chat
          </button>
        </form>
      </section>

      <aside aria-labelledby="unanswered-title" className="min-w-0">
        <h2 id="unanswered-title" className="font-heading text-lg font-semibold text-navy">
          Unanswered questions
        </h2>
        <p className="mt-1 text-sm text-muted">Grouped by similarity. Add knowledge to cover them.</p>
        <ul className="mt-4 space-y-2">
          {unanswered.length === 0 && <li className="text-sm text-muted">None yet.</li>}
          {unanswered.map((q) => (
            <li key={q.id} className="rounded-md border border-line bg-white p-3 text-sm">
              <p className="text-graphite">{q.sampleText}</p>
              <div className="mt-2 flex items-center justify-between text-xs text-muted">
                <span>
                  Asked {q.occurrences}× · {new Date(q.lastSeen).toLocaleDateString()}
                </span>
                <button type="button" onClick={() => dismiss(q.id)} className="underline hover:text-navy">
                  Dismiss
                </button>
              </div>
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}

function TurnView({ turn, onReveal }: { turn: Turn; onReveal: () => void }) {
  const [revealed, setRevealed] = useState(turn.role !== "assistant" || !turn.animate);

  if (turn.role === "user") {
    return (
      <div className="chat-enter ml-auto w-fit max-w-[85%] rounded-lg bg-mist px-4 py-2 text-navy">{turn.text}</div>
    );
  }
  if (turn.role === "error") {
    return <p className="chat-enter rounded-md bg-[#fbeaea] px-4 py-2 text-sm text-[#8a1f1f]">{turn.text}</p>;
  }
  const { message } = turn;
  return (
    <div className="chat-enter max-w-[92%]">
      <div className="whitespace-pre-line rounded-lg border border-line px-4 py-3">
        <RevealText
          text={message.text}
          animate={turn.animate}
          onProgress={onReveal}
          onDone={() => setRevealed(true)}
        />
      </div>
      <div
        className={`chat-fade mt-2 space-y-1 font-mono text-xs text-muted ${revealed ? "opacity-100" : "opacity-0"}`}
        aria-hidden={!revealed}
      >
        <p>
          <span className={message.outcome === "answered" ? "text-teal-ink" : "text-brass-ink"}>
            {OUTCOME_LABEL[message.outcome]}
          </span>{" "}
          · {message.answerMode} · searched: “{message.searchQuery}”
        </p>
        {message.citations.length > 0 && <Sources label="Sources" items={message.citations} />}
        {message.related.length > 0 && <Sources label="Related" items={message.related} />}
      </div>
    </div>
  );
}

const OUTCOME_LABEL: Record<AssistantMessage["outcome"], string> = {
  answered: "answered",
  not_found: "not found → fallback, logged as unanswered",
  out_of_scope: "out of scope → not logged",
};

function Sources({ label, items }: { label: string; items: Citation[] }) {
  return (
    <p>
      {label}:{" "}
      {items.map((c, i) => (
        <Fragment key={c.chunkId}>
          {i > 0 && " · "}
          {c.url ? (
            <a href={c.url} className="underline hover:text-navy">
              {c.title}
            </a>
          ) : (
            c.title
          )}{" "}
          ({c.score.toFixed(3)})
        </Fragment>
      ))}
    </p>
  );
}
