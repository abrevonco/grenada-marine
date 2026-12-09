import type { LLMProvider, LLMResponse } from "../../domain/ports";
import { postJson } from "../http-client";

const finish = (reason: string | null | undefined): LLMResponse["finishReason"] =>
  reason === "stop" || reason === "end_turn" || reason === "stop_sequence"
    ? "stop"
    : reason === "length" || reason === "max_tokens"
      ? "length"
      : "other";

/** Local models served by Ollama (https://ollama.com). No credentials. */
export function createOllamaLLM(opts: { baseUrl: string; defaultModel: string; timeoutMs?: number }): LLMProvider {
  return {
    id: "ollama",
    label: "Ollama (local)",
    defaultModel: opts.defaultModel,
    local: true,
    async generate(req) {
      const res = await postJson<{
        message?: { content?: string };
        prompt_eval_count?: number;
        eval_count?: number;
        done_reason?: string;
        model?: string;
      }>({
        provider: "ollama",
        model: req.model,
        url: `${opts.baseUrl.replace(/\/$/, "")}/api/chat`,
        body: {
          model: req.model,
          stream: false,
          messages: [{ role: "system", content: req.system }, ...req.messages],
          options: { num_predict: req.maxOutputTokens, temperature: req.temperature },
        },
        timeoutMs: opts.timeoutMs ?? 180_000,
        signal: req.signal,
      });
      return {
        text: res.message?.content ?? "",
        model: res.model ?? req.model,
        inputTokens: res.prompt_eval_count ?? 0,
        outputTokens: res.eval_count ?? 0,
        finishReason: finish(res.done_reason),
      };
    },
  };
}

/**
 * Any OpenAI-compatible Chat Completions API: OpenAI, Azure-style gateways,
 * Groq, Together, OpenRouter, vLLM, LM Studio…
 */
export function createOpenAICompatibleLLM(opts: {
  id?: string;
  label?: string;
  baseUrl: string;
  apiKey: string;
  defaultModel: string;
  local?: boolean;
  timeoutMs?: number;
}): LLMProvider {
  const official = /(^|\.)openai\.com$/.test(new URL(opts.baseUrl).hostname);
  const id = opts.id ?? "openai";
  return {
    id,
    label: opts.label ?? "OpenAI-compatible",
    defaultModel: opts.defaultModel,
    local: opts.local ?? false,
    async generate(req) {
      const res = await postJson<{
        model?: string;
        choices?: { message?: { content?: string | null }; finish_reason?: string }[];
        usage?: { prompt_tokens?: number; completion_tokens?: number };
      }>({
        provider: id,
        model: req.model,
        url: `${opts.baseUrl.replace(/\/$/, "")}/chat/completions`,
        headers: opts.apiKey ? { authorization: `Bearer ${opts.apiKey}` } : {},
        body: {
          model: req.model,
          messages: [{ role: official ? "developer" : "system", content: req.system }, ...req.messages],
          // OpenAI's current models take max_completion_tokens and only the
          // default temperature; other compatible servers use the classic names.
          ...(official
            ? { max_completion_tokens: req.maxOutputTokens }
            : { max_tokens: req.maxOutputTokens, temperature: req.temperature }),
        },
        timeoutMs: opts.timeoutMs ?? 60_000,
        signal: req.signal,
      });
      const choice = res.choices?.[0];
      return {
        text: choice?.message?.content ?? "",
        model: res.model ?? req.model,
        inputTokens: res.usage?.prompt_tokens ?? 0,
        outputTokens: res.usage?.completion_tokens ?? 0,
        finishReason: finish(choice?.finish_reason),
      };
    },
  };
}

/** Anthropic Messages API. */
export function createAnthropicLLM(opts: { apiKey: string; defaultModel: string; baseUrl?: string; timeoutMs?: number }): LLMProvider {
  return {
    id: "anthropic",
    label: "Anthropic",
    defaultModel: opts.defaultModel,
    local: false,
    async generate(req) {
      const res = await postJson<{
        model?: string;
        content?: { type: string; text?: string }[];
        stop_reason?: string;
        usage?: { input_tokens?: number; output_tokens?: number };
      }>({
        provider: "anthropic",
        model: req.model,
        url: `${(opts.baseUrl ?? "https://api.anthropic.com").replace(/\/$/, "")}/v1/messages`,
        headers: { "x-api-key": opts.apiKey, "anthropic-version": "2023-06-01" },
        body: {
          model: req.model,
          max_tokens: req.maxOutputTokens,
          system: req.system,
          messages: req.messages.filter((m) => m.role !== "system"),
          temperature: req.temperature,
        },
        timeoutMs: opts.timeoutMs ?? 60_000,
        signal: req.signal,
      });
      return {
        text: (res.content ?? []).filter((b) => b.type === "text").map((b) => b.text ?? "").join(""),
        model: res.model ?? req.model,
        inputTokens: res.usage?.input_tokens ?? 0,
        outputTokens: res.usage?.output_tokens ?? 0,
        finishReason: finish(res.stop_reason),
      };
    },
  };
}
