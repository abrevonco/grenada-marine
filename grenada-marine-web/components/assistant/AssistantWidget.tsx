"use client";

import { ScrollArea } from "@/components/ui/ScrollArea";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { askAssistant, getAssistantProfile, type AssistantReply } from "@/app/actions/assistant";
import { MIN_THINKING_MS, prefersReducedMotion, RevealText, Thinking, wait } from "./motion";

/*
 * The site's chat bubble. Answers come only from Grenada Marine's published
 * information (packages/chatbot-core, extractive mode) and always show
 * their sources. The conversation survives page changes and reloads within
 * the browser session.
 */

type Turn =
  | { role: "user"; text: string }
  | { role: "assistant"; reply: AssistantReply; animate: boolean }
  | { role: "error"; text: string };

type Stored = { conversationId?: string; conversationToken?: string; turns: Turn[] };

const STORAGE_KEY = "gm-assistant";

function load(): Stored {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (raw) {
      const stored = JSON.parse(raw) as Stored;
      // Restored replies appear at once; only new replies animate.
      return { ...stored, turns: stored.turns.map((t) => (t.role === "assistant" ? { ...t, animate: false } : t)) };
    }
  } catch {
    // Storage unavailable (private mode, blocked): start fresh.
  }
  return { turns: [] };
}

function save(state: Stored) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Not persisting is fine.
  }
}

export function AssistantWidget({ phone, phoneHref, email }: { phone: string; phoneHref: string; email: string }) {
  const [open, setOpen] = useState(false);
  // sessionStorage is browser-only; the closed launcher renders the same either way.
  const [state, setState] = useState<Stored | null>(() => (typeof window === "undefined" ? null : load()));
  const [starters, setStarters] = useState<string[]>([]);
  const [name, setName] = useState("Jason");
  const [draft, setDraft] = useState("");
  const [thinking, setThinking] = useState(false);
  const [, startTransition] = useTransition();
  const panelId = useId();
  const titleId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (state) save(state);
  }, [state]);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    if (starters.length === 0) {
      getAssistantProfile().then((r) => {
        if (!r.ok) return;
        setStarters(r.data.suggestions);
        setName(r.data.name);
      });
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- open/close only
  }, [open]);

  const scrollToEnd = () => requestAnimationFrame(() => endRef.current?.scrollIntoView({ block: "end" }));

  function close() {
    setOpen(false);
    launcherRef.current?.focus();
  }

  function ask(question: string) {
    const text = question.trim();
    if (!text || thinking || !state) return;
    setDraft("");
    setState((s) => s && { ...s, turns: [...s.turns, { role: "user", text }] });
    setThinking(true);
    scrollToEnd();
    startTransition(async () => {
      const motion = !prefersReducedMotion();
      const [result] = await Promise.all([
        askAssistant(text, state.conversationId ? { id: state.conversationId, token: state.conversationToken } : undefined),
        wait(motion ? MIN_THINKING_MS : 0),
      ]);
      setThinking(false);
      setState((s) => {
        if (!s) return s;
        if (!result.ok) return { ...s, turns: [...s.turns, { role: "error", text: result.error }] };
        return {
          ...s,
          conversationId: result.data.conversationId,
          conversationToken: result.data.conversationToken ?? s.conversationToken,
          turns: [...s.turns, { role: "assistant", reply: result.data, animate: motion }],
        };
      });
      scrollToEnd();
    });
  }

  function restart() {
    setState((s) => s && { turns: [] });
    inputRef.current?.focus();
  }

  const turns = state?.turns ?? [];
  const lastReply = [...turns].reverse().find((t) => t.role === "assistant");
  const chips = lastReply?.role === "assistant" ? lastReply.reply.suggestions : starters;

  return (
    <>
      <button
        ref={launcherRef}
        type="button"
        onClick={() => (open ? close() : setOpen(true))}
        aria-expanded={open}
        aria-controls={panelId}
        className={`fixed right-4 bottom-4 z-50 flex items-center gap-2 rounded-full bg-navy px-4 py-3 text-sm font-medium text-white shadow-lg shadow-navy/20 transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal sm:right-6 sm:bottom-6 ${open ? "max-sm:hidden" : ""}`}
        style={{ marginBottom: "env(safe-area-inset-bottom)" }}
      >
        {open ? <CloseIcon /> : <ChatIcon />}
        <span>{open ? "Close" : "Ask a question"}</span>
      </button>

      {open && (
        <div aria-hidden="true" onClick={close} className="fixed inset-0 z-40 bg-navy/30 sm:hidden" />
      )}

      {open && (
        <section
          id={panelId}
          role="dialog"
          aria-labelledby={titleId}
          className="chat-enter fixed inset-x-0 bottom-0 z-50 flex h-[50dvh] flex-col overflow-hidden rounded-t-xl border-t border-line bg-warm shadow-2xl shadow-navy/30 sm:inset-auto sm:border-t-0 sm:right-6 sm:bottom-24 sm:h-[min(620px,calc(100dvh-8rem))] sm:w-[390px] sm:rounded-xl sm:border sm:border-line sm:shadow-2xl sm:shadow-navy/20"
        >
          <header className="flex items-center gap-3 bg-navy px-4 py-2.5 text-white">
            <div className="min-w-0 flex-1 leading-tight">
              {/* Headings get a global navy colour, so the title sets its own. */}
              <h2 id={titleId} className="truncate font-heading text-[0.9375rem] font-semibold text-white">
                {name}
              </h2>
              <p className="truncate text-[0.6875rem] text-white/65">Grenada Marine assistant</p>
            </div>
            {turns.length > 0 && (
              <button
                type="button"
                onClick={restart}
                className="flex-none rounded px-2 py-1 text-xs font-medium text-white/80 hover:bg-white/10 hover:text-white"
              >
                New chat
              </button>
            )}
            <button
              type="button"
              onClick={close}
              aria-label="Close assistant"
              className="flex-none rounded p-1.5 text-white/80 hover:bg-white/10 hover:text-white"
            >
              <CloseIcon />
            </button>
          </header>

          <ScrollArea className="min-h-0 flex-1" viewportClassName="[&>div]:!block">
          <div className="space-y-4 px-4 py-5" aria-live="polite">
            <div className="max-w-[90%] rounded-lg border border-line bg-white px-4 py-3 text-[0.9375rem] text-graphite">
              Hi, I’m {name}. Ask me about haul-outs, storage, yard services, rates, facilities or visiting the yard.
            </div>
            {turns.map((turn, i) => (
              <TurnView key={i} turn={turn} onReveal={scrollToEnd} phone={phone} phoneHref={phoneHref} email={email} />
            ))}
            {thinking && <Thinking className="bg-white" />}
            <div ref={endRef} />
          </div>
          </ScrollArea>

          {chips.length > 0 && !thinking && (
            <div className="flex gap-2 overflow-x-auto px-4 pb-2">
              {chips.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => ask(s)}
                  className="shrink-0 rounded-full border border-line-strong bg-white px-3 py-1.5 text-xs text-navy hover:border-teal"
                >
                  {s}
                </button>
              ))}
            </div>
          )}

          <form
            className="flex gap-2 border-t border-line bg-white px-3 py-3"
            style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
            onSubmit={(e) => {
              e.preventDefault();
              ask(draft);
            }}
          >
            <label htmlFor={`${panelId}-input`} className="sr-only">
              Your question
            </label>
            <input
              id={`${panelId}-input`}
              ref={inputRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              maxLength={1000}
              autoComplete="off"
              placeholder="Type your question…"
              className="min-w-0 flex-1 rounded-md border border-line-strong bg-warm px-3 py-2 text-[0.9375rem] focus:border-teal focus:outline-none"
            />
            <button
              type="submit"
              disabled={thinking || !draft.trim()}
              aria-label="Send"
              className="rounded-md bg-navy px-3 text-white disabled:opacity-40"
            >
              <SendIcon />
            </button>
          </form>
        </section>
      )}
    </>
  );
}

function TurnView({
  turn,
  onReveal,
  phone,
  phoneHref,
  email,
}: {
  turn: Turn;
  onReveal: () => void;
  phone: string;
  phoneHref: string;
  email: string;
}) {
  const [revealed, setRevealed] = useState(turn.role !== "assistant" || !turn.animate);

  if (turn.role === "user") {
    return (
      <div className="chat-enter ml-auto w-fit max-w-[85%] rounded-lg bg-navy px-4 py-2 text-[0.9375rem] text-white">
        {turn.text}
      </div>
    );
  }
  if (turn.role === "error") {
    return <p className="chat-enter rounded-md bg-sand px-4 py-2 text-sm text-graphite">{turn.text}</p>;
  }

  const { reply } = turn;
  return (
    <div className="chat-enter max-w-[92%]">
      <div className="whitespace-pre-line rounded-lg border border-line bg-white px-4 py-3 text-[0.9375rem] leading-relaxed text-graphite">
        <RevealText text={reply.text} animate={turn.animate} onProgress={onReveal} onDone={() => setRevealed(true)} />
      </div>
      <div className={`chat-fade mt-2 space-y-2 ${revealed ? "opacity-100" : "opacity-0"}`} aria-hidden={!revealed}>
        {reply.sources.some((s) => s.url) && (
          <p className="text-xs text-muted">
            Source:{" "}
            {reply.sources
              .filter((s) => s.url)
              .map((s, i) => (
                <span key={s.title}>
                  {i > 0 && " · "}
                  <a href={s.url!} className="text-teal-ink underline underline-offset-2 hover:text-navy">
                    {s.title}
                  </a>
                </span>
              ))}
          </p>
        )}
        {reply.outcome === "not_found" && (
          <div className="flex flex-wrap gap-2">
            <a
              href={phoneHref}
              className="rounded-full border border-line-strong bg-white px-3 py-1.5 text-xs font-medium text-navy hover:border-teal"
            >
              Call {phone}
            </a>
            <a
              href={`mailto:${email}`}
              className="rounded-full border border-line-strong bg-white px-3 py-1.5 text-xs font-medium text-navy hover:border-teal"
            >
              Email the office
            </a>
          </div>
        )}
      </div>
    </div>
  );
}

function ChatIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-5">
      <path
        d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 4v-4h0A1.5 1.5 0 0 1 4 14.5v-9Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-5">
      <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function SendIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-5">
      <path d="M4 12h14M13 6l6 6-6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
