# Knowledge assistant

A multi-tenant assistant that answers visitor questions from a business's own
published knowledge. This is sub-project 1 of the plan in
[`superpowers/specs/2026-12-09-chatbot-core-design.md`](superpowers/specs/2026-12-09-chatbot-core-design.md):
the engine, the free (extractive) tier, the v1 API and a local playground.

Also in place early, for demos: a **chat bubble on every page of the site**
(`components/assistant/AssistantWidget.tsx`) and **indexing of the site's
published page copy** (`scripts/chatbot-site-pages.ts`).

Not built yet: document/PDF ingestion and full website crawling (2), LLM
answers, usage and limits (3), owner admin UI and login (4), an embeddable
widget for other sites (5).

## Chat bubble

On when `CHATBOT_WIDGET=1` and `CHATBOT_WIDGET_KEY` (a chat-scope key) are
set; `pnpm chatbot:seed` creates the key and writes both to `.env.local`.
Server actions (`app/actions/assistant.ts`) call the engine, so the browser
never sees a key, and the key can chat but not manage knowledge. Each IP is
limited to 20 questions a minute (in memory, per server process). The
conversation is kept in session storage across pages. Replies pause briefly,
fade in word by word and then show sources; with reduced motion they
appear at once (`components/assistant/motion.tsx`, shared with the
playground). When a question isn't covered, the reply offers call and email
buttons.

## Run it locally

Needs Docker and [Ollama](https://ollama.com). No external AI credentials.

```bash
pnpm chatbot:db:up            # Postgres 17 + pgvector on localhost:5433
ollama pull nomic-embed-text  # 768-dim local embeddings
pnpm chatbot:seed             # migrate, provision tenants, index content/*.ts
pnpm dev                      # open http://localhost:3000/playground
```

The first `chatbot:seed` provisions two tenants — `grenada-marine` and
`demo-marina` (for isolation checks) — prints their API keys **once**, and
writes local settings plus the Grenada Marine admin key to `.env.local`.
It also indexes the rendered copy of the main pages from
`CHATBOT_SITE_URL` (default `http://localhost:3000`, so have `pnpm dev`
running; otherwise it warns and skips them). Re-running it updates knowledge in place (entries are keyed by
`externalKey`). To start over: `docker compose -f infra/docker-compose.yml down -v`.

Other commands:

| Command | What it does |
|---|---|
| `pnpm chatbot:test` | Engine unit + integration tests (uses the `chatbot_test` database and a fake embedder; Ollama not needed). |
| `pnpm chatbot:eval` | Asks 20 fixed questions against the seeded tenant with the real model; prints pass/fail, score and source. Use it when changing thresholds, content or retrieval. |
| `pnpm chatbot:migrate` | Applies pending SQL migrations. |

Ollama can also run in Compose: `docker compose -f infra/docker-compose.yml --profile ollama up -d`.

## How it answers (free tier)

1. **Retrieve** (shared by every tier): embed the question, search the
   tenant's published chunks by vector similarity *and* full text, fuse the
   rankings, drop anything below `floorScore`. Short follow-ups ("and for a
   catamaran?") are also searched together with the previous question.
2. **Decide confidence**: a passage with similarity ≥ `minScore`, or a
   full-text match containing most of the question's key terms with
   similarity ≥ `floorScore`.
3. **Answer extractively**: a matching Q&A entry's stored answer verbatim;
   otherwise the best-matching line(s) quoted verbatim from the best
   passage, with its source. Nothing is paraphrased or generated.
4. **Out of scope?** If retrieval wasn't confident and the question is
   closer to one of the tenant's off-topic examples (weather, news, sports,
   recommendations elsewhere…) than to anything in its knowledge, reply
   with the tenant's out-of-scope message. Not logged.
5. **Otherwise fall back**: the tenant's fallback message and contact
   details, related links, and the question is logged as *unanswered*
   (similar questions are grouped and counted).

Every reply carries an `outcome`: `answered`, `not_found` (about the
business, not covered — logged for the owner) or `out_of_scope` (unrelated —
not logged). Off-topic examples and the message are per tenant
(`PATCH /config` → `offTopicExamples`, `outOfScopeMessage`); defaults live in
`DEFAULT_OFF_TOPIC_EXAMPLES`. An example must reach similarity 0.70 to
count, which keeps marina questions like "Do you rent jet skis?" (0.63)
logged rather than dismissed.

Thresholds are per tenant. Grenada Marine uses `minScore 0.68`,
`floorScore 0.50`, tuned with `pnpm chatbot:eval` for precision: on the
30-question eval set 28 pass, all six off-topic questions get the scope
message, and boat makes/models are always treated as marina questions.

Two rules guard against confident wrong answers:

- **Unfamiliar names are generalised.** A make or model the knowledge never
  mentions ("Beneteau", "Leopard 45") is also searched as "boat", so the
  name doesn't drown out the question. Names the knowledge does mention
  ("Volvo Penta") are kept, and the off-topic check always uses the
  original question.
- **Q&A answers need the same question.** A Q&A's stored answer is quoted
  only if the visitor's question shares at least half its key terms with
  the stored question (or is near-identical, similarity ≥ 0.85). Embeddings
  alone confuse "do you work on my boat?" with the DIY policy "can I work on
  my own boat?". The two misses ("Can I bring my dog?", "What's the phone number?")
fall back with the right page linked; the intended fix is the owner adding a
Q&A entry from the unanswered list.

Rate rows marked `verify` in `content/rates.ts` are not indexed, so the
assistant never states an unconfirmed price.

## Architecture

```
packages/chatbot-contracts   zod schemas = the v1 API contract (no other deps)
packages/chatbot-core
  src/domain                 types, ports (Embedder, AnswerStrategy), ChatbotError
  src/application            chat, knowledge, unanswered, tenant/config services;
                             chunker; follow-up queries; ExtractiveAnswerStrategy
  src/infrastructure         Postgres (Drizzle) + RLS, Ollama/fake embedders,
                             HybridRetriever
  src/api/router.ts          handleRequest(): transport-agnostic HTTP routing
  src/engine.ts              createChatbotEngine() → authenticate/connect/session
  migrations/*.sql           schema, RLS policies, grants
app/api/chatbot/v1/[...path] Next.js adapter (Request → handleRequest → Response)
app/playground               dev-only UI (server actions; key stays server-side)
lib/chatbot.ts               engine instance from env
scripts/chatbot-*            seed (content/*.ts → knowledge), eval
```

`chatbot-core` must not import Next.js, React or website code — ESLint
enforces this. Moving the API to a standalone service means hosting
`handleRequest` in another HTTP server and pointing it at the same database.

Use-cases query Postgres through Drizzle inside `withTenant` rather than
through repository interfaces: the tenant-scoped transaction is the
isolation boundary, and an extra repository layer would add indirection
without a second implementation to justify it.

### Tenant isolation

- The tenant is resolved from the API key on every call; no endpoint accepts
  a tenant id from the client.
- Every use-case runs in `withTenant(tenantId, …)`, a transaction that sets
  `app.tenant_id`. Row-level security on every tenant table (forced, so it
  applies to the owner too) restricts rows to that tenant; with no tenant
  set, queries return nothing.
- The runtime role `chatbot_app` owns nothing, cannot bypass RLS and cannot
  read `api_keys`; keys are resolved by a `SECURITY DEFINER` function that
  only returns tenant id, scope and allowed origins.
- Composite foreign keys `(tenant_id, …)` stop rows referencing another
  tenant's parent rows.
- `test/integration/isolation.test.ts` checks all of this with two tenants.

### Keys

| Prefix | Scope | Use |
|---|---|---|
| `abv_sk_` | admin | Manage knowledge, config, unanswered; also chat. Server-side only. |
| `abv_pk_` | chat | Send messages, read conversations and public config. May be restricted to browser origins (`allowed_origins`). |

Only SHA-256 hashes are stored.

## API v1

`/api/chatbot/v1`, JSON, `Authorization: Bearer <key>`. Request and
response shapes: `packages/chatbot-contracts/src/index.ts`.

| Method & path | Scope |
|---|---|
| `POST /messages` `{ message, conversationId?, visitorRef?, channel? }` | chat |
| `GET /conversations/:id` | chat |
| `GET /config/public` | chat |
| `GET /knowledge?status=&kind=&category=&q=` · `POST /knowledge` | admin |
| `GET` · `PATCH` · `DELETE /knowledge/:id` | admin |
| `POST /knowledge/:id/publish` · `/unpublish` · `/archive` | admin |
| `POST /knowledge/reindex` | admin |
| `GET /unanswered?status=` · `POST /unanswered/:id/resolve` `{ entryId }` · `/dismiss` | admin |
| `GET` · `PATCH /config` | admin |

Errors: `{ "error": { "code", "message" } }` — `unauthorized` 401,
`forbidden` 403, `not_found` 404 (also for another tenant's ids),
`invalid_request` 400, `embedding_unavailable` 503, `internal` 500.

```bash
curl -s localhost:3000/api/chatbot/v1/messages \
  -H "Authorization: Bearer $CHATBOT_PLAYGROUND_KEY" \
  -d '{"message":"How much notice do you need to haul out?"}'
```

Without `CHATBOT_DATABASE_URL` (e.g. on Vercel today) the API answers 503
and the rest of the site is unaffected.

## Knowledge lifecycle

Entries are `draft`, `published` or `archived`; only published entries have
chunks, so only they can be retrieved. Publishing, or editing a published
entry, re-chunks and re-embeds it — skipped when text, embedding model and
chunker version are unchanged. If Ollama is down, the change is refused
(`embedding_unavailable`) and the entry keeps its previous state.
After changing the embedding model, call `POST /knowledge/reindex`.
