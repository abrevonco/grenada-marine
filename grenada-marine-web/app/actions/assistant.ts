"use server";

import { ChatbotError } from "@abrevon/chatbot-core";
import { headers } from "next/headers";
import { assistantWidgetEnabled, getChatbotEngine } from "@/lib/chatbot/engine";
import { SITE_TENANT_SLUG } from "@/lib/chatbot/site-knowledge";

/*
 * Server actions behind the site's chat bubble. They talk to the engine
 * in-process as an anonymous visitor of the Grenada Marine tenant: the browser
 * never sees a key or a tenant id, and a visitor can only continue a
 * conversation it holds the token for. Rate limits and plan quotas are the
 * engine's own.
 */

export type AssistantOutcome = "answered" | "not_found" | "out_of_scope";

export type AssistantReply = {
  conversationId: string;
  /** Needed to continue the conversation; kept in the visitor's browser session. */
  conversationToken?: string;
  text: string;
  outcome: AssistantOutcome;
  sources: { title: string; url: string | null }[];
  suggestions: string[];
};

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

async function visitor() {
  if (!assistantWidgetEnabled()) throw new ChatbotError("forbidden", "The assistant is not available.");
  const engine = await getChatbotEngine();
  const system = await engine.tenants.systemContext(SITE_TENANT_SLUG);
  return { engine, ctx: { tenant: system.tenant, actor: "visitor" as const } };
}

async function run<T>(fn: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (error) {
    if (error instanceof ChatbotError) {
      if (error.code === "bad_request") return { ok: false, error: "Please keep questions under 1,000 characters." };
      if (error.code === "rate_limited") {
        return { ok: false, error: "That's a lot of questions at once — please wait a minute and try again." };
      }
      if (error.code === "quota_exceeded") return { ok: false, error: error.message };
    }
    console.error(error);
    return { ok: false, error: "Sorry — the assistant isn't available right now. Please try again shortly." };
  }
}

export type AssistantProfile = { name: string; suggestions: string[] };

/** What the chat window shows before the first question: the assistant's name and starter questions. */
export async function getAssistantProfile(): Promise<Result<AssistantProfile>> {
  return run(async () => {
    const { assistant } = (await visitor()).ctx.tenant.config;
    return { name: assistant.name, suggestions: assistant.suggestedQuestions };
  });
}

export async function askAssistant(
  message: string,
  conversation?: { id: string; token?: string },
): Promise<Result<AssistantReply>> {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "local";
  return run(async () => {
    const { engine, ctx } = await visitor();
    const result = await engine.chat.sendVisitorMessage(
      ctx,
      { message, conversationId: conversation?.id },
      { conversationToken: conversation?.token, visitorKey: ip, channel: "widget" },
    );
    const reply = result.message;
    const outcome: AssistantOutcome = reply.answered
      ? "answered"
      : result.debug.fallbackReason === "out_of_scope"
        ? "out_of_scope"
        : "not_found";
    return {
      conversationId: result.conversation.id,
      conversationToken: result.conversation.token,
      text: reply.content,
      outcome,
      sources: reply.sources.map((s) => ({ title: s.title, url: s.url })),
      suggestions: result.suggestions,
    };
  });
}
