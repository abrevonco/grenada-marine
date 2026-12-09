"use client";

import type { UsageSummary } from "@abrevon/chatbot-contracts";
import { useEffect, useState } from "react";
import { adminApi } from "./api";
import { Notice, Panel } from "./ui";

const thisMonth = () => new Date().toISOString().slice(0, 7);
const n = (v: number) => v.toLocaleString("en-GB");

function Stat({ label, value, note, tone = "default" }: { label: string; value: number; note: string; tone?: "default" | "alert" }) {
  return (
    <div className="border hairline bg-white p-6">
      <p className="type-eyebrow text-muted">{label}</p>
      <p className={`mt-3 font-heading text-4xl tabular ${tone === "alert" && value > 0 ? "text-brass-ink" : "text-navy"}`}>{n(value)}</p>
      <p className="mt-2 text-sm text-muted">{note}</p>
    </div>
  );
}

/** How much visitors are using the assistant, and how often it had to say "I don't know". */
export function UsagePanel({ toAnswer = 0, onSeeUnanswered }: { toAnswer?: number; onSeeUnanswered?: () => void }) {
  const [month, setMonth] = useState(thisMonth());
  const [data, setData] = useState<UsageSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    adminApi<UsageSummary>(`/usage?month=${month}`)
      .then(setData)
      .catch((e) => setError((e as Error).message));
  }, [month]);

  // Visitor questions only: the admin's own tests and off-topic questions are not counted as gaps.
  const asked = data?.messages.visitors ?? 0;
  const answered = data?.messages.answered ?? 0;
  const unanswered = data?.messages.unanswered ?? 0;

  return (
    <Panel
      title="Activity"
      intro="How visitors are using the assistant."
      actions={<input type="month" className="field-input !min-h-0 !py-2 text-sm" value={month} max={thisMonth()} onChange={(e) => setMonth(e.target.value)} aria-label="Month" />}
    >
      {error && <Notice tone="error">{error}</Notice>}
      {data && (
        <div className="space-y-6">
          <div className="grid gap-4 md:grid-cols-3">
            <Stat label="Questions asked" value={asked} note="By visitors on the website." />
            <Stat label="Answered" value={answered} note="Answered from your published information." />
            <Stat label="Couldn’t answer" value={unanswered} note="Worth adding to the knowledge." tone="alert" />
          </div>
          {toAnswer > 0 && onSeeUnanswered && (
            <div role="status" className="border-l-4 border-brass bg-[#fbf4e6] px-5 py-4 text-[0.9375rem] text-graphite">
              <strong className="font-heading text-navy">
                {n(toAnswer)} {toAnswer === 1 ? "question needs" : "questions need"} an answer.
              </strong>{" "}
              <button type="button" onClick={onSeeUnanswered} className="text-link">
                Add the answers
              </button>
            </div>
          )}
          {asked === 0 && <p className="text-[0.9375rem] text-muted">No questions this month yet.</p>}
        </div>
      )}
    </Panel>
  );
}
