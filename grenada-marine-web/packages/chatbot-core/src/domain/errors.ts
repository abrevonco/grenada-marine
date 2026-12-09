import type { ErrorCode } from "@abrevon/chatbot-contracts";

/**
 * The only error type the engine throws on purpose. Adapters (HTTP, server
 * actions, CLI) translate `code` into their own representation.
 */
export class ChatbotError extends Error {
  readonly code: ErrorCode;
  readonly details?: unknown;

  constructor(code: ErrorCode, message: string, details?: unknown) {
    super(message);
    this.name = "ChatbotError";
    this.code = code;
    this.details = details;
  }
}

export const notFound = (what: string) => new ChatbotError("not_found", `${what} not found.`);

/** Raised by LLM / embedding providers; carries what usage records need. */
export class ProviderError extends Error {
  readonly provider: string;
  readonly model: string;
  readonly code: string;
  readonly retryable: boolean;

  constructor(opts: { provider: string; model: string; code: string; message: string; retryable?: boolean }) {
    super(opts.message);
    this.name = "ProviderError";
    this.provider = opts.provider;
    this.model = opts.model;
    this.code = opts.code;
    this.retryable = opts.retryable ?? false;
  }
}
