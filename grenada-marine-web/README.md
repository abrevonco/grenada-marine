# Grenada Marine — website

Next.js 16 (App Router, Cache Components) + Tailwind CSS 4. Design direction and
brand rules: [`../design.md`](../design.md).

```bash
pnpm install
pnpm dev        # http://localhost:3000
pnpm build && pnpm start
pnpm lint
pnpm test       # knowledge assistant engine (PGlite, no services needed)
```

## Knowledge assistant

A multi-tenant AI knowledge assistant (chat widget + `/staff/assistant` admin)
lives in `packages/chatbot-core` and `packages/chatbot-contracts`, mounted at
`/api/chatbot`. Setup, architecture and API: [`docs/CHATBOT.md`](docs/CHATBOT.md).

```bash
ollama pull nomic-embed-text   # local embeddings (optional: llama3.2 for AI answers)
pnpm chatbot:setup             # tenant, keys, imports content/ as knowledge
```

## Structure

| Path | What it holds |
|---|---|
| `content/` | All business content as typed data: site facts, services, rates, facilities, company history, agreements, vessels, image registry. Edit here, not in components. |
| `app/` | Routes: `/`, `/services`, `/services/[slug]`, `/facilities`, `/rates`, `/boats-for-sale`, `/boats-for-sale/[slug]`, `/about`, `/plan-your-visit`, `/book`, `/terms`, `/staff/agreements` (prototype), sitemap, robots. Server actions in `app/actions/`. |
| `components/` | `home/` sections, `booking/` wizard + signing, `layout/`, `ui/`, `media/`, `rates/`, `services/`, `vessels/`, `forms/`, `agreements/`. |
| `lib/` | Booking model & validation, delivery webhook, validators, JSON-LD. |
| `public/images/yard/` | Photography (see `docs/ASSETS.md`). |
| `packages/` | `chatbot-core` (assistant engine, framework-independent) and `chatbot-contracts` (API v1 schemas). |
| `docs/` | `CONTENT_SOURCES.md` (where every fact came from + open questions), `ASSETS.md` (image rights and gaps), `BOOKING_AND_SIGNING.md` (what's built, API contract, data model, provider requirements). |

## Configuration

Copy `.env.example`. Without `SUBMISSIONS_WEBHOOK_URL`, forms and bookings work
end-to-end but say plainly that nothing was sent, and offer email/phone fallbacks.

Old WordPress URLs (`/contact-us`, `/terms-and-conditions`, `/project-boats`, …)
redirect permanently to their new equivalents (`next.config.ts`).

## Social share image

`app/opengraph-image.tsx` renders the 1200×630 Open Graph card at build time from
`assets/og/` (photo crop and WOFF fonts; next/og cannot read WebP or WOFF2).
Absolute URLs come from `NEXT_PUBLIC_SITE_URL`, set per environment in Vercel.

## Knowledge assistant (local)

```bash
pnpm chatbot:db:up       # Postgres + pgvector on :5433 (Docker)
ollama pull nomic-embed-text
pnpm chatbot:seed        # migrate, create tenants + keys, index content/*.ts
pnpm dev                 # http://localhost:3000/playground
pnpm chatbot:test        # engine unit + integration tests
```

Details, API and architecture: [`docs/KNOWLEDGE_ASSISTANT.md`](docs/KNOWLEDGE_ASSISTANT.md).
