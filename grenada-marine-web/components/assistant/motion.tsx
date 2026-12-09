"use client";

import { useEffect, useEffectEvent, useState, type ReactNode } from "react";

/*
 * Shared pacing for assistant replies (website chat bubble and the dev
 * playground). Restrained by design (design.md §8): a short thinking pause,
 * words fading in place, nothing at all with reduced motion.
 */

export const MIN_THINKING_MS = 700;
/** Total time to reveal a reply, however long it is. */
const REVEAL_MS = 1200;

export const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function Thinking({ className = "" }: { className?: string }) {
  return (
    <div className={`chat-enter w-fit rounded-lg border border-line px-4 py-3 ${className}`} role="status">
      <span className="sr-only">Looking that up…</span>
      <span aria-hidden="true" className="flex gap-1.5">
        {[0, 1, 2].map((i) => (
          <span key={i} className="typing-dot size-1.5 rounded-full bg-teal" />
        ))}
      </span>
    </div>
  );
}

/** Reveals a reply word by word over REVEAL_MS. Source titles (**bold**) appear as one unit. */
export function RevealText({
  text,
  animate,
  onProgress,
  onDone,
}: {
  text: string;
  animate: boolean;
  onProgress?: () => void;
  onDone?: () => void;
}) {
  const tokens = text.split(/(\*\*[^*]+\*\*|\s+)/).filter(Boolean);
  const [shown, setShown] = useState(animate ? 0 : tokens.length);
  const progress = useEffectEvent(() => onProgress?.());
  const done = useEffectEvent(() => onDone?.());

  useEffect(() => {
    if (shown >= tokens.length) {
      done();
      return;
    }
    const step = Math.min(40, Math.max(8, REVEAL_MS / tokens.length));
    const timer = setTimeout(() => {
      setShown((n) => n + 1);
      if (shown % 12 === 0) progress();
    }, step);
    return () => clearTimeout(timer);
  }, [shown, tokens.length]);

  // Every word is laid out from the start and fades in place, so the bubble
  // has its final size immediately instead of growing line by line. Words
  // still transparent are in the DOM, so screen readers and copy-paste get
  // the whole reply once.
  return (
    <>
      {tokens.map((token, i) => (
        <span key={i} className={`chat-fade ${i < shown ? "opacity-100" : "opacity-0"}`}>
          {renderBold(token)}
        </span>
      ))}
    </>
  );
}

/** Answers use **bold** for source titles; everything else is plain text. */
export function renderBold(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") ? <strong key={i}>{part.slice(2, -2)}</strong> : part,
  );
}
