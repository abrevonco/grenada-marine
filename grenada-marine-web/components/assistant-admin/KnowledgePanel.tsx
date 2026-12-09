"use client";

import type { KnowledgeEntry, KnowledgeKind, KnowledgeStatus, ListKnowledgeResponse } from "@abrevon/chatbot-contracts";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { adminApi, formatDate } from "./api";
import { Badge, Field, Notice, Panel, smallBtn } from "./ui";

const KIND_LABEL: Record<KnowledgeKind, string> = {
  article: "Article",
  faq: "Question & answer",
  policy: "Policy / structured info",
  document: "Document",
  webpage: "Web page",
};

type Draft = { id?: string; kind: KnowledgeKind; title: string; content: string; category: string; url: string; status: KnowledgeStatus };
const emptyDraft: Draft = { kind: "article", title: "", content: "", category: "", url: "", status: "draft" };

export function KnowledgePanel() {
  const [data, setData] = useState<ListKnowledgeResponse | null>(null);
  const [filters, setFilters] = useState({ status: "", kind: "", category: "", q: "" });
  const [draft, setDraft] = useState<Draft | null>(null);
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const params = new URLSearchParams({ limit: "200" });
    for (const [k, v] of Object.entries(filters)) if (v) params.set(k, v);
    try {
      setData(await adminApi<ListKnowledgeResponse>(`/knowledge?${params}`));
    } catch (e) {
      setMessage({ tone: "error", text: (e as Error).message });
    }
  }, [filters]);

  useEffect(() => {
    const t = setTimeout(load, filters.q ? 250 : 0);
    return () => clearTimeout(t);
  }, [load, filters.q]);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!draft) return;
    setBusy(true);
    setMessage(null);
    const body = {
      title: draft.title,
      content: draft.content,
      category: draft.category || null,
      url: draft.url || null,
      status: draft.status,
    };
    try {
      const saved = draft.id
        ? await adminApi<KnowledgeEntry>(`/knowledge/${draft.id}`, { method: "PATCH", json: body })
        : await adminApi<KnowledgeEntry>("/knowledge", { method: "POST", json: { ...body, kind: draft.kind } });
      setDraft(null);
      setMessage(
        saved.index.status === "failed"
          ? { tone: "error", text: `Saved, but it could not be indexed: ${saved.index.error}` }
          : { tone: "success", text: `“${saved.title}” saved${saved.status === "published" ? " and published" : ""}.` },
      );
      await load();
    } catch (err) {
      setMessage({ tone: "error", text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function act(entry: KnowledgeEntry, action: KnowledgeStatus | "delete" | "reindex") {
    setMessage(null);
    try {
      if (action === "delete") {
        const what = entry.documentId ? "this document and its uploaded file" : "this entry";
        if (!window.confirm(`Delete ${what}? This cannot be undone.`)) return;
        await adminApi(`/knowledge/${entry.id}`, { method: "DELETE" });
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

  async function reindexPending() {
    try {
      const r = await adminApi<{ results: { status: string }[] }>("/knowledge/reindex", { method: "POST" });
      const failed = r.results.filter((x) => x.status === "failed").length;
      setMessage({ tone: failed ? "error" : "success", text: `Re-indexed ${r.results.length - failed} entries${failed ? `; ${failed} failed` : ""}.` });
      await load();
    } catch (err) {
      setMessage({ tone: "error", text: (err as Error).message });
    }
  }

  const edit = (e: KnowledgeEntry) =>
    setDraft({ id: e.id, kind: e.kind, title: e.title, content: e.content, category: e.category ?? "", url: e.url ?? "", status: e.status });

  return (
    <Panel
      title="Knowledge"
      intro="Everything the assistant can answer from. Only published entries are used; drafts and archived entries are kept for review. Edits are re-indexed automatically."
      actions={
        <>
          <button type="button" className={`${smallBtn} btn-secondary`} onClick={reindexPending}>
            Re-index pending
          </button>
          <button type="button" className={`${smallBtn} btn-primary`} onClick={() => setDraft({ ...emptyDraft })}>
            New entry
          </button>
        </>
      }
    >
      {message && (
        <div className="mb-5">
          <Notice tone={message.tone}>{message.text}</Notice>
        </div>
      )}

      {draft && (
        <form onSubmit={save} className="mb-8 grid gap-5 border hairline bg-white p-5 md:grid-cols-2">
          <h3 className="font-heading text-lg text-navy md:col-span-2">{draft.id ? "Edit entry" : "New entry"}</h3>
          {!draft.id && (
            <Field label="Type">
              <select className="field-input" value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value as KnowledgeKind })}>
                <option value="article">Article</option>
                <option value="faq">Question & answer</option>
                <option value="policy">Policy / structured info</option>
              </select>
            </Field>
          )}
          <Field label="Status">
            <select className="field-input" value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value as KnowledgeStatus })}>
              <option value="draft">Draft — not used by the assistant</option>
              <option value="published">Published</option>
              <option value="archived">Archived</option>
            </select>
          </Field>
          <div className="md:col-span-2">
            <Field label={draft.kind === "faq" ? "Question" : "Title"}>
              <input className="field-input" required maxLength={300} value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
            </Field>
          </div>
          <div className="md:col-span-2">
            <Field label={draft.kind === "faq" ? "Answer" : "Content"} hint="Plain text. Start a line with “# ” for a heading and “- ” for a list item.">
              <textarea
                className="field-input min-h-[14rem] font-[inherit]"
                required
                value={draft.content}
                onChange={(e) => setDraft({ ...draft, content: e.target.value })}
              />
            </Field>
          </div>
          <Field label="Category" hint="Optional, e.g. Rates, Services, Visiting">
            <input className="field-input" maxLength={80} list="knowledge-categories" value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })} />
            <datalist id="knowledge-categories">
              {data?.categories.map((c) => <option key={c} value={c} />)}
            </datalist>
          </Field>
          <Field label="Link" hint="Optional page shown as the source, e.g. /rates">
            <input className="field-input" value={draft.url} onChange={(e) => setDraft({ ...draft, url: e.target.value })} />
          </Field>
          <div className="flex gap-3 md:col-span-2">
            <button className="btn btn-primary" disabled={busy}>
              {busy ? "Saving…" : "Save"}
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => setDraft(null)}>
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="mb-4 grid gap-3 md:grid-cols-4">
        <input className="field-input" placeholder="Search title or content" value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value })} aria-label="Search knowledge" />
        <select className="field-input" value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })} aria-label="Filter by status">
          <option value="">All statuses</option>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
          <option value="archived">Archived</option>
        </select>
        <select className="field-input" value={filters.kind} onChange={(e) => setFilters({ ...filters, kind: e.target.value })} aria-label="Filter by type">
          <option value="">All types</option>
          {Object.entries(KIND_LABEL).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <select className="field-input" value={filters.category} onChange={(e) => setFilters({ ...filters, category: e.target.value })} aria-label="Filter by category">
          <option value="">All categories</option>
          {data?.categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      <div className="overflow-x-auto border hairline bg-white">
        <table className="w-full min-w-[52rem] text-left text-[0.9375rem]">
          <thead className="border-b border-line-strong bg-warm">
            <tr>
              {["Entry", "Type", "Status", "Index", "Updated", ""].map((h) => (
                <th key={h} scope="col" className="type-eyebrow px-4 py-3 !text-[0.6875rem] text-muted">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {data?.items.map((e) => (
              <tr key={e.id} className="align-top">
                <td className="max-w-md px-4 py-3">
                  <button type="button" className="text-left font-heading font-semibold text-navy hover:text-teal-ink" onClick={() => edit(e)}>
                    {e.title}
                  </button>
                  <p className="mt-0.5 line-clamp-2 text-sm text-muted">{e.content}</p>
                  <p className="type-mono mt-1 text-xs text-muted">
                    {[e.category, e.url, e.source !== "manual" ? `from ${e.source}` : null].filter(Boolean).join(" · ")}
                  </p>
                </td>
                <td className="px-4 py-3 text-sm">{KIND_LABEL[e.kind]}</td>
                <td className="px-4 py-3">
                  <Badge value={e.status} />
                </td>
                <td className="px-4 py-3">
                  <Badge value={e.index.status} label={e.index.status === "indexed" ? `${e.index.chunks} chunks` : e.index.status} />
                  {e.index.error && <p className="mt-1 max-w-[14rem] text-xs text-[#a32d1f]">{e.index.error}</p>}
                </td>
                <td className="type-mono px-4 py-3 text-xs text-muted">{formatDate(e.updatedAt)}</td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap justify-end gap-1.5">
                    {e.status !== "published" && (
                      <button type="button" className={`${smallBtn} btn-primary`} onClick={() => act(e, "published")}>
                        Publish
                      </button>
                    )}
                    {e.status === "published" && (
                      <button type="button" className={`${smallBtn} btn-secondary`} onClick={() => act(e, "draft")}>
                        Unpublish
                      </button>
                    )}
                    {e.status !== "archived" && (
                      <button type="button" className={`${smallBtn} btn-secondary`} onClick={() => act(e, "archived")}>
                        Archive
                      </button>
                    )}
                    {e.index.status !== "indexed" && (
                      <button type="button" className={`${smallBtn} btn-secondary`} onClick={() => act(e, "reindex")}>
                        Re-index
                      </button>
                    )}
                    <button type="button" className={`${smallBtn} btn-secondary !text-[#a32d1f]`} onClick={() => act(e, "delete")}>
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {data && data.items.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-muted">
                  No knowledge matches these filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {data && <p className="type-mono mt-3 text-xs text-muted">{data.total} entries</p>}
    </Panel>
  );
}
