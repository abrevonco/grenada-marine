import { and, asc, desc, eq, sql } from "drizzle-orm";
import type {
  Conversation,
  SendMessageRequest,
  SendMessageResponse,
} from "@abrevon/chatbot-contracts";
import type { Database } from "../infrastructure/database/client";
import { conversations, messages, unansweredQuestions } from "../infrastructure/database/schema";
import type { HybridRetriever } from "../infrastructure/retrieval/hybrid";
import { ChatbotError } from "../domain/errors";
import type { AnswerResult, AnswerStrategy, ConversationTurn } from "../domain/types";
import type { AnswerOutcome } from "@abrevon/chatbot-contracts";
import type { ScopeGuard } from "./scope-guard";
import { loadTenantConfig } from "./tenant-service";
import { resolveStrategy, type StrategyRegistry } from "./strategies/resolve";

const HISTORY_TURNS = 6;
/** Unanswered questions this similar are counted as the same question. */
const SAME_QUESTION_SIMILARITY = 0.9;

export class ChatService {
  constructor(
    private readonly database: Database,
    private readonly retriever: HybridRetriever,
    private readonly strategies: StrategyRegistry & { extractive: AnswerStrategy },
    private readonly scopeGuard: ScopeGuard,
    private readonly tenantId: string,
  ) {}

  async sendMessage(input: SendMessageRequest): Promise<SendMessageResponse> {
    const { config, conversationId, history } = await this.database.withTenant(this.tenantId, async (tx) => {
      const config = await loadTenantConfig(tx);
      let conversationId = input.conversationId;
      if (conversationId) {
        const [found] = await tx
          .select({ id: conversations.id })
          .from(conversations)
          .where(eq(conversations.id, conversationId))
          .limit(1);
        // An id this tenant does not own starts a fresh conversation rather than revealing anything.
        if (!found) conversationId = undefined;
      }
      if (!conversationId) {
        const [created] = await tx
          .insert(conversations)
          .values({ tenantId: this.tenantId, channel: input.channel ?? "api", visitorRef: input.visitorRef ?? null })
          .returning({ id: conversations.id });
        conversationId = created.id;
      }
      const recent = await tx
        .select({ role: messages.role, content: messages.content, searchQuery: messages.searchQuery })
        .from(messages)
        .where(eq(messages.conversationId, conversationId))
        .orderBy(desc(messages.createdAt))
        .limit(HISTORY_TURNS);
      return { config, conversationId, history: recent.reverse() as ConversationTurn[] };
    });

    const retrieval = await this.retriever.retrieve({
      tenantId: this.tenantId,
      question: input.message,
      history,
      config,
    });
    const strategy = resolveStrategy(config.plan, config.answerMode, this.strategies);
    let answer: AnswerResult;
    let outcome: AnswerOutcome;
    if (await this.scopeGuard.isOutOfScope(retrieval, config.offTopicExamples)) {
      // Unrelated to the business: say so instead of searching harder, and keep
      // it out of the owner's unanswered list.
      outcome = "out_of_scope";
      answer = {
        text: config.outOfScopeMessage,
        citations: [],
        related: [],
        confident: false,
        suggestions: config.suggestedQuestions.slice(0, 3),
      };
    } else {
      answer = await strategy.answer({
        question: input.message,
        searchQuery: retrieval.topicQuery,
        passages: retrieval.passages,
        confident: retrieval.confident,
        history,
        config,
      });
      outcome = answer.confident ? "answered" : "not_found";
    }

    const assistantId = await this.database.withTenant(this.tenantId, async (tx) => {
      await tx.insert(messages).values({
        tenantId: this.tenantId,
        conversationId,
        role: "user",
        content: input.message,
      });
      const [assistant] = await tx
        .insert(messages)
        .values({
          tenantId: this.tenantId,
          conversationId,
          role: "assistant",
          content: answer.text,
          searchQuery: retrieval.searchQuery,
          answerMode: strategy.mode,
          citations: answer.citations,
          confident: answer.confident,
          outcome,
        })
        .returning({ id: messages.id });

      if (outcome === "not_found") {
        const vector = JSON.stringify(retrieval.questionEmbedding);
        const [same] = await tx
          .select({ id: unansweredQuestions.id })
          .from(unansweredQuestions)
          .where(
            and(
              eq(unansweredQuestions.status, "open"),
              sql`1 - (${unansweredQuestions.embedding} <=> ${vector}::vector) >= ${SAME_QUESTION_SIMILARITY}`,
            ),
          )
          .orderBy(sql`${unansweredQuestions.embedding} <=> ${vector}::vector`)
          .limit(1);
        if (same) {
          await tx
            .update(unansweredQuestions)
            .set({ occurrences: sql`${unansweredQuestions.occurrences} + 1`, lastSeen: new Date() })
            .where(eq(unansweredQuestions.id, same.id));
        } else {
          await tx.insert(unansweredQuestions).values({
            tenantId: this.tenantId,
            sampleText: input.message,
            embedding: retrieval.questionEmbedding,
            status: "open",
          });
        }
      }
      return assistant.id;
    });

    return {
      conversationId,
      message: {
        id: assistantId,
        text: answer.text,
        citations: answer.citations,
        related: answer.related,
        confident: answer.confident,
        outcome,
        suggestions: answer.suggestions,
        answerMode: strategy.mode,
        searchQuery: retrieval.searchQuery,
      },
    };
  }

  async getConversation(id: string): Promise<Conversation> {
    return this.database.withTenant(this.tenantId, async (tx) => {
      const [conversation] = await tx.select().from(conversations).where(eq(conversations.id, id)).limit(1);
      if (!conversation) throw new ChatbotError("not_found", "Conversation not found");
      const rows = await tx
        .select()
        .from(messages)
        .where(eq(messages.conversationId, id))
        .orderBy(asc(messages.createdAt));
      return {
        id: conversation.id,
        channel: conversation.channel,
        createdAt: conversation.createdAt.toISOString(),
        messages: rows.map((m) => ({
          id: m.id,
          role: m.role,
          content: m.content,
          citations: m.citations,
          confident: m.confident,
          createdAt: m.createdAt.toISOString(),
        })),
      };
    });
  }
}
