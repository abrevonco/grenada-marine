"use client";

import type { UsageSummary } from "@abrevon/chatbot-contracts";
import { useEffect, useState } from "react";
import { adminApi, formatDate } from "./api";
import { Notice, Panel } from "./ui";

const thisMonth = () => new Date().toISOString().slice(0, 7);
const n = (v: number) => v.toLocaleString("en-GB");

function Meter({ label, used, limit }: { label: string; used: number; limit: number }) {
  const pct = limit > 0 ? Math.min(100, (used / limit) * 100) : 0;
  return (
    <div className="border hairline bg-white p-5">
      <p className="type-eyebrow text-muted">{label}</p>
      <p className="mt-2 font-heading text-3xl text-navy tabular">
        {n(used)} <span className="text-base text-muted">/ {limit > 0 ? n(limit) : "not on plan"}</span>
      </p>
      {limit > 0 && (
        <div className="mt-3 h-1.5 bg-sand" role="meter" aria-valuemin={0} aria-valuemax={limit} aria-valuenow={used} aria-label={label}>
          <div className={`h-full ${pct >= 90 ? "bg-[#a32d1f]" : "bg-teal"}`} style={{ width: `${pct}%` }} />
        </div>
      )}
    </div>
  );
}

export function UsagePanel() {
  const [month, setMonth] = useState(thisMonth());
  const [data, setData] = useState<UsageSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    adminApi<UsageSummary>(`/usage?month=${month}`)
      .then(setData)
      .catch((e) => setError((e as Error).message));
  }, [month]);

  return (
    <Panel
      title="Usage"
      intro="Questions answered and AI tokens used this month, against your plan and your own limits. When a limit is reached, the assistant falls back to knowledge answers or pauses, and tells visitors how to reach you."
      actions={<input type="month" className="field-input !min-h-0 !py-2 text-sm" value={month} max={thisMonth()} onChange={(e) => setMonth(e.target.value)} aria-label="Month" />}
    >
      {error && <Notice tone="error">{error}</Notice>}
      {data && (
        <div className="space-y-8">
          <div className="grid gap-4 md:grid-cols-2">
            <Meter label="Questions" used={data.messages.total} limit={data.limits.monthlyMessageLimit} />
            <Meter label="AI tokens (input + output)" used={data.tokens.input + data.tokens.output} limit={data.limits.monthlyTokenLimit} />
          </div>
          <dl className="grid grid-cols-2 gap-px border hairline bg-line md:grid-cols-5">
            {[
              ["Knowledge answers", data.messages.extractive],
              ["AI answers", data.messages.llm],
              ["Unanswered", data.messages.unanswered],
              ["Provider errors", data.errors],
              ["Blocked by limits", data.blocked],
            ].map(([label, value]) => (
              <div key={label} className="bg-white p-4">
                <dt className="type-eyebrow !text-[0.65rem] text-muted">{label}</dt>
                <dd className="mt-1 font-heading text-2xl text-navy tabular">{n(value as number)}</dd>
              </div>
            ))}
          </dl>

          {data.byModel.length > 0 && (
            <div className="overflow-x-auto border hairline bg-white">
              <table className="w-full text-left text-sm">
                <caption className="type-eyebrow px-4 pt-4 text-left text-muted">AI usage by model</caption>
                <thead>
                  <tr className="border-b border-line">
                    {["Provider", "Model", "Requests", "Input tokens", "Output tokens", "Errors"].map((h) => (
                      <th key={h} scope="col" className="px-4 py-2 font-heading font-semibold text-navy">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line tabular">
                  {data.byModel.map((m) => (
                    <tr key={`${m.provider}/${m.model}`}>
                      <td className="px-4 py-2">{m.provider}</td>
                      <td className="type-mono px-4 py-2 text-xs">{m.model}</td>
                      <td className="px-4 py-2">{n(m.requests)}</td>
                      <td className="px-4 py-2">{n(m.inputTokens)}</td>
                      <td className="px-4 py-2">{n(m.outputTokens)}</td>
                      <td className="px-4 py-2">{n(m.errors)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {data.recentErrors.length > 0 && (
            <div>
              <h3 className="font-heading text-lg text-navy">Recent provider errors</h3>
              <ul className="mt-3 divide-y divide-line border hairline bg-white text-sm">
                {data.recentErrors.map((e, i) => (
                  <li key={i} className="px-4 py-2.5">
                    <span className="type-mono text-xs text-muted">{formatDate(e.at)}</span> · {e.provider}/{e.model} · <strong>{e.code}</strong>
                    <p className="text-muted">{e.message}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </Panel>
  );
}
