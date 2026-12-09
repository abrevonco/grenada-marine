"use client";

import { useCallback, useEffect, useState } from "react";
import type { ListUnansweredResponse } from "@abrevon/chatbot-contracts";
import { useAuthenticatedSession } from "@/components/portal/session";
import { adminApi } from "./api";
import { KnowledgePanel } from "./KnowledgePanel";
import { Playground } from "./Playground";
import { SettingsPanel } from "./SettingsPanel";
import { UnansweredPanel } from "./UnansweredPanel";
import { UsagePanel } from "./UsagePanel";

const TABS = [
  { id: "knowledge", label: "Knowledge" },
  { id: "unanswered", label: "Unanswered questions" },
  { id: "playground", label: "Try it out" },
  { id: "settings", label: "Settings" },
  { id: "usage", label: "Activity" },
] as const;
type TabId = (typeof TABS)[number]["id"];

export function AdminApp() {
  const session = useAuthenticatedSession();
  // Only rendered after the session check on the client, so reading the hash here is safe.
  const [tab, setTab] = useState<TabId>(() => {
    const fromHash = (typeof window === "undefined" ? "" : window.location.hash.slice(1)) as TabId;
    return TABS.some((t) => t.id === fromHash) ? fromHash : "knowledge";
  });

  // How many visitor questions still need an answer: shown on the tab so it can't be missed.
  const [toAnswer, setToAnswer] = useState(0);
  const refreshToAnswer = useCallback(() => {
    adminApi<ListUnansweredResponse>("/unanswered?status=open")
      .then((r) => setToAnswer(r.items.length))
      .catch(() => undefined);
  }, []);
  useEffect(() => {
    refreshToAnswer();
  }, [refreshToAnswer]);

  const select = (id: TabId) => {
    setTab(id);
    history.replaceState(null, "", `#${id}`);
  };

  return (
    <div>
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <h1 className="type-h2">Website assistant</h1>
          <p className="mt-2 max-w-2xl text-[0.9375rem] text-muted">
            Answers visitors&apos; questions on the website using only what you publish here.
          </p>
        </div>
      </div>

      <nav aria-label="Assistant administration" className="mt-8 overflow-x-auto border-b border-line">
        <ul className="flex min-w-max gap-1">
          {TABS.map((t) => (
            <li key={t.id}>
              <button
                type="button"
                onClick={() => select(t.id)}
                aria-current={tab === t.id ? "page" : undefined}
                className={`-mb-px border-b-2 px-4 py-3 font-heading text-[0.9375rem] font-semibold transition-colors ${
                  tab === t.id ? "border-navy text-navy" : "border-transparent text-muted hover:text-navy"
                }`}
              >
                {t.label}
                {t.id === "unanswered" && toAnswer > 0 && (
                  <span className="ml-2 rounded-full bg-brass px-2 py-0.5 text-xs font-bold text-navy-deep" aria-label={`${toAnswer} to answer`}>
                    {toAnswer}
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      </nav>

      <div className="mt-8">
        {tab === "playground" && <Playground plan={session.tenant.plan} />}
        {tab === "knowledge" && <KnowledgePanel />}
        {tab === "unanswered" && <UnansweredPanel onChange={refreshToAnswer} />}
        {tab === "settings" && <SettingsPanel />}
        {tab === "usage" && <UsagePanel toAnswer={toAnswer} onSeeUnanswered={() => select("unanswered")} />}
      </div>
    </div>
  );
}
