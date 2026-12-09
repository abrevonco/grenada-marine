"use server";

import type { SendMessageResponse, UnansweredQuestion } from "@abrevon/chatbot-contracts";
import { ChatbotError } from "@abrevon/chatbot-core";
import { getChatbotEngine, playgroundEnabled } from "@/lib/chatbot";

/*
 * Server actions behind the local playground. The admin key stays on the
 * server; the browser never sees it or a tenant id.
 */

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

async function playgroundSession() {
  const engine = getChatbotEngine();
  if (!playgroundEnabled() || !engine) throw new ChatbotError("forbidden", "The playground is disabled");
  return engine.connect(process.env.CHATBOT_PLAYGROUND_KEY);
}

async function run<T>(fn: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (error) {
    if (error instanceof ChatbotError) return { ok: false, error: error.message };
    console.error(error);
    return { ok: false, error: "Something went wrong" };
  }
}

export async function askPlayground(message: string, conversationId?: string): Promise<Result<SendMessageResponse>> {
  return run(async () =>
    (await playgroundSession()).sendMessage({ message, conversationId, channel: "playground" }),
  );
}

export async function listPlaygroundUnanswered(): Promise<Result<UnansweredQuestion[]>> {
  return run(async () => (await playgroundSession()).listUnanswered());
}

export async function dismissPlaygroundUnanswered(id: string): Promise<Result<UnansweredQuestion>> {
  return run(async () => (await playgroundSession()).dismissUnanswered(id));
}
