import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { getChatbotEngine, playgroundEnabled } from "@/lib/chatbot";
import { Playground } from "./Playground";

/*
 * Local development playground for the knowledge assistant
 * (packages/chatbot-core). Renders only with CHATBOT_PLAYGROUND=1 and a
 * CHATBOT_PLAYGROUND_KEY; never linked from the site. See
 * docs/KNOWLEDGE_ASSISTANT.md.
 */

export const metadata: Metadata = {
  title: "Assistant playground",
  robots: { index: false, follow: false },
};

export default function PlaygroundPage() {
  return (
    <div className="mx-auto w-full max-w-(--content-width) px-gutter pb-24 pt-[calc(var(--header-height)+48px)]">
      <Suspense fallback={<p className="text-muted">Loading playground…</p>}>
        <PlaygroundLoader />
      </Suspense>
    </div>
  );
}

async function PlaygroundLoader() {
  await connection();
  const engine = getChatbotEngine();
  if (!playgroundEnabled() || !engine) notFound();
  const session = await engine.connect(process.env.CHATBOT_PLAYGROUND_KEY);
  const [config, unanswered] = await Promise.all([session.publicConfig(), session.listUnanswered()]);
  return <Playground tenantName={config.name} suggestions={config.suggestedQuestions} initialUnanswered={unanswered} />;
}
