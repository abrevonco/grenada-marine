import { createChatbotEngine, OllamaEmbedder, type ChatbotEngine } from "@abrevon/chatbot-core";

/*
 * Server-only access to the knowledge assistant engine. The engine lives in
 * packages/chatbot-core and knows nothing about Next.js; this file only
 * wires it to environment configuration (see .env.example).
 *
 * Returns null when CHATBOT_DATABASE_URL is unset, so deployments without
 * the assistant's infrastructure keep working and the API answers 503.
 */

// One engine per module instance. Not cached on globalThis: after a hot
// reload that would keep serving the old engine code. Pools of engines left
// behind by a reload release their connections when idle.
let engine: ChatbotEngine | undefined;

export function getChatbotEngine(): ChatbotEngine | null {
  const databaseUrl = process.env.CHATBOT_DATABASE_URL;
  if (!databaseUrl) return null;
  engine ??= createChatbotEngine({
    databaseUrl,
    embedder: new OllamaEmbedder({
      baseUrl: process.env.OLLAMA_URL,
      model: process.env.CHATBOT_EMBEDDING_MODEL,
    }),
  });
  return engine;
}

/** The playground is a local development tool: off unless explicitly enabled. */
export function playgroundEnabled() {
  return process.env.CHATBOT_PLAYGROUND === "1" && !!process.env.CHATBOT_PLAYGROUND_KEY;
}

/**
 * The site's chat bubble: on when CHATBOT_WIDGET=1 and a chat-scope key is
 * configured. The key stays on the server; it can chat but not manage knowledge.
 */
export function assistantWidgetEnabled() {
  return process.env.CHATBOT_WIDGET === "1" && !!process.env.CHATBOT_WIDGET_KEY;
}
