"use server";

import { ChatbotError } from "@abrevon/chatbot-core";
import type { AnswerOutcome } from "@abrevon/chatbot-contracts";
import { headers } from "next/headers";
import { assistantWidgetEnabled, getChatbotEngine } from "@/lib/chatbot";
import { createRateLimiter } from "@/lib/rate-limit";

/*
 * Server actions behind the site's chat bubble. They use a chat-scope key
 * from the server environment: the browser never sees a key or a tenant
 * id, and the key cannot read or change knowledge.
 */

export type AssistantReply = {
  conversationId: string;
  text: string;
  outcome: AnswerOutcome;
  sources: { title: string; url: string | null }[];
  suggestions: string[];
};

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

const allow = createRateLimiter({ limit: 20, windowMs: 60_000 });

async function session() {
  const engine = getChatbotEngine();
  if (!assistantWidgetEnabled() || !engine) throw new ChatbotError("forbidden", "The assistant is not available");
  return engine.connect(process.env.CHATBOT_WIDGET_KEY);
}

async function run<T>(fn: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (error) {
    if (error instanceof ChatbotError && error.code === "invalid_request") {
      return { ok: false, error: "Please keep questions under 1,000 characters." };
    }
    console.error(error);
    return { ok: false, error: "Sorry — the assistant isn't available right now. Please try again shortly." };
  }
}

export async function getAssistantSuggestions(): Promise<Result<string[]>> {
  return run(async () => (await (await session()).publicConfig()).suggestedQuestions);
}

export async function askAssistant(
  message: string,
  conversationId?: string,
  visitorRef?: string,
): Promise<Result<AssistantReply>> {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "local";
  if (!allow(ip)) {
    return { ok: false, error: "That's a lot of questions at once — please wait a minute and try again." };
  }
  return run(async () => {
    const { conversationId: id, message: reply } = await (await session()).sendMessage({
      message,
      conversationId,
      visitorRef,
      channel: "widget",
    });
    return {
      conversationId: id,
      text: reply.text,
      outcome: reply.outcome,
      sources: reply.citations.map((c) => ({ title: c.title, url: c.url })),
      suggestions: reply.suggestions,
    };
  });
}
