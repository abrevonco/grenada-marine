import type { ErrorCode } from "@abrevon/chatbot-contracts";

/** The only error type the engine throws on purpose. Adapters map `code` to a transport status. */
export class ChatbotError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "ChatbotError";
  }
}

export const HTTP_STATUS: Record<ErrorCode, number> = {
  unauthorized: 401,
  forbidden: 403,
  not_found: 404,
  invalid_request: 400,
  embedding_unavailable: 503,
  internal: 500,
};
