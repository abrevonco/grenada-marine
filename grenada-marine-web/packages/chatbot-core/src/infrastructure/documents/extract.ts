import { ChatbotError } from "../../domain/errors";
import { parseHtml, tidy } from "./html";

export type ExtractedDocument = { text: string; title: string | null; pageCount: number | null };

const EXTENSION_TYPES: Record<string, string> = {
  ".pdf": "application/pdf",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".txt": "text/plain",
  ".md": "text/markdown",
  ".markdown": "text/markdown",
  ".html": "text/html",
  ".htm": "text/html",
  ".csv": "text/csv",
};

/** Browsers often send octet-stream or nothing; trust the extension then. */
export function detectMimeType(filename: string, declared: string | undefined): string {
  const ext = filename.toLowerCase().match(/\.[a-z0-9]+$/)?.[0] ?? "";
  const declaredBase = declared?.split(";")[0].trim().toLowerCase();
  if (declaredBase && Object.values(EXTENSION_TYPES).includes(declaredBase)) return declaredBase;
  return EXTENSION_TYPES[ext] ?? declaredBase ?? "application/octet-stream";
}

export async function extractText(bytes: Uint8Array, mimeType: string): Promise<ExtractedDocument> {
  switch (mimeType) {
    case "application/pdf": {
      const { extractText: pdfText, getDocumentProxy, getMeta } = await import("unpdf");
      const pdf = await getDocumentProxy(new Uint8Array(bytes));
      const { totalPages, text } = await pdfText(pdf, { mergePages: false });
      let title: string | null = null;
      try {
        const meta = await getMeta(pdf);
        title = typeof meta.info?.Title === "string" && meta.info.Title.trim() ? meta.info.Title.trim() : null;
      } catch {
        /* metadata is optional */
      }
      const pages = (text as string[]).map((p) => tidy(p)).filter(Boolean);
      if (pages.length === 0) {
        throw new ChatbotError(
          "bad_request",
          "No text could be read from this PDF. If it is a scanned document, upload a text-based version.",
        );
      }
      return { text: pages.join("\n\n"), title, pageCount: totalPages };
    }
    case "application/vnd.openxmlformats-officedocument.wordprocessingml.document": {
      const mammoth = await import("mammoth");
      const { value } = await (mammoth.default ?? mammoth).extractRawText({ buffer: Buffer.from(bytes) });
      return { text: tidy(value), title: null, pageCount: null };
    }
    case "text/html": {
      const page = parseHtml(new TextDecoder().decode(bytes));
      return { text: page.text, title: page.title, pageCount: null };
    }
    case "text/plain":
    case "text/markdown":
    case "text/csv":
      return { text: tidy(new TextDecoder().decode(bytes)), title: null, pageCount: null };
    default:
      throw new ChatbotError("unsupported_media_type", `Files of type ${mimeType} are not supported. Upload PDF, Word (.docx), text, Markdown, HTML or CSV.`);
  }
}
