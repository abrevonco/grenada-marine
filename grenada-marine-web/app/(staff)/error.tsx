"use client";

import Link from "next/link";
import { useEffect } from "react";

/**
 * Error boundary for everything inside the staff shell: the sidebar stays put
 * and only the page area shows the problem, instead of a blank or default error page.
 */
export default function StaffError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div role="alert" className="mx-auto max-w-xl py-16">
      <p className="type-eyebrow text-brass-ink">Something went wrong</p>
      <h1 className="type-h2 mt-3">This page couldn&apos;t load.</h1>
      <p className="mt-4 text-muted">
        It&apos;s not your fault. Try again, and if it keeps happening let the person who looks after the website know.
      </p>
      {error.digest && <p className="type-mono mt-3 text-xs text-muted">Reference: {error.digest}</p>}
      <div className="mt-8 flex flex-wrap gap-3">
        <button type="button" onClick={reset} className="btn btn-primary">
          Try again
        </button>
        <Link href="/staff/assistant" className="btn btn-secondary">
          Back to the assistant
        </Link>
      </div>
    </div>
  );
}
