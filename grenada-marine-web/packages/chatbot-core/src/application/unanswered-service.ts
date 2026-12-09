import { desc, eq } from "drizzle-orm";
import type { ListUnansweredQuery, UnansweredQuestion } from "@abrevon/chatbot-contracts";
import type { Database, TenantTx } from "../infrastructure/database/client";
import { knowledgeEntries, unansweredQuestions } from "../infrastructure/database/schema";
import { ChatbotError } from "../domain/errors";

type Row = typeof unansweredQuestions.$inferSelect;

/** Questions the assistant could not answer confidently, grouped by similarity, for owners to triage. */
export class UnansweredService {
  constructor(
    private readonly database: Database,
    private readonly tenantId: string,
  ) {}

  list(query: ListUnansweredQuery = {}): Promise<UnansweredQuestion[]> {
    return this.database.withTenant(this.tenantId, async (tx) => {
      const rows = await tx
        .select()
        .from(unansweredQuestions)
        .where(eq(unansweredQuestions.status, query.status ?? "open"))
        .orderBy(desc(unansweredQuestions.occurrences), desc(unansweredQuestions.lastSeen));
      return rows.map(toDto);
    });
  }

  /** Marks the question as answered by a knowledge entry (which must belong to this tenant). */
  resolve(id: string, entryId: string): Promise<UnansweredQuestion> {
    return this.database.withTenant(this.tenantId, async (tx) => {
      const [entry] = await tx
        .select({ id: knowledgeEntries.id })
        .from(knowledgeEntries)
        .where(eq(knowledgeEntries.id, entryId))
        .limit(1);
      if (!entry) throw new ChatbotError("not_found", "Knowledge entry not found");
      return setStatus(tx, id, { status: "resolved", resolvedEntryId: entryId });
    });
  }

  dismiss(id: string): Promise<UnansweredQuestion> {
    return this.database.withTenant(this.tenantId, (tx) => setStatus(tx, id, { status: "dismissed" }));
  }
}

async function setStatus(tx: TenantTx, id: string, values: Partial<Row>) {
  const [row] = await tx.update(unansweredQuestions).set(values).where(eq(unansweredQuestions.id, id)).returning();
  if (!row) throw new ChatbotError("not_found", "Unanswered question not found");
  return toDto(row);
}

function toDto(row: Row): UnansweredQuestion {
  return {
    id: row.id,
    sampleText: row.sampleText,
    occurrences: row.occurrences,
    firstSeen: row.firstSeen.toISOString(),
    lastSeen: row.lastSeen.toISOString(),
    status: row.status,
    resolvedEntryId: row.resolvedEntryId,
  };
}
