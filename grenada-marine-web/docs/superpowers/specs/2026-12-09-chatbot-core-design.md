# AI Knowledge Assistant — Sub-project 1: Core engine + Free tier

Status: approved 2026-12-09. Source requirements: "AI Knowledge Assistant" brief.

## Decomposition

The brief is split into five sub-projects, each with its own spec → plan → build cycle:

| # | Sub-project | Brief scope items |
|---|---|---|
| **1** | **Core engine + Free tier** (this spec) | 1–6 |
| 2 | Document + website ingestion | 3 (rest) |
| 3 | Paid tier: `LLMAnswerStrategy`, providers (Ollama ↔ hosted), entitlements, token usage, limits, rate limiting | 7, 8, 10 |
| 4 | Admin UI + owner login | management screens |
| 5 | Website chat widget | 9 |

## Goals of sub-project 1

- Locally runnable, credential-free chatbot over the Grenada Marine knowledge base.
- Multi-tenant from day one, isolated in the app layer **and** with Postgres RLS.
- Engine in a reusable TypeScript package with no Next.js dependency.
- Versioned HTTP API (`/api/chatbot/v1`) as a thin adapter.
- Free (extractive) answering with source attribution; unanswered-question log.
- Dev playground page.

Out of scope: PDF/website ingestion, LLM answering, usage/billing, admin UI, widget, rate limiting, human login.

## Layout

```
grenada-marine-web/
  packages/
    chatbot-contracts/   zod schemas + inferred types for /v1 (DTOs, error codes). Only depends on zod.
    chatbot-core/
      src/domain/          entities, ports (Embedder, repos, Retriever, AnswerStrategy)
      src/application/     use-cases, Chunker, ExtractiveAnswerStrategy, strategy resolution
      src/infrastructure/  database (Drizzle schema + SQL migrations, withTenant), embeddings
                           (OllamaEmbedder, FakeEmbedder), retrieval (HybridRetriever)
      src/index.ts         createChatbotEngine(config)
      test/                vitest unit + integration
  app/api/chatbot/v1/…     Next route handlers: auth key → tenant → engine → contract DTO
  app/playground/          dev-only page (404 unless CHATBOT_PLAYGROUND=1)
  lib/chatbot.ts           engine singleton for the Next app
  infra/docker-compose.yml pgvector/pgvector:pg17 on host port 5433 (+ optional ollama service)
  scripts/chatbot-seed.ts  tenant + keys + knowledge generated from content/*.ts
```

Rules: `chatbot-core` must not import `next`, `react`, `@/…` app code or `content/`. Enforced by ESLint
`no-restricted-imports`. The seed script is the only bridge from site content to the engine.
Embedding runs in-request on publish/update (small corpus); no job queue.

## Data layer

Drizzle ORM + `postgres` (postgres.js) driver + pgvector. Migrations are SQL files applied by a small
migrator script in order and recorded in `chatbot_migrations`. RLS, roles and functions live in SQL.

### Tables

| Table | Key columns |
|---|---|
| `tenants` | id, slug, name, plan (`free`\|`paid`), created_at |
| `api_keys` | id, tenant_id, scope (`admin`\|`chat`), key_hash (sha256 hex), prefix, allowed_origins text[], revoked_at, last_used_at |
| `tenant_config` | tenant_id PK, answer_mode, min_score, floor_score, top_k, suggested_questions text[], fallback_message, contact_email, contact_phone |
| `knowledge_entries` | id, tenant_id, kind (`manual`\|`qa`\|`policy`\|`structured`), title, content, question, category, source, url, status (`draft`\|`published`\|`archived`), content_hash, created_at, updated_at |
| `knowledge_chunks` | id, tenant_id, entry_id, ord, text, embedding vector(768), embedding_model, tsv tsvector (generated), created_at |
| `conversations` | id, tenant_id, channel (`playground`\|`api`\|`widget`), visitor_ref, created_at |
| `messages` | id, tenant_id, conversation_id, role, content, search_query, answer_mode, citations jsonb, confident, created_at |
| `unanswered_questions` | id, tenant_id, sample_text, embedding vector(768), occurrences, first_seen, last_seen, status (`open`\|`resolved`\|`dismissed`), resolved_entry_id |

Indexes: HNSW (`vector_cosine_ops`) on chunk embedding, GIN on `tsv`, `(tenant_id, status)` on entries.
Kinds `document` and `web` are added by sub-project 2 without schema change to chunks.

### Indexing lifecycle

Chunks exist only for `published` entries. Publish, or update while published → re-chunk + embed
(skipped when `content_hash` and model are unchanged). Unpublish/archive/delete → chunks removed.

### Tenant isolation

1. App layer: every repository call runs inside `withTenant(tenantId, tx => …)`. Tenant id comes only
   from a resolved API key; request bodies never carry it.
2. DB layer: roles `chatbot_owner` (migrations, table owner) and `chatbot_app` (runtime, no
   `BYPASSRLS`, not owner). Every tenant table has `ENABLE` + `FORCE ROW LEVEL SECURITY` and a policy
   `tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid` for USING and WITH CHECK.
   `withTenant` sets it via `set_config('app.tenant_id', $1, true)` (transaction-local, pool-safe).
   No setting → zero rows.
3. Composite FKs `(tenant_id, x_id) → parent(tenant_id, id)` so rows cannot reference another
   tenant's parent.
4. Key lookup: `chatbot_app` has no SELECT on `api_keys`; `SECURITY DEFINER` function
   `resolve_api_key(hash)` returns tenant_id, scope, allowed_origins for a non-revoked key.

### Embeddings

`nomic-embed-text` via Ollama `/api/embed`, 768 dims, `search_document:` / `search_query:` prefixes.
`embedding_model` stored per chunk; model change = `reindex` admin call. Dimension is per deployment.
`FakeEmbedder` (deterministic hashed bag-of-words) for unit tests.

## Retrieval (shared by both tiers)

`HybridRetriever.retrieve({ query, history }) → RetrievalResult`

1. Follow-up handling: question with < 6 words or opening with an anaphor ("it", "that", "they",
   "this", "those", "and", "what about", "how much", …) is prefixed with the previous user question.
   The search query is stored on the message.
2. Embed query.
3. In one tenant transaction: pgvector cosine top 20 and `websearch_to_tsquery('english', …)` top 20
   (OR-ed terms so partial matches score).
4. Reciprocal-rank fusion, k = 60; cosine similarity kept per hit.
5. Confidence: best cosine ≥ `min_score` (default 0.68), or a full-text hit covering ≥ 60% of key terms with cosine ≥
   `floor_score` (default 0.50). Defaults are checked against the eval fixture.
6. At most 2 chunks per entry; return `top_k` (default 5) passages with entry metadata and scores.

## Answer generation

```ts
interface AnswerStrategy {
  readonly mode: "extractive" | "llm";
  answer(input: {
    question: string;
    passages: RetrievedPassage[];
    confident: boolean;
    history: ConversationTurn[];
    config: TenantConfig;
  }): Promise<AnswerResult>;
}
type AnswerResult = { text: string; citations: Citation[]; confident: boolean; suggestions: string[]; usage?: TokenUsage };
```

`resolveStrategy(plan, answerMode, registry)` runs server-side. Only `extractive` is registered in this
sub-project; a `paid` tenant asking for `llm` without a registered provider falls back to extractive.

**ExtractiveAnswerStrategy** never paraphrases:
- Top passage is a `qa` entry and confident → its stored answer verbatim.
- Otherwise: split the top 1–2 passages into sentences, score by stemmed-token overlap with the query,
  return the best contiguous window of up to 3 sentences, verbatim, introduced by
  "From **{title}**:". Citations for the passages used; other confident passages listed as related.
- Not confident → tenant `fallback_message` + contact details + suggestions. Nothing guessed.

Suggestions: tenant `suggested_questions` for an empty conversation; otherwise the `question` of
other `qa` entries among the retrieved passages, then tenant defaults.

## Conversations and unanswered questions

Client sends `conversationId` (optional) and `visitorRef` (opaque). A conversation id that does not
exist for the tenant starts a new conversation. Last 6 turns are loaded as history.

Non-confident turn → its query embedding is compared with open unanswered items (cosine ≥ 0.90 →
`occurrences += 1`, `last_seen = now`), else a new row. Admin can list (by occurrences), resolve
(link entry) and dismiss.

## API contract `/api/chatbot/v1`

Auth: `Authorization: Bearer abv_sk_…` (admin scope) or `abv_pk_…` (chat scope; `Origin` must be in
`allowed_origins` when the list is non-empty). Admin keys may also call chat endpoints.

| Method & path | Scope | Purpose |
|---|---|---|
| `POST /messages` | chat | `{ message, conversationId?, visitorRef?, channel? }` → `{ conversationId, message: { id, text, citations, confident, suggestions, answerMode } }` |
| `GET /conversations/:id` | chat | conversation with messages |
| `GET /config/public` | chat | suggested questions + greeting info for clients |
| `GET /knowledge?status&kind&category&q` | admin | list entries |
| `POST /knowledge` | admin | create entry (draft unless `status: "published"`) |
| `GET/PATCH/DELETE /knowledge/:id` | admin | read / update / delete |
| `POST /knowledge/:id/publish` · `/archive` | admin | status transitions with indexing |
| `POST /knowledge/reindex` | admin | re-embed all published entries |
| `GET /unanswered` · `POST /unanswered/:id/resolve` · `/dismiss` | admin | unanswered triage |
| `GET /config` · `PATCH /config` | admin | tenant config |

Errors: `{ error: { code, message } }` with codes `unauthorized`, `forbidden`, `not_found`,
`invalid_request`, `embedding_unavailable`, `internal`. Engine throws typed `ChatbotError`; adapter maps
to HTTP status.

## Playground

`/playground` renders only when `CHATBOT_PLAYGROUND=1` (else 404). Server actions call the engine with
the tenant resolved from `CHATBOT_PLAYGROUND_KEY` (admin key, server-only). Shows answer, citations,
scores, search query, confidence; side panel lists unanswered questions. Not linked from the site.

## Seeding

`pnpm chatbot:seed` creates tenant `grenada-marine` (plan `free`), prints new admin + chat keys once,
and upserts published knowledge generated from `content/` (services, rates, facilities, site facts,
company, terms) plus hand-written Q&A entries in `scripts/chatbot-seed-qa.ts`, keyed by a stable
`source` so re-runs update instead of duplicating. A second demo tenant is created for isolation checks.

## Testing

- Vitest. Unit: chunker, sentence extraction, follow-up rewrite, RRF, strategy resolution.
- Integration (requires `pnpm chatbot:db:up`): migrations, RLS (two tenants; no-setting returns
  zero rows; cross-tenant ids are not found), knowledge lifecycle → chunks, retrieval, sendMessage,
  unanswered grouping. Uses `FakeEmbedder` so Ollama is not needed for tests.
- Eval script `pnpm chatbot:eval`: fixed question list against the seeded tenant with real Ollama;
  prints confident/answer/source per question for threshold tuning.

## Error handling

Ollama down → `embedding_unavailable` (503) for chat and publish; entry stays in its previous status.
DB errors → `internal` (500) with details logged server-side only. Invalid payloads → 400 with zod
issues summarised.

## Implementation notes (decisions made while building)

- Tables live in a `chatbot` schema, so tests reset by dropping the schema without touching the
  `vector` extension in `public`. Migrations are plain SQL applied by a small runner
  (`@abrevon/chatbot-core/migrate`, a separate entry point so the runtime bundle never reads SQL files).
- `knowledge_entries.external_key` (unique per tenant) makes imports idempotent: the seed now, document
  and website ingestion later.
- Use-cases query through Drizzle inside `withTenant`; there is no repository layer.
- Routing lives in core as `handleRequest()`; the Next.js route is a thin adapter.
- Session methods validate untrusted input against the contracts and enforce key scope.
- Chunking packs small markdown sections together; oversized sections get their own chunks.
  `CHUNKER_VERSION` is part of the content hash so chunking changes trigger re-indexing.
- Extractive excerpts stay within one line (list items are lines), count question numbers that fall in a
  stated range ("52 ft" in "50 – 54 ft"), and add heading matches when choosing which passage to quote.
- Default `min_score` is 0.68, tuned on the eval set for precision with nomic-embed-text.
- Out-of-scope handling (added after review): replies carry `outcome`
  (`answered` | `not_found` | `out_of_scope`). A `ScopeGuard` in the shared pipeline compares a
  non-confident question with per-tenant off-topic example questions (embedded once, cached); if one
  reaches 0.70 similarity and beats every knowledge chunk, the tenant's out-of-scope message is returned
  and nothing is logged as unanswered. Migration `0002_scope.sql`.
- Brand/model handling (added after review): capitalised names absent from the tenant's vocabulary are
  also searched as "boat" (`application/generalize.ts`); Q&A answers require ≥ 50% key-term overlap with
  the stored question or similarity ≥ 0.85; a services-overview entry is seeded from `content/services.ts`.
