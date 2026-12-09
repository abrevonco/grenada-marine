"use client";

import type { KnowledgeEntry, KnowledgeKind, ListKnowledgeResponse } from "@abrevon/chatbot-contracts";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { adminApi, formatDate } from "./api";
import { Badge, Field, Notice, smallBtn } from "./ui";

type EntryKind = Extract<KnowledgeKind, "faq" | "article">;
type Draft = { id?: string; kind: EntryKind; title: string; content: string; category: string; url: string };
const emptyDraft: Draft = { kind: "faq", title: "", content: "", category: "", url: "" };

const KIND_LABEL: Record<EntryKind, { name: string; title: string; body: string; titleHint: string; bodyHint: string }> = {
  faq: {
    name: "Question & answer",
    title: "Question",
    body: "Answer",
    titleHint: "Write it the way a customer would ask it.",
    bodyHint: "The assistant quotes this answer word for word, so write it exactly as you want it said.",
  },
  article: {
    name: "Information",
    title: "Topic",
    body: "Details",
    titleHint: "A short name, e.g. “Hurricane season storage”.",
    bodyHint: "The assistant finds the part that answers each question and quotes it.",
  },
};

export function KnowledgePanel() {
  const [data, setData] = useState<ListKnowledgeResponse | null>(null);
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  const load = useCallback(async () => {
    const params = new URLSearchParams({ limit: "200" });
    if (search) params.set("q", search);
    try {
      setData(await adminApi<ListKnowledgeResponse>(`/knowledge?${params}`));
    } catch (e) {
      setMessage({ tone: "error", text: (e as Error).message });
    }
  }, [search]);

  useEffect(() => {
    const t = setTimeout(load, search ? 250 : 0);
    return () => clearTimeout(t);
  }, [load, search]);

  async function save(status: "published" | "draft") {
    if (!formRef.current?.reportValidity()) return;
    setBusy(true);
    setMessage(null);
    const body = {
      title: draft.title,
      content: draft.content,
      category: draft.category || null,
      url: draft.url || null,
      status,
    };
    try {
      const saved = draft.id
        ? await adminApi<KnowledgeEntry>(`/knowledge/${draft.id}`, { method: "PATCH", json: body })
        : await adminApi<KnowledgeEntry>("/knowledge", { method: "POST", json: { ...body, kind: draft.kind } });
      setDraft(emptyDraft);
      setMessage(
        saved.index.status === "failed"
          ? { tone: "error", text: `Saved, but the assistant could not learn it yet: ${saved.index.error}` }
          : { tone: "success", text: status === "published" ? "Saved. The assistant can use this now." : "Saved as a draft. The assistant is not using it yet." },
      );
      await load();
    } catch (err) {
      setMessage({ tone: "error", text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function act(entry: KnowledgeEntry, action: "published" | "draft" | "delete" | "reindex") {
    setMessage(null);
    try {
      if (action === "delete") {
        if (!window.confirm(`Delete “${entry.title}”? The assistant will stop using it. This cannot be undone.`)) return;
        await adminApi(`/knowledge/${entry.id}`, { method: "DELETE" });
        if (draft.id === entry.id) setDraft(emptyDraft);
      } else if (action === "reindex") {
        await adminApi(`/knowledge/${entry.id}/reindex`, { method: "POST" });
      } else {
        await adminApi(`/knowledge/${entry.id}`, { method: "PATCH", json: { status: action } });
      }
      await load();
    } catch (err) {
      setMessage({ tone: "error", text: (err as Error).message });
    }
  }

  const edit = (e: KnowledgeEntry) => {
    setDraft({
      id: e.id,
      kind: e.kind === "faq" ? "faq" : "article",
      title: e.title,
      content: e.content,
      category: e.category ?? "",
      url: e.url ?? "",
    });
    setMessage(null);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const copy = KIND_LABEL[draft.kind];
  const editing = Boolean(draft.id);
  const items = data?.items.filter((e) => e.status !== "archived") ?? [];

  return (
    <div className="space-y-12">
      {/* 1. Add or edit */}
      <section>
        <h2 className="type-h3">{editing ? "Edit entry" : "Teach the assistant something new"}</h2>
        <p className="mt-2 max-w-2xl text-[0.9375rem] text-muted">
          {editing
            ? "Change the wording, then save. The assistant uses the new version straight away."
            : "Add a question customers ask, or a piece of information about the yard. The assistant only answers from what is here."}
        </p>

        <form
          ref={formRef}
          onSubmit={(e: FormEvent) => e.preventDefault()}
          className="mt-6 grid gap-5 scroll-mt-6 border hairline bg-white p-5 sm:p-7"
        >
          {!editing && (
            <div role="radiogroup" aria-label="Type of entry" className="inline-flex w-fit border border-line-strong">
              {(Object.keys(KIND_LABEL) as EntryKind[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={draft.kind === k}
                  onClick={() => setDraft({ ...draft, kind: k })}
                  className={`px-4 py-2 font-heading text-sm font-semibold transition-colors ${
                    draft.kind === k ? "bg-navy text-white" : "text-navy hover:bg-[#e9ecef]"
                  }`}
                >
                  {KIND_LABEL[k].name}
                </button>
              ))}
            </div>
          )}

          <Field label={copy.title} hint={copy.titleHint}>
            <input
              className="field-input"
              required
              maxLength={300}
              value={draft.title}
              placeholder={draft.kind === "faq" ? "e.g. Can I stay aboard while my boat is hauled?" : ""}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            />
          </Field>
          <Field label={copy.body} hint={copy.bodyHint}>
            <textarea
              className="field-input min-h-[9rem] font-[inherit]"
              required
              value={draft.content}
              onChange={(e) => setDraft({ ...draft, content: e.target.value })}
            />
          </Field>

          <details className="group">
            <summary className="cursor-pointer text-sm font-semibold text-teal-ink">More options</summary>
            <div className="mt-4 grid gap-5 md:grid-cols-2">
              <Field label="Category" hint="Optional, e.g. Rates, Services, Visiting">
                <input
                  className="field-input"
                  maxLength={80}
                  list="knowledge-categories"
                  value={draft.category}
                  onChange={(e) => setDraft({ ...draft, category: e.target.value })}
                />
                <datalist id="knowledge-categories">
                  {data?.categories.map((c) => <option key={c} value={c} />)}
                </datalist>
              </Field>
              <Field label="Link" hint="Optional page to show as the source, e.g. /rates">
                <input className="field-input" value={draft.url} onChange={(e) => setDraft({ ...draft, url: e.target.value })} />
              </Field>
            </div>
          </details>

          <div className="flex flex-wrap items-center gap-3">
            <button type="button" className="btn btn-primary" disabled={busy} onClick={() => save("published")}>
              {busy ? "Saving…" : editing ? "Save changes" : "Save & use now"}
            </button>
            <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => save("draft")}>
              Save as draft
            </button>
            {editing && (
              <button type="button" className="btn btn-secondary" onClick={() => setDraft(emptyDraft)}>
                Cancel
              </button>
            )}
          </div>
          {message && <Notice tone={message.tone}>{message.text}</Notice>}
        </form>
      </section>

      {/* 2. Everything else */}
      <section>
        <div className="flex flex-col justify-between gap-4 border-b border-line pb-5 md:flex-row md:items-end">
          <div>
            <h2 className="type-h3">What the assistant knows</h2>
            <p className="mt-2 text-[0.9375rem] text-muted">
              {data ? `${data.total} entries.` : "Loading…"} Drafts are saved but not used until you publish them.
            </p>
          </div>
          <input
            className="field-input md:max-w-xs"
            placeholder="Search…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search entries"
          />
        </div>

        <ul className="divide-y divide-line border-b border-line">
          {items.map((e) => (
            <li key={e.id} className="grid gap-3 py-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-start md:gap-6">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" className="text-left font-heading font-semibold text-navy hover:text-teal-ink" onClick={() => edit(e)}>
                    {e.title}
                  </button>
                  {e.status !== "published" && <Badge value={e.status} label={e.status === "draft" ? "Draft — not in use" : e.status} />}
                  {e.index.status === "failed" && <Badge value="failed" label="Needs attention" />}
                </div>
                <p className="mt-1 line-clamp-2 text-sm text-muted">{e.content}</p>
                <p className="type-mono mt-1.5 text-xs text-muted">
                  {[KIND_LABEL[e.kind === "faq" ? "faq" : "article"].name, e.category, `Updated ${formatDate(e.updatedAt)}`].filter(Boolean).join(" · ")}
                </p>
                {e.index.error && <p className="mt-1 text-xs text-[#a32d1f]">{e.index.error}</p>}
              </div>
              <div className="flex flex-wrap gap-1.5 md:justify-end">
                <button type="button" className={`${smallBtn} btn-secondary`} onClick={() => edit(e)}>
                  Edit
                </button>
                {e.status === "published" ? (
                  <button type="button" className={`${smallBtn} btn-secondary`} onClick={() => act(e, "draft")}>
                    Stop using
                  </button>
                ) : (
                  <button type="button" className={`${smallBtn} btn-primary`} onClick={() => act(e, "published")}>
                    Use
                  </button>
                )}
                {e.index.status === "failed" && (
                  <button type="button" className={`${smallBtn} btn-secondary`} onClick={() => act(e, "reindex")}>
                    Retry
                  </button>
                )}
                <button type="button" className={`${smallBtn} btn-secondary !text-[#a32d1f]`} onClick={() => act(e, "delete")}>
                  Delete
                </button>
              </div>
            </li>
          ))}
          {data && items.length === 0 && (
            <li className="py-10 text-center text-muted">{search ? "Nothing matches that search." : "Nothing here yet. Add the first entry above."}</li>
          )}
        </ul>
      </section>
    </div>
  );
}
