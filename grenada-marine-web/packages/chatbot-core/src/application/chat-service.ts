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
import type { AnswerStrategy, ConversationTurn } from "../domain/types";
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
        .select({ role: messages.role, content: messages.content })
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
    const answer = await strategy.answer({
      question: input.message,
      passages: retrieval.passages,
      confident: retrieval.confident,
      history,
      config,
    });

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
        })
        .returning({ id: messages.id });

      if (!answer.confident) {
        const vector = JSON.stringify(retrieval.queryEmbedding);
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
            embedding: retrieval.queryEmbedding,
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
