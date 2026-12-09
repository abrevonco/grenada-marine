# Knowledge assistant

A multi-tenant knowledge assistant, built as a reusable Abrevon product and
embedded in the Grenada Marine site. Visitors ask questions in a chat widget;
answers come only from knowledge the business has published, with sources.

| Tier | Answering | Needs |
|---|---|---|
| **Free** — Knowledge Assistant | `ExtractiveAnswerStrategy`: quotes the best-matching passage, with its source. No generative model. | Embeddings only |
| **Paid** — AI Knowledge Assistant | `LLMAnswerStrategy`: writes an answer from the same retrieved passages, cites them, and acknowledges gaps. | Embeddings + an LLM provider |

Both tiers share the same knowledge store, ingestion, retrieval and
conversation layers. The strategy is selected on the server from the tenant's
plan, configuration, provider availability and remaining budget.

## Run it locally

Prerequisites: Node 22+, pnpm. Optional: Docker, [Ollama](https://ollama.com).

```bash
pnpm install

# 1. Embedding model (and, for AI answers, a chat model)
ollama pull nomic-embed-text
ollama pull llama3.2

# 2. Database — either nothing (embedded PGlite in .data/, the default) or:
docker compose up -d            # PostgreSQL + pgvector; then set DATABASE_URL in .env.local
                                 # (docker compose --profile ollama up -d also runs Ollama)

# 3. Create the Grenada Marine tenant, import content/ as knowledge,
#    and write NEXT_PUBLIC_CHATBOT_KEY to .env.local. Prints the admin key once.
pnpm chatbot:setup

pnpm dev
```

- Website widget: any page, bottom right.
- Admin (playground, knowledge, documents, unanswered, settings, usage):
  <http://localhost:3000/staff/assistant>, sign in with the secret key from setup.
- CLI: `pnpm chatbot ask "what's the deposit for a catamaran?"` prints the
  answer with retrieval scores. `pnpm chatbot help` lists every command.

No external AI credentials are needed. Without Ollama you can still try the
whole system with `EMBEDDING_PROVIDER=hashing` (lexical matching only, so it
misses synonyms such as "Wi-Fi"/"internet"); switch back to Ollama and run
`pnpm chatbot:setup` (or `pnpm chatbot:reindex`) to re-embed.

PGlite is a single-process database: stop `pnpm dev` before running CLI
commands against it, or use PostgreSQL.

Tests (PGlite in memory, no services needed): `pnpm test`.

## Architecture

```text
packages/
  chatbot-contracts/   Versioned HTTP API v1: zod schemas + types (shared by server, widget, admin UI)
  chatbot-core/        The engine — no Next.js imports
    src/domain/          types, ports (EmbeddingProvider, LLMProvider, FileStorage, PageFetcher), errors
    src/tenants/         provisioning, API keys, admin sessions, configuration
    src/knowledge/       management (CRUD, publish/archive, import) · ingestion (documents, website) · processing (chunking, indexing)
    src/retrieval/       the shared retrieval pipeline
    src/chat/            conversation use case + strategies/ (extractive, LLM)
    src/billing/         plan entitlements, usage tracking, rate limits
    src/unanswered/      unanswered-question feedback loop
    src/infrastructure/  PostgreSQL/pgvector (+ migrations), Ollama/OpenAI/Anthropic, PDF/DOCX/HTML parsing, storage
    src/http/            framework-independent API adapter: (Request) => Response
    src/engine.ts        composition root;  src/config/env.ts builds it from environment variables
app/api/chatbot/[...path]/route.ts   Next.js mount of the HTTP adapter (≈20 lines)
lib/chatbot/                         engine singleton; site-knowledge.ts maps content/*.ts to knowledge entries
components/assistant/                website widget
components/assistant-admin/          business-owner admin UI (/staff/assistant)
scripts/chatbot.ts                   operator CLI
```

**Extracting a standalone API** means mounting `createChatbotHttpHandler(engine)`
in any server that speaks the Fetch API (Node, Hono, Bun, Deno), pointing it at
the same database, and setting the widget's API base URL. The engine, contracts
and widget do not change.

### Retrieval pipeline

question → (follow-up? prepend the previous question) → query embedding →
hybrid search in PostgreSQL restricted to the tenant's **published** chunks
(pgvector cosine nearest neighbours ∪ full-text matches) → score =
similarity + 0.12 × keyword rank → minimum-similarity threshold → at most two
passages per entry, top *k* → passages with title, URL and category.

Confidence is semantic only: *high* when the best passage's similarity passes
the "confident" threshold; *medium* answers are framed as "the closest
information I found". Thresholds default per embedding model and can be tuned
per tenant (Settings); the playground shows every score.

### Answer generation and grounding

- The LLM is never called when retrieval finds nothing; the visitor gets the
  configured fallback message and the question is recorded.
- The prompt restricts the model to the numbered passages, requires citations,
  treats passage text as data (prompt-injection resistant), and defines a
  `[[NO_ANSWER]]` reply that is converted to the fallback.
- A grounding guard rejects answers containing prices, phone numbers, emails or
  URLs that do not appear in the passages; the extractive answer is shown
  instead and the event is logged as a provider error (`ungrounded_answer`).
- Provider failures (timeouts, rate limits, auth) degrade to the extractive
  answer. Visitors always get a sourced answer or an honest fallback.

### Knowledge

Entries (`article`, `faq`, `policy`, `document`, `webpage`) have title,
content, category, source, optional URL, status (`draft` / `published` /
`archived`) and timestamps. Saving content re-chunks and re-embeds it
(idempotent: unchanged content and model are skipped); status changes take
effect immediately because retrieval filters on status. Uploaded files are
stored, converted to text (PDF via unpdf, DOCX via mammoth, HTML/MD/TXT/CSV)
and become a reviewable `document` entry. Website ingestion crawls same-origin
pages, respects robots.txt and `noindex`, and updates pages in place by URL.

`pnpm chatbot:seed` imports the site's own `content/*.ts` (services, rates,
facilities, contact, terms, FAQs built from those facts), keyed so repeat runs
update in place and removed items are archived.

### Multi-tenancy and security

- Every tenant-owned table carries `tenant_id` and has a PostgreSQL
  **row-level security** policy. Tenant work runs in a transaction that
  `SET LOCAL ROLE chatbot_app` and sets `app.tenant_id`; the role cannot see or
  write other tenants' rows even if a query forgets its filter. Composite
  foreign keys keep every reference inside one tenant. `chatbot_app` cannot
  change a tenant's plan or status (column-level grants). Tests cover all of this.
- The tenant always comes from a credential, never from a client-supplied id:
  - **Publishable key** (`abv_pk_…`, in the widget): chat, history, widget
    config only. Checked against the tenant's allowed origins (same origin is
    always allowed); CORS headers only for allowed origins.
  - **Secret key** (`abv_sk_…`): admin API, server to server.
  - **Admin session**: the secret key exchanged for a 12-hour HttpOnly,
    SameSite=Strict cookie; cookie-authenticated writes must be same-origin.
  - Keys and session tokens are stored as SHA-256 hashes.
- Conversations carry a random token (returned once); history and follow-ups
  require it.
- Provider API keys live only in server environment variables.
- Website ingestion blocks private, loopback and link-local addresses (checked
  on every redirect) outside development.

### Usage and cost controls

Usage events record every message (mode, answered), every LLM call (provider,
model, input/output tokens, latency, status, error code/message) and blocked
requests. Per tenant: monthly message limit and monthly token limit (tenant
setting, capped by the plan), maximum response tokens, per-model
configuration, and database-backed rate limits (per tenant and per visitor
IP, shared by all server instances). Over the token budget the assistant falls
back to extractive answers; over the message limit it returns `quota_exceeded`.

Plans are defined in `packages/chatbot-core/src/billing/entitlements.ts` and
changed by the operator (`pnpm chatbot tenant:plan --slug … --plan paid`).

## API v1

Base path `/api/chatbot/v1`. Schemas: `packages/chatbot-contracts/src/index.ts`.
Errors are `{ "error": { "code", "message", "details"? } }`.

| Method & path | Auth | Purpose |
|---|---|---|
| `GET /widget/config` | publishable | Assistant name, greeting, suggested questions |
| `POST /messages` | publishable | Send a message (`X-Conversation-Token` to continue) |
| `GET /conversations/:id/messages` | publishable + token, or admin | Conversation history |
| `POST /admin/session` · `GET` · `DELETE` | secret key in body / cookie | Admin sign-in |
| `GET /knowledge` · `POST /knowledge` | admin | List (filters: status, kind, category, q) / create |
| `GET·PATCH·DELETE /knowledge/:id` | admin | Read / edit or publish/archive / delete |
| `POST /knowledge/:id/reindex` · `POST /knowledge/reindex` | admin | Re-index one / all pending |
| `GET /documents` · `POST /documents` (multipart) | admin | List / upload |
| `GET /documents/:id/file` · `DELETE /documents/:id` | admin | Download / delete |
| `POST /sources/website` | admin | Ingest website pages |
| `GET /unanswered` · `PATCH /unanswered/:id` | admin | Review / dismiss or reopen |
| `POST /unanswered/:id/resolve` | admin | Publish an answer as an FAQ entry |
| `GET·PATCH /config` | admin | Configuration, entitlements, effective mode |
| `GET /usage?month=YYYY-MM` | admin | Usage summary |
| `POST /playground/messages` | admin | Chat with full retrieval debug output |

## Deployment notes

- Use PostgreSQL with pgvector (e.g. Neon, Supabase, RDS) via `DATABASE_URL`,
  connecting as the role that owns the `chatbot` schema. The first migration
  creates `chatbot_app` and grants it to that role (requires CREATEROLE).
- The embedding dimension is fixed when the schema is first created (768 for
  `nomic-embed-text`). A model with other dimensions needs a fresh schema.
- Uploaded files use the local filesystem; on serverless hosts provide an
  object-storage implementation of `FileStorage`.
- Embedding happens inline when knowledge is saved. Large document batches
  may want a background job later; `indexPending` is already idempotent.
- Hosted providers: `OPENAI_*` (any OpenAI-compatible API) and
  `ANTHROPIC_*` are implemented against their public HTTP APIs but have only
  been tested with mocked responses; verify with real keys before launch.
