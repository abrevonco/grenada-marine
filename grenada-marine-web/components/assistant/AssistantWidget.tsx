"use client";

import type {
  ChatMessage,
  ConversationHistoryResponse,
  ErrorResponse,
  SendMessageResponse,
  WidgetConfigResponse,
} from "@abrevon/chatbot-contracts";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from "react";
import { MessageContent } from "./MessageContent";

const API = "/api/chatbot/v1";
const STORAGE_KEY = "gm-assistant-conversation";
const CONVERSATION_TTL_MS = 24 * 60 * 60 * 1000;

type Stored = { id: string; token: string; savedAt: number };
type Pending = { id: string; role: "user"; content: string; pending: true };

let pendingSeq = 0;

function rememberConversation(current: Stored | null, id: string, token?: string): Stored | null {
  const next = token ? { id, token, savedAt: Date.now() } : current ? { ...current, savedAt: Date.now() } : null;
  if (next) localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  return next;
}

function loadConversation(): Stored | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const v = raw ? (JSON.parse(raw) as Stored) : null;
    return v && Date.now() - v.savedAt < CONVERSATION_TTL_MS ? v : null;
  } catch {
    return null;
  }
}

/**
 * Website chat widget. Talks only to the public v1 API with the tenant's
 * publishable key; the server decides the tenant, the answer mode and what
 * knowledge may be used.
 */
export function AssistantWidget({ publishableKey }: { publishableKey: string }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [config, setConfig] = useState<WidgetConfigResponse | null>(null);
  const [messages, setMessages] = useState<(ChatMessage | Pending)[]>([]);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const conversation = useRef<Stored | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();

  const call = useCallback(
    async <T,>(path: string, init: RequestInit = {}): Promise<T> => {
      const res = await fetch(`${API}${path}`, {
        ...init,
        headers: {
          "x-chatbot-key": publishableKey,
          ...(conversation.current ? { "x-conversation-token": conversation.current.token } : {}),
          ...(init.body ? { "content-type": "application/json" } : {}),
          ...init.headers,
        },
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error((body as ErrorResponse | null)?.error?.message ?? "The assistant is unavailable right now.");
      return body as T;
    },
    [publishableKey],
  );

  // Load configuration and any recent conversation when first opened.
  useEffect(() => {
    if (!open || config) return;
    let cancelled = false;
    (async () => {
      try {
        const cfg = await call<WidgetConfigResponse>("/widget/config");
        if (cancelled) return;
        setConfig(cfg);
        setSuggestions(cfg.suggestedQuestions.slice(0, 4));
        const stored = loadConversation();
        if (stored) {
          conversation.current = stored;
          try {
            const h = await call<ConversationHistoryResponse>(`/conversations/${stored.id}/messages`);
            if (!cancelled && h.messages.length) {
              setMessages(h.messages);
              setSuggestions([]);
            }
          } catch {
            conversation.current = null;
            localStorage.removeItem(STORAGE_KEY);
          }
        }
      } catch (e) {
        if (!cancelled) setError((e as Error).message);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, config, call]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, busy]);

  const close = () => {
    setOpen(false);
    launcherRef.current?.focus();
  };

  async function ask(question: string) {
    const text = question.trim();
    if (!text || busy) return;
    setError(null);
    setInput("");
    setSuggestions([]);
    setBusy(true);
    const pending: Pending = { id: `pending-${++pendingSeq}`, role: "user", content: text, pending: true };
    setMessages((m) => [...m, pending]);
    try {
      const res = await call<SendMessageResponse>("/messages", {
        method: "POST",
        body: JSON.stringify({ message: text, ...(conversation.current ? { conversationId: conversation.current.id } : {}) }),
      });
      conversation.current = rememberConversation(conversation.current, res.conversation.id, res.conversation.token);
      const userMessage: ChatMessage = {
        id: `u-${res.message.id}`,
        role: "user",
        content: text,
        answered: null,
        confidence: null,
        mode: null,
        sources: [],
        createdAt: res.message.createdAt,
      };
      setMessages((m) => [...m.filter((x) => x !== pending), userMessage, res.message]);
      setSuggestions(res.suggestions);
    } catch (e) {
      setMessages((m) => m.filter((x) => x !== pending));
      setInput(text);
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function startOver() {
    conversation.current = null;
    localStorage.removeItem(STORAGE_KEY);
    setMessages([]);
    setError(null);
    setSuggestions(config?.suggestedQuestions.slice(0, 4) ?? []);
    inputRef.current?.focus();
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void ask(input);
  };

  if (pathname?.startsWith("/staff")) return null;

  return (
    <div className="no-print">
      {!open && (
        <button
          ref={launcherRef}
          type="button"
          onClick={() => setOpen(true)}
          className="fixed right-4 bottom-4 z-40 inline-flex items-center gap-3 rounded-[2px] bg-navy px-5 py-3.5 font-heading text-[0.95rem] font-semibold text-white shadow-[0_8px_30px_rgb(16_45_70/0.25)] transition-colors hover:bg-teal-ink sm:right-6 sm:bottom-6"
          aria-haspopup="dialog"
        >
          <svg aria-hidden="true" viewBox="0 0 20 20" className="h-5 w-5" fill="none">
            <path d="M3 4.5h14v9H8l-4 3v-3H3z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
          </svg>
          Ask a question
        </button>
      )}

      {open && (
        <section
          role="dialog"
          aria-labelledby={titleId}
          onKeyDown={(e) => e.key === "Escape" && close()}
          className="fixed inset-0 z-50 flex flex-col bg-warm sm:inset-auto sm:right-6 sm:bottom-6 sm:h-[min(640px,calc(100dvh-3rem))] sm:w-[400px] sm:border sm:border-line-strong sm:shadow-[0_18px_60px_rgb(16_45_70/0.28)]"
        >
          <header className="flex items-start justify-between gap-4 bg-navy px-5 py-4 text-white on-dark">
            <div>
              <p className="type-eyebrow text-brass">Grenada Marine</p>
              <h2 id={titleId} className="mt-1 font-heading text-lg font-medium text-white">
                {config?.assistantName ?? "Assistant"}
              </h2>
            </div>
            <div className="flex items-center gap-1">
              {messages.length > 0 && (
                <button type="button" onClick={startOver} className="px-2 py-1 text-sm text-white/80 hover:text-white">
                  Start over
                </button>
              )}
              <button type="button" onClick={close} className="p-2 text-white/80 hover:text-white" aria-label="Close assistant">
                <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4" fill="none">
                  <path d="m3 3 10 10M13 3 3 13" stroke="currentColor" strokeWidth="1.5" />
                </svg>
              </button>
            </div>
          </header>

          <div ref={listRef} className="flex-1 space-y-4 overflow-y-auto px-5 py-5 text-[0.9375rem] leading-relaxed" aria-live="polite">
            {config && messages.length === 0 && <p className="text-graphite">{config.greeting}</p>}

            {messages.map((m) =>
              m.role === "user" ? (
                <div key={m.id} className="ml-10 bg-mist px-4 py-3 text-navy">
                  <span className="sr-only">You asked: </span>
                  {m.content}
                </div>
              ) : (
                <AssistantMessage key={m.id} message={m as ChatMessage} />
              ),
            )}

            {busy && (
              <p className="type-mono text-xs text-muted" role="status">
                Looking that up…
              </p>
            )}
            {error && (
              <p className="border-l-2 border-[#a32d1f] bg-white px-3 py-2 text-sm text-[#a32d1f]" role="alert">
                {error}
              </p>
            )}
          </div>

          {suggestions.length > 0 && !busy && (
            <div className="flex flex-wrap gap-2 border-t border-line px-5 pt-3">
              <p className="sr-only">Suggested questions</p>
              {suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => void ask(s)}
                  className="rounded-[2px] border border-line-strong bg-white px-3 py-1.5 text-left text-sm text-navy transition-colors hover:border-navy"
                >
                  {s}
                </button>
              ))}
            </div>
          )}

          <form onSubmit={onSubmit} className="flex items-end gap-2 px-5 pt-3 pb-4">
            <label className="sr-only" htmlFor={`${titleId}-input`}>
              Your question
            </label>
            <textarea
              id={`${titleId}-input`}
              ref={inputRef}
              value={input}
              rows={1}
              maxLength={1000}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void ask(input);
                }
              }}
              placeholder={config?.inputPlaceholder ?? "Ask a question…"}
              className="field-input !min-h-[2.75rem] max-h-32 flex-1 resize-none !py-2.5 text-[0.9375rem]"
            />
            <button type="submit" className="btn btn-primary !min-h-[2.75rem] !px-4" disabled={busy || !input.trim()}>
              Send
            </button>
          </form>
          {config?.disclaimer && <p className="px-5 pb-4 text-xs text-muted">{config.disclaimer}</p>}
        </section>
      )}
    </div>
  );
}

function AssistantMessage({ message }: { message: ChatMessage }) {
  return (
    <div className="border-l-2 border-teal pl-4 text-graphite">
      <span className="sr-only">Assistant: </span>
      <MessageContent text={message.content} sources={message.sources} />
      {message.sources.length > 0 && (
        <div className="mt-3">
          <p className="type-eyebrow !text-[0.65rem] text-muted">Sources</p>
          <ol className="mt-1.5 space-y-1 text-sm">
            {message.sources.map((s, i) => (
              <li key={s.entryId} className="flex gap-2">
                <span className="type-mono text-xs text-muted">{i + 1}</span>
                {s.url ? (
                  <a href={s.url} className="text-link">
                    {s.title}
                  </a>
                ) : (
                  <span>{s.title}</span>
                )}
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}
