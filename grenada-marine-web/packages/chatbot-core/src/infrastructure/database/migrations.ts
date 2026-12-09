import type { Database, Sql } from "./database";

/**
 * Schema migrations, embedded as strings so they ship with the package and
 * need no filesystem access at runtime. Append new migrations; never edit an
 * applied one. `{{DIM}}` is replaced by the embedding dimension chosen when
 * the database was first migrated.
 */
const migrations: { id: string; sql: string }[] = [
  {
    id: "001_initial",
    sql: /* sql */ `
create extension if not exists vector;
create schema if not exists chatbot;

do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'chatbot_app') then
    create role chatbot_app nologin;
  end if;
end $$;
-- The connection role must be able to SET ROLE chatbot_app for tenant work.
do $$ begin
  if not pg_has_role(current_user, 'chatbot_app', 'MEMBER') then
    execute format('grant chatbot_app to %I', current_user);
  end if;
end $$;
grant usage on schema chatbot to chatbot_app;

create function chatbot.current_tenant_id() returns uuid
  language sql stable
  as $fn$ select nullif(current_setting('app.tenant_id', true), '')::uuid $fn$;

create table chatbot.tenants (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,62}$'),
  name text not null,
  plan text not null default 'free' check (plan in ('free', 'paid')),
  status text not null default 'active' check (status in ('active', 'suspended')),
  config jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table chatbot.api_keys (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references chatbot.tenants (id) on delete cascade,
  kind text not null check (kind in ('publishable', 'secret')),
  key_hash text not null unique,
  key_prefix text not null,
  label text,
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at timestamptz
);
create index on chatbot.api_keys (tenant_id);

create table chatbot.admin_sessions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references chatbot.tenants (id) on delete cascade,
  api_key_id uuid not null references chatbot.api_keys (id) on delete cascade,
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index on chatbot.admin_sessions (tenant_id);

create table chatbot.documents (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references chatbot.tenants (id) on delete cascade,
  filename text not null,
  mime_type text not null,
  byte_size integer not null,
  storage_key text not null,
  checksum text not null,
  status text not null default 'processing' check (status in ('processing', 'ready', 'failed')),
  error text,
  page_count integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, tenant_id)
);
create index on chatbot.documents (tenant_id, created_at desc);

create table chatbot.knowledge_entries (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references chatbot.tenants (id) on delete cascade,
  kind text not null check (kind in ('article', 'faq', 'policy', 'document', 'webpage')),
  title text not null,
  content text not null,
  category text,
  source text not null check (source in ('manual', 'document', 'website', 'import')),
  url text,
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  document_id uuid,
  metadata jsonb not null default '{}',
  index_status text not null default 'pending' check (index_status in ('pending', 'indexed', 'failed')),
  index_error text,
  indexed_hash text,
  indexed_model text,
  indexed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz,
  unique (id, tenant_id),
  -- Composite keys keep every reference inside one tenant.
  foreign key (document_id, tenant_id) references chatbot.documents (id, tenant_id) on delete cascade
);
create index on chatbot.knowledge_entries (tenant_id, status, updated_at desc);
create unique index knowledge_entries_website_url on chatbot.knowledge_entries (tenant_id, url) where source = 'website';
create unique index knowledge_entries_document on chatbot.knowledge_entries (tenant_id, document_id) where document_id is not null;

create table chatbot.knowledge_chunks (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  entry_id uuid not null,
  ordinal integer not null,
  heading text,
  content text not null,
  embedding vector({{DIM}}) not null,
  embedding_model text not null,
  search_vector tsvector generated always as (
    setweight(to_tsvector('english', coalesce(heading, '')), 'A') || setweight(to_tsvector('english', content), 'B')
  ) stored,
  created_at timestamptz not null default now(),
  foreign key (entry_id, tenant_id) references chatbot.knowledge_entries (id, tenant_id) on delete cascade
);
create index on chatbot.knowledge_chunks (tenant_id, entry_id);
create index on chatbot.knowledge_chunks using hnsw (embedding vector_cosine_ops);
create index on chatbot.knowledge_chunks using gin (search_vector);

create table chatbot.conversations (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references chatbot.tenants (id) on delete cascade,
  token_hash text not null,
  channel text not null check (channel in ('widget', 'playground', 'api')),
  visitor_hash text,
  message_count integer not null default 0,
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now(),
  unique (id, tenant_id)
);
create index on chatbot.conversations (tenant_id, last_message_at desc);

create table chatbot.messages (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  conversation_id uuid not null,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  mode text check (mode in ('extractive', 'llm')),
  answered boolean,
  confidence text check (confidence in ('high', 'medium', 'none')),
  sources jsonb not null default '[]',
  created_at timestamptz not null default now(),
  unique (id, tenant_id),
  foreign key (conversation_id, tenant_id) references chatbot.conversations (id, tenant_id) on delete cascade
);
create index on chatbot.messages (tenant_id, conversation_id, created_at);

create table chatbot.unanswered_questions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references chatbot.tenants (id) on delete cascade,
  question text not null,
  normalized text not null,
  embedding vector({{DIM}}),
  embedding_model text,
  reason text not null check (reason in ('no_match', 'low_confidence', 'llm_declined')),
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  occurrences integer not null default 1,
  first_asked_at timestamptz not null default now(),
  last_asked_at timestamptz not null default now(),
  last_conversation_id uuid,
  resolved_entry_id uuid,
  resolved_at timestamptz,
  foreign key (resolved_entry_id, tenant_id) references chatbot.knowledge_entries (id, tenant_id) on delete set null (resolved_entry_id)
);
create index on chatbot.unanswered_questions (tenant_id, status, occurrences desc);

create table chatbot.usage_events (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references chatbot.tenants (id) on delete cascade,
  kind text not null check (kind in ('message', 'llm', 'embedding')),
  conversation_id uuid,
  message_id uuid,
  mode text,
  answered boolean,
  provider text,
  model text,
  input_tokens integer not null default 0,
  output_tokens integer not null default 0,
  status text not null check (status in ('ok', 'error', 'blocked')),
  error_code text,
  error_message text,
  latency_ms integer,
  created_at timestamptz not null default now()
);
create index on chatbot.usage_events (tenant_id, created_at desc);

create table chatbot.rate_limit_counters (
  tenant_id uuid not null references chatbot.tenants (id) on delete cascade,
  bucket text not null,
  window_start timestamptz not null,
  count integer not null default 0,
  primary key (tenant_id, bucket, window_start)
);

-- Row-level security: every tenant-owned table is visible only to the tenant
-- named in app.tenant_id. RLS is enabled but not forced, so the owner role
-- (migrations, provisioning) keeps full access while chatbot_app does not.
do $$
declare t text;
begin
  foreach t in array array['api_keys', 'admin_sessions', 'documents', 'knowledge_entries', 'knowledge_chunks',
                           'conversations', 'messages', 'unanswered_questions', 'usage_events', 'rate_limit_counters']
  loop
    execute format('alter table chatbot.%I enable row level security', t);
    execute format(
      'create policy tenant_isolation on chatbot.%I using (tenant_id = chatbot.current_tenant_id()) with check (tenant_id = chatbot.current_tenant_id())',
      t);
    execute format('grant select, insert, update, delete on chatbot.%I to chatbot_app', t);
  end loop;
end $$;

alter table chatbot.tenants enable row level security;
create policy tenant_isolation on chatbot.tenants using (id = chatbot.current_tenant_id());
-- Tenants may edit their own name and configuration, never plan or status.
grant select on chatbot.tenants to chatbot_app;
grant update (name, config, updated_at) on chatbot.tenants to chatbot_app;
revoke update, insert, delete on chatbot.api_keys from chatbot_app;
grant insert, update (label, revoked_at, last_used_at) on chatbot.api_keys to chatbot_app;
grant usage on all sequences in schema chatbot to chatbot_app;
grant execute on function chatbot.current_tenant_id() to chatbot_app;

create table chatbot.system_settings (key text primary key, value jsonb not null);
`,
  },
  {
    id: "002_app_role_set",
    sql: /* sql */ `
-- Managed Postgres (Neon, Supabase, RDS) gives the connection role CREATEROLE but not superuser.
-- Since PostgreSQL 16 the membership 001 grants then carries no SET option, so \`set local role chatbot_app\`
-- fails with "permission denied". Grant it explicitly; older versions have no such option and need nothing.
do $$ begin
  if current_setting('server_version_num')::int >= 160000 then
    execute format('grant chatbot_app to %I with set true', current_user);
  end if;
end $$;
`,
  },
];

export type MigrationResult = { applied: string[]; embeddingDimensions: number };

/**
 * Applies pending migrations. Safe to call on every start-up; concurrent
 * callers serialise on an advisory lock.
 */
export async function migrate(db: Database, opts: { embeddingDimensions: number }): Promise<MigrationResult> {
  return db.system(async (sql) => {
    await sql.query("select pg_advisory_xact_lock(hashtext('abrevon_chatbot_migrations'))");
    await sql.query(`create schema if not exists chatbot`);
    await sql.query(
      `create table if not exists chatbot.schema_migrations (id text primary key, applied_at timestamptz not null default now())`,
    );
    const done = new Set((await sql.query<{ id: string }>(`select id from chatbot.schema_migrations`)).map((r) => r.id));

    let dim = opts.embeddingDimensions;
    if (done.size > 0) {
      dim = await readDimensions(sql);
      if (dim !== opts.embeddingDimensions) {
        throw new Error(
          `The database stores ${dim}-dimension embeddings but the configured embedding model produces ` +
            `${opts.embeddingDimensions}. Use a model with ${dim} dimensions, or recreate the chatbot schema ` +
            `and re-index (see packages/chatbot-core/README.md).`,
        );
      }
    }

    const applied: string[] = [];
    for (const m of migrations) {
      if (done.has(m.id)) continue;
      await sql.exec(m.sql.replaceAll("{{DIM}}", String(dim)));
      await sql.query(`insert into chatbot.schema_migrations (id) values ($1)`, [m.id]);
      applied.push(m.id);
    }
    await sql.query(
      `insert into chatbot.system_settings (key, value) values ('embedding_dimensions', $1::jsonb)
       on conflict (key) do nothing`,
      [JSON.stringify(dim)],
    );
    return { applied, embeddingDimensions: dim };
  });
}

async function readDimensions(sql: Sql): Promise<number> {
  const rows = await sql.query<{ value: number }>(
    `select value from chatbot.system_settings where key = 'embedding_dimensions'`,
  );
  if (!rows[0]) throw new Error("Chatbot schema is missing its embedding_dimensions setting.");
  return Number(rows[0].value);
}
