import { PlaygroundRequest, SendMessageRequest, type AnswerMode } from "@abrevon/chatbot-contracts";
import { decideAnswerMode, effectiveLimits, type ModeDecision } from "../billing/entitlements";
import type { UsageService } from "../billing/usage-service";
import { ChatbotError, notFound, ProviderError } from "../domain/errors";
import type { LLMProvider } from "../domain/ports";
import type { ChatMessage, Conversation, ConversationTurn, TenantContext, TokenUsage } from "../domain/types";
import type { Database } from "../infrastructure/database/database";
import * as conv from "../infrastructure/database/conversation-repository";
import { insertUsageEvent, type UsageEventInput } from "../infrastructure/database/usage-repository";
import type { RetrievalResult, RetrievalService } from "../retrieval/retrieval-service";
import { ScopeGuard } from "../retrieval/scope-guard";
import { hashSecret, randomToken, requireAdmin, safeEqual } from "../tenants/tenant-service";
import type { AnswerResult } from "./strategies/answer-strategy";
import { ExtractiveAnswerStrategy } from "./strategies/extractive-strategy";
import { LLMAnswerStrategy } from "./strategies/llm-strategy";

/** Similarity above which two unanswered questions count as the same question. */
const UNANSWERED_MERGE_SIMILARITY = 0.9;

export type SendInput = {
  message: string;
  conversationId?: string;
  /** Required by visitors to continue a conversation they started. */
  conversationToken?: string;
  channel: Conversation["channel"];
  /** Raw client identifier (e.g. IP) for per-visitor rate limiting; hashed before use. */
  visitorKey?: string | null;
  /** Playground only: preview a mode (still subject to entitlements). */
  requestedMode?: AnswerMode;
};

export type SendResult = {
  conversation: { id: string; token?: string };
  message: ChatMessage;
  suggestions: string[];
  debug: {
    decision: ModeDecision;
    retrieval: RetrievalResult;
    usage: TokenUsage | null;
    fallbackReason: string | null;
    timings: { retrievalMs: number; answerMs: number; totalMs: number };
  };
};

export class ChatService {
  private readonly extractive = new ExtractiveAnswerStrategy();
  private readonly llm = new LLMAnswerStrategy();
  private readonly scopeGuard: ScopeGuard;

  constructor(
    private readonly db: Database,
    private readonly retrieval: RetrievalService,
    private readonly usage: UsageService,
    private readonly llmProviders: Map<string, LLMProvider>,
  ) {
    this.scopeGuard = new ScopeGuard(retrieval.embeddingProvider);
  }

  /** Visitor entry point: validated against the public contract. */
  sendVisitorMessage(ctx: TenantContext, body: unknown, meta: { conversationToken?: string; visitorKey?: string | null; channel?: "widget" | "api" }) {
    const parsed = SendMessageRequest.safeParse(body);
    if (!parsed.success) throw new ChatbotError("bad_request", "Invalid message.", parsed.error.issues);
    return this.send(ctx, { ...parsed.data, ...meta, channel: meta.channel ?? "widget" });
  }

  /** Admin playground: same pipeline, optional mode preview, full debug output. */
  playground(ctx: TenantContext, body: unknown) {
    requireAdmin(ctx);
    const parsed = PlaygroundRequest.safeParse(body);
    if (!parsed.success) throw new ChatbotError("bad_request", "Invalid message.", parsed.error.issues);
    return this.send(ctx, { message: parsed.data.message, conversationId: parsed.data.conversationId, requestedMode: parsed.data.mode, channel: "playground" });
  }

  async send(ctx: TenantContext, input: SendInput): Promise<SendResult> {
    const started = performance.now();
    const tenant = ctx.tenant;
    const config = tenant.config;
    const question = input.message.trim();
    const visitorHash = input.visitorKey ? hashSecret(`${tenant.id}:${input.visitorKey}`).slice(0, 32) : null;
    const isAdmin = ctx.actor !== "visitor";

    await this.usage.checkRate(ctx, visitorHash);

    // Load or create the conversation and check limits in one transaction.
    const prepared = await this.db.withTenant(tenant.id, async (sql) => {
      const totals = await this.usage.totals(sql, tenant.id);
      const limits = effectiveLimits(tenant.plan, config);
      if (totals.messages >= limits.monthlyMessageLimit) {
        await insertUsageEvent(sql, tenant.id, { kind: "message", status: "blocked", errorCode: "monthly_message_limit" });
        return { blocked: true as const };
      }
      let conversation: Conversation;
      let token: string | undefined;
      let history: ChatMessage[] = [];
      if (input.conversationId) {
        const existing = await conv.getConversation(sql, tenant.id, input.conversationId);
        const tokenOk = existing && (isAdmin || (input.conversationToken && safeEqual(existing.tokenHash, hashSecret(input.conversationToken))));
        if (!existing || !tokenOk) throw notFound("Conversation");
        conversation = existing;
        history = await conv.listMessages(sql, tenant.id, existing.id, 12);
      } else {
        token = randomToken(24);
        conversation = await conv.insertConversation(sql, tenant.id, { tokenHash: hashSecret(token), channel: input.channel, visitorHash });
      }
      return { blocked: false as const, totals, conversation, token, history };
    });
    if (prepared.blocked) {
      throw new ChatbotError("quota_exceeded", "This assistant has reached its monthly limit. Please contact the business directly.");
    }
    const { conversation, token, history, totals } = prepared;
    const turns: ConversationTurn[] = history.map((m) => ({ role: m.role, content: m.content }));

    // 1–6: retrieval (shared by both tiers).
    const r0 = performance.now();
    const retrieval = await this.retrieval.retrieve(tenant.id, {
      question,
      history: turns,
      config,
    });
    // Unrelated to the business ("weather tomorrow?"): decline instead of searching harder,
    // and keep it out of the owner's unanswered list.
    const outOfScope = await this.scopeGuard.isOutOfScope(retrieval, config.scope.offTopicExamples);
    const retrievalMs = performance.now() - r0;

    // Strategy selection: server-side configuration and entitlements only.
    const decision = decideAnswerMode({
      plan: tenant.plan,
      config,
      requested: input.channel === "playground" ? input.requestedMode : undefined,
      availableProviders: [...this.llmProviders.values()],
      tokensUsedThisMonth: totals.input_tokens + totals.output_tokens,
    });

    const a0 = performance.now();
    const usageEvents: UsageEventInput[] = [];
    let result: AnswerResult;
    let fallbackReason: string | null = decision.reason;
    let effectiveMode: AnswerMode = decision.mode;
    const base = { tenantName: tenant.name, question, retrieval, history: turns, config };

    if (outOfScope) {
      effectiveMode = "extractive";
      fallbackReason = "out_of_scope";
      result = {
        content: config.scope.outOfScopeMessage,
        answered: false,
        confidence: "none",
        sources: [],
        usage: null,
        unansweredReason: null,
      };
    } else if (decision.mode === "llm") {
      const provider = this.llmProviders.get(decision.provider!)!;
      const limits = effectiveLimits(tenant.plan, config);
      const callStarted = performance.now();
      try {
        result = await this.llm.answer({ ...base, llm: { provider, model: decision.model!, maxOutputTokens: limits.maxOutputTokens } });
        if (result.usage) {
          usageEvents.push({
            kind: "llm",
            provider: result.usage.provider,
            model: result.usage.model,
            inputTokens: result.usage.inputTokens,
            outputTokens: result.usage.outputTokens,
            status: "ok",
            latencyMs: performance.now() - callStarted,
          });
        }
      } catch (err) {
        if (!(err instanceof ProviderError)) throw err;
        // Degrade gracefully: the visitor still gets a sourced extractive answer.
        const spent = (err as ProviderError & { usage?: TokenUsage }).usage;
        usageEvents.push({
          kind: "llm",
          provider: err.provider,
          model: spent?.model ?? err.model,
          inputTokens: spent?.inputTokens,
          outputTokens: spent?.outputTokens,
          status: "error",
          errorCode: err.code,
          errorMessage: err.message,
          latencyMs: performance.now() - callStarted,
        });
        fallbackReason = `AI answer unavailable (${err.code}); showing the matching passage instead.`;
        effectiveMode = "extractive";
        result = await this.extractive.answer(base);
      }
    } else {
      result = await this.extractive.answer(base);
    }
    const answerMs = performance.now() - a0;

    const saved = await this.db.withTenant(tenant.id, async (sql) => {
      const userMessage = await conv.insertMessage(sql, tenant.id, {
        conversationId: conversation.id,
        role: "user",
        content: question,
        mode: null,
        answered: null,
        confidence: null,
        sources: [],
      });
      const assistantMessage = await conv.insertMessage(sql, tenant.id, {
        conversationId: conversation.id,
        role: "assistant",
        content: result.content,
        mode: effectiveMode,
        answered: result.answered,
        confidence: result.confidence,
        sources: result.sources,
      });
      for (const e of usageEvents) await insertUsageEvent(sql, tenant.id, { ...e, conversationId: conversation.id, messageId: assistantMessage.id });
      await insertUsageEvent(sql, tenant.id, {
        kind: "message",
        conversationId: conversation.id,
        messageId: assistantMessage.id,
        mode: effectiveMode,
        // Off-topic questions are not a gap in the knowledge: null keeps them out of "couldn't answer".
        answered: outOfScope ? null : result.answered,
        status: "ok",
        latencyMs: performance.now() - started,
      });
      if (!result.answered && !outOfScope && input.channel !== "playground") {
        await conv.recordUnanswered(sql, tenant.id, {
          question,
          reason: result.unansweredReason ?? "no_match",
          embedding: retrieval.queryEmbedding,
          model: this.retrieval.embeddingModel,
          conversationId: conversation.id,
          mergeSimilarity: UNANSWERED_MERGE_SIMILARITY,
        });
      }
      return { userMessage, assistantMessage };
    });

    return {
      conversation: { id: conversation.id, ...(token ? { token } : {}) },
      message: saved.assistantMessage,
      suggestions: this.suggestions(question, retrieval, result, config.assistant.suggestedQuestions),
      debug: {
        decision: { ...decision, mode: effectiveMode },
        retrieval,
        usage: result.usage,
        fallbackReason,
        timings: { retrievalMs: round(retrievalMs), answerMs: round(answerMs), totalMs: round(performance.now() - started) },
      },
    };
  }

  /** Related FAQ questions from the matched knowledge; starter questions otherwise. */
  private suggestions(question: string, retrieval: RetrievalResult, result: AnswerResult, starters: string[]): string[] {
    const asked = conv.normalizeQuestion(question);
    const out: string[] = [];
    for (const p of retrieval.candidates) {
      if (p.kind !== "faq" || p.score < retrieval.thresholds.minSimilarity * 0.8) continue;
      if (result.sources[0]?.entryId === p.entryId) continue;
      if (conv.normalizeQuestion(p.title) === asked || out.includes(p.title)) continue;
      out.push(p.title);
      if (out.length === 3) break;
    }
    if (out.length === 0 && !result.answered) {
      return starters.filter((s) => conv.normalizeQuestion(s) !== asked).slice(0, 3);
    }
    return out;
  }

  async history(ctx: TenantContext, conversationId: string, conversationToken?: string) {
    return this.db.withTenant(ctx.tenant.id, async (sql) => {
      const c = await conv.getConversation(sql, ctx.tenant.id, conversationId);
      const ok = c && (ctx.actor !== "visitor" || (conversationToken && safeEqual(c.tokenHash, hashSecret(conversationToken))));
      if (!c || !ok) throw notFound("Conversation");
      return conv.listMessages(sql, ctx.tenant.id, c.id);
    });
  }
}

const round = (n: number) => Math.round(n * 10) / 10;
