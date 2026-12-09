import type { SourceReference } from "@abrevon/chatbot-contracts";
import type { ReactNode } from "react";

/**
 * Renders assistant text safely (no HTML): paragraphs, "- " lists, and [n]
 * citation markers linked to the message's sources.
 */
export function MessageContent({ text, sources }: { text: string; sources: SourceReference[] }) {
  const inline = (line: string, key: string): ReactNode[] =>
    line.split(/(\[\d+\])/g).map((part, i) => {
      const m = part.match(/^\[(\d+)\]$/);
      const source = m ? sources[Number(m[1]) - 1] : undefined;
      if (!m) return part;
      if (!source) return null;
      return (
        <sup key={`${key}-${i}`} className="ml-0.5">
          {source.url ? (
            <a href={source.url} className="text-teal-ink underline-offset-2 hover:underline" title={source.title}>
              {m[1]}
            </a>
          ) : (
            <span title={source.title}>{m[1]}</span>
          )}
        </sup>
      );
    });

  return (
    <div className="space-y-2.5">
      {text.split(/\n\s*\n/).map((block, b) => {
        const lines = block.split("\n").filter((l) => l.trim());
        const isList = lines.length > 0 && lines.every((l) => /^\s*(?:[-•*]|\d+[.)])\s+/.test(l) || /^…\s/.test(l));
        if (isList) {
          return (
            <ul key={b} className="list-disc space-y-1 pl-5 marker:text-muted">
              {lines.map((l, i) => (
                <li key={i}>{inline(l.replace(/^\s*(?:[-•*]|\d+[.)])\s+/, ""), `${b}-${i}`)}</li>
              ))}
            </ul>
          );
        }
        return (
          <p key={b} className="whitespace-pre-line">
            {inline(block, String(b))}
          </p>
        );
      })}
    </div>
  );
}
