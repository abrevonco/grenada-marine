import "server-only";
import { createEngineFromEnv } from "@abrevon/chatbot-core";
import { createChatbotHttpHandler } from "@abrevon/chatbot-core/http";

/*
 * One engine per server process. Cached on globalThis so `next dev` hot
 * reloads reuse the same database connection (PGlite in particular must not
 * be opened twice).
 */
type Engine = Awaited<ReturnType<typeof createEngineFromEnv>>;
const g = globalThis as typeof globalThis & {
  __chatbotEngine?: Promise<Engine>;
  __chatbotHandler?: Promise<(req: Request) => Promise<Response>>;
};

export function getChatbotEngine(): Promise<Engine> {
  g.__chatbotEngine ??= createEngineFromEnv(process.env).catch((err) => {
    g.__chatbotEngine = undefined;
    throw err;
  });
  return g.__chatbotEngine;
}

export const CHATBOT_BASE_PATH = "/api/chatbot";

/** The framework-independent v1 HTTP handler, mounted by app/api/chatbot. */
export function getChatbotHandler() {
  g.__chatbotHandler ??= getChatbotEngine()
    .then((engine) =>
      createChatbotHttpHandler(engine, {
        basePath: CHATBOT_BASE_PATH,
        onError: (err, req) => console.error(`[chatbot] ${req.method} ${new URL(req.url).pathname}`, err),
      }),
    )
    .catch((err) => {
      g.__chatbotHandler = undefined;
      throw err;
    });
  return g.__chatbotHandler;
}

/**
 * The site's own chat bubble. It runs in-process (server actions), so no key
 * reaches the browser. Off when CHATBOT_WIDGET=0; the tenant must exist
 * (`pnpm chatbot setup`).
 */
export function assistantWidgetEnabled() {
  return process.env.CHATBOT_WIDGET !== "0";
}
