"use client";

import { SUPPORTED_DOCUMENT_TYPES, type DocumentRecord, type IngestWebsiteResponse, type UploadDocumentResponse } from "@abrevon/chatbot-contracts";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { adminApi, formatDate } from "./api";
import { Badge, Field, Notice, Panel, smallBtn } from "./ui";

const accept = [...Object.keys(SUPPORTED_DOCUMENT_TYPES), ...Object.values(SUPPORTED_DOCUMENT_TYPES)].join(",");
const size = (b: number) => (b > 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.ceil(b / 1024)} KB`);

export function SourcesPanel() {
  const [docs, setDocs] = useState<DocumentRecord[] | null>(null);
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [crawl, setCrawl] = useState({ url: "", maxPages: 10, category: "", publish: false });
  const [crawling, setCrawling] = useState(false);
  const [crawlResult, setCrawlResult] = useState<IngestWebsiteResponse | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const [version, setVersion] = useState(0);
  const load = () => setVersion((v) => v + 1);

  useEffect(() => {
    adminApi<{ items: DocumentRecord[] }>("/documents")
      .then((r) => setDocs(r.items))
      .catch((e) => setMessage({ tone: "error", text: (e as Error).message }));
  }, [version]);

  async function upload(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    if (!(form.get("file") as File | null)?.size) return;
    form.set("publish", form.get("publish") ? "true" : "false");
    setUploading(true);
    setMessage(null);
    try {
      const r = await adminApi<UploadDocumentResponse>("/documents", { method: "POST", body: form });
      formRef.current?.reset();
      setMessage(
        r.document.status === "failed"
          ? { tone: "error", text: `${r.document.filename}: ${r.document.error}` }
          : {
              tone: "success",
              text: `${r.document.filename} processed into “${r.entry?.title}” (${r.entry?.index.chunks ?? 0} searchable passages). ${
                r.entry?.status === "published" ? "It is live." : "Review it under Knowledge, then publish."
              }`,
            },
      );
      load();
    } catch (err) {
      setMessage({ tone: "error", text: (err as Error).message });
    } finally {
      setUploading(false);
    }
  }

  async function remove(d: DocumentRecord) {
    if (!window.confirm(`Delete ${d.filename} and its knowledge entry?`)) return;
    try {
      await adminApi(`/documents/${d.id}`, { method: "DELETE" });
      load();
    } catch (err) {
      setMessage({ tone: "error", text: (err as Error).message });
    }
  }

  async function ingest(e: FormEvent) {
    e.preventDefault();
    setCrawling(true);
    setCrawlResult(null);
    setMessage(null);
    try {
      setCrawlResult(
        await adminApi<IngestWebsiteResponse>("/sources/website", {
          method: "POST",
          json: { url: crawl.url, maxPages: crawl.maxPages, publish: crawl.publish, ...(crawl.category ? { category: crawl.category } : {}) },
        }),
      );
    } catch (err) {
      setMessage({ tone: "error", text: (err as Error).message });
    } finally {
      setCrawling(false);
    }
  }

  return (
    <div className="space-y-14">
      <Panel
        title="Documents"
        intro="Upload rate sheets, policies, brochures or manuals (PDF, Word, text, Markdown, HTML or CSV, up to 15 MB). Each file becomes a knowledge entry you can review and edit before publishing."
      >
        {message && (
          <div className="mb-5">
            <Notice tone={message.tone}>{message.text}</Notice>
          </div>
        )}
        <form ref={formRef} onSubmit={upload} className="grid gap-4 border hairline bg-white p-5 md:grid-cols-[1.4fr_1fr_1fr_auto] md:items-end">
          <Field label="File">
            <input type="file" name="file" required accept={accept} className="field-input !py-3 text-sm" />
          </Field>
          <Field label="Title" hint="Optional">
            <input name="title" className="field-input" maxLength={300} />
          </Field>
          <Field label="Category" hint="Optional">
            <input name="category" className="field-input" maxLength={80} />
          </Field>
          <div className="space-y-3">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="publish" className="accent-teal" /> Publish immediately
            </label>
            <button className="btn btn-primary w-full" disabled={uploading}>
              {uploading ? "Processing…" : "Upload"}
            </button>
          </div>
        </form>

        <ul className="mt-6 divide-y divide-line border hairline bg-white">
          {docs?.map((d) => (
            <li key={d.id} className="flex flex-col gap-2 px-4 py-3 md:flex-row md:items-center md:justify-between">
              <div>
                <p className="font-heading font-semibold text-navy">{d.filename}</p>
                <p className="type-mono text-xs text-muted">
                  {size(d.byteSize)}
                  {d.pageCount ? ` · ${d.pageCount} pages` : ""} · {formatDate(d.createdAt)}
                </p>
                {d.error && <p className="mt-1 text-sm text-[#a32d1f]">{d.error}</p>}
              </div>
              <div className="flex items-center gap-2">
                <Badge value={d.status} />
                <a className={`${smallBtn} btn-secondary`} href={`/api/chatbot/v1/documents/${d.id}/file`}>
                  Download
                </a>
                <button type="button" className={`${smallBtn} btn-secondary !text-[#a32d1f]`} onClick={() => remove(d)}>
                  Delete
                </button>
              </div>
            </li>
          ))}
          {docs && docs.length === 0 && <li className="px-4 py-6 text-center text-muted">No documents uploaded yet.</li>}
        </ul>
      </Panel>

      <Panel
        title="Website content"
        intro="Import pages from a website. Links on the same site are followed up to the page limit, robots.txt is respected, and re-importing updates pages in place."
      >
        <form onSubmit={ingest} className="grid gap-4 border hairline bg-white p-5 md:grid-cols-[2fr_0.7fr_1fr_auto] md:items-end">
          <Field label="Start URL">
            <input type="url" required className="field-input" placeholder="https://grenadamarine.com/" value={crawl.url} onChange={(e) => setCrawl({ ...crawl, url: e.target.value })} />
          </Field>
          <Field label="Max pages">
            <input type="number" min={1} max={100} className="field-input" value={crawl.maxPages} onChange={(e) => setCrawl({ ...crawl, maxPages: Number(e.target.value) })} />
          </Field>
          <Field label="Category" hint="Optional">
            <input className="field-input" value={crawl.category} onChange={(e) => setCrawl({ ...crawl, category: e.target.value })} />
          </Field>
          <div className="space-y-3">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="accent-teal" checked={crawl.publish} onChange={(e) => setCrawl({ ...crawl, publish: e.target.checked })} /> Publish pages
            </label>
            <button className="btn btn-primary w-full" disabled={crawling}>
              {crawling ? "Importing…" : "Import"}
            </button>
          </div>
        </form>
        {crawlResult && (
          <ul className="mt-6 divide-y divide-line border hairline bg-white text-sm">
            {crawlResult.pages.map((p) => (
              <li key={p.url} className="flex flex-col gap-1 px-4 py-2.5 md:flex-row md:items-center md:gap-4">
                <Badge value={p.outcome === "failed" ? "failed" : p.outcome === "skipped" ? "archived" : "indexed"} label={p.outcome} />
                <span className="type-mono break-all text-xs">{p.url}</span>
                {p.detail && <span className="text-muted">{p.detail}</span>}
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
