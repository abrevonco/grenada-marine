import { getChatbotHandler } from "@/lib/chatbot/engine";

/*
 * Thin adapter: all chatbot routes (API v1, see packages/chatbot-contracts)
 * are served by the engine's standard Request → Response handler. Moving the
 * API to a standalone service means mounting the same handler elsewhere.
 */
async function handle(request: Request): Promise<Response> {
  let handler: (req: Request) => Promise<Response>;
  try {
    handler = await getChatbotHandler();
  } catch (err) {
    console.error("[chatbot] engine failed to start", err);
    return Response.json(
      { error: { code: "unavailable", message: "The assistant is temporarily unavailable." } },
      { status: 503, headers: { "cache-control": "no-store" } },
    );
  }
  return handler(request);
}

export { handle as GET, handle as POST, handle as PATCH, handle as DELETE, handle as OPTIONS };
