-- Knowledge assistant: initial schema.
-- Runs as chatbot_owner. Runtime connections use chatbot_app, which is not
-- the owner and has no BYPASSRLS, so every policy below applies to it.
-- Requires the `vector` extension (created by infra/postgres/init.sql).

CREATE SCHEMA IF NOT EXISTS chatbot;
SET search_path = chatbot, public;

-- Current tenant for this transaction, set by withTenant(). Empty or unset
-- yields NULL, and NULL matches no row.
CREATE FUNCTION chatbot.current_tenant() RETURNS uuid
  LANGUAGE sql STABLE
  AS $$ SELECT nullif(current_setting('app.tenant_id', true), '')::uuid $$;

CREATE TABLE chatbot.tenants (
  id          uuid PRIMARY KEY,
  slug        text NOT NULL UNIQUE,
  name        text NOT NULL,
  plan        text NOT NULL DEFAULT 'free' CHECK (plan IN ('free', 'paid')),
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE chatbot.api_keys (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES chatbot.tenants(id) ON DELETE CASCADE,
  scope            text NOT NULL CHECK (scope IN ('admin', 'chat')),
  key_hash         text NOT NULL UNIQUE,
  prefix           text NOT NULL,
  allowed_origins  text[] NOT NULL DEFAULT '{}',
  revoked_at       timestamptz,
  last_used_at     timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE chatbot.tenant_config (
  tenant_id            uuid PRIMARY KEY REFERENCES chatbot.tenants(id) ON DELETE CASCADE,
  answer_mode          text NOT NULL DEFAULT 'extractive' CHECK (answer_mode IN ('extractive', 'llm')),
  min_score            real NOT NULL DEFAULT 0.68,
  floor_score          real NOT NULL DEFAULT 0.50,
  top_k                integer NOT NULL DEFAULT 5,
  suggested_questions  text[] NOT NULL DEFAULT '{}',
  fallback_message     text NOT NULL DEFAULT 'I couldn''t find that in our information, so I don''t want to guess.',
  contact_email        text,
  contact_phone        text,
  updated_at           timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE chatbot.knowledge_entries (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL REFERENCES chatbot.tenants(id) ON DELETE CASCADE,
  kind          text NOT NULL CHECK (kind IN ('manual', 'qa', 'policy', 'structured')),
  title         text NOT NULL,
  content       text NOT NULL,
  question      text,
  category      text,
  source        text,
  url           text,
  external_key  text,
  status        text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  content_hash  text,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, external_key)
);
CREATE INDEX knowledge_entries_tenant_status ON chatbot.knowledge_entries (tenant_id, status);

CREATE TABLE chatbot.knowledge_chunks (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL,
  entry_id         uuid NOT NULL,
  ord              integer NOT NULL,
  heading          text NOT NULL,
  text             text NOT NULL,
  embedding        vector(768) NOT NULL,
  embedding_model  text NOT NULL,
  tsv              tsvector GENERATED ALWAYS AS (
                     setweight(to_tsvector('english', heading), 'A') ||
                     setweight(to_tsvector('english', text), 'B')
                   ) STORED,
  created_at       timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (tenant_id, entry_id) REFERENCES chatbot.knowledge_entries (tenant_id, id) ON DELETE CASCADE
);
CREATE INDEX knowledge_chunks_embedding ON chatbot.knowledge_chunks USING hnsw (embedding vector_cosine_ops);
CREATE INDEX knowledge_chunks_tsv ON chatbot.knowledge_chunks USING gin (tsv);
CREATE INDEX knowledge_chunks_tenant_entry ON chatbot.knowledge_chunks (tenant_id, entry_id);

CREATE TABLE chatbot.conversations (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    uuid NOT NULL REFERENCES chatbot.tenants(id) ON DELETE CASCADE,
  channel      text NOT NULL CHECK (channel IN ('playground', 'api', 'widget')),
  visitor_ref  text,
  created_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id)
);

CREATE TABLE chatbot.messages (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL,
  conversation_id  uuid NOT NULL,
  role             text NOT NULL CHECK (role IN ('user', 'assistant')),
  content          text NOT NULL,
  search_query     text,
  answer_mode      text,
  citations        jsonb NOT NULL DEFAULT '[]',
  confident        boolean,
  created_at       timestamptz NOT NULL DEFAULT clock_timestamp(),
  FOREIGN KEY (tenant_id, conversation_id) REFERENCES chatbot.conversations (tenant_id, id) ON DELETE CASCADE
);
CREATE INDEX messages_conversation ON chatbot.messages (tenant_id, conversation_id, created_at);

CREATE TABLE chatbot.unanswered_questions (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES chatbot.tenants(id) ON DELETE CASCADE,
  sample_text        text NOT NULL,
  embedding          vector(768) NOT NULL,
  occurrences        integer NOT NULL DEFAULT 1,
  first_seen         timestamptz NOT NULL DEFAULT now(),
  last_seen          timestamptz NOT NULL DEFAULT now(),
  status             text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved', 'dismissed')),
  resolved_entry_id  uuid,
  FOREIGN KEY (tenant_id, resolved_entry_id) REFERENCES chatbot.knowledge_entries (tenant_id, id) ON DELETE SET NULL (resolved_entry_id)
);
CREATE INDEX unanswered_tenant_status ON chatbot.unanswered_questions (tenant_id, status);

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------

ALTER TABLE chatbot.tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE chatbot.tenants FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON chatbot.tenants
  USING (id = chatbot.current_tenant()) WITH CHECK (id = chatbot.current_tenant());

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['tenant_config', 'knowledge_entries', 'knowledge_chunks',
                           'conversations', 'messages', 'unanswered_questions']
  LOOP
    EXECUTE format('ALTER TABLE chatbot.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE chatbot.%I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format(
      'CREATE POLICY tenant_isolation ON chatbot.%I
         USING (tenant_id = chatbot.current_tenant())
         WITH CHECK (tenant_id = chatbot.current_tenant())', t);
  END LOOP;
END $$;

-- api_keys: RLS enabled but not forced, so only the owner (via the
-- SECURITY DEFINER function below) can read it. chatbot_app may insert keys
-- for the current tenant but never select them.
ALTER TABLE chatbot.api_keys ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON chatbot.api_keys
  USING (tenant_id = chatbot.current_tenant()) WITH CHECK (tenant_id = chatbot.current_tenant());

CREATE FUNCTION chatbot.resolve_api_key(p_hash text)
  RETURNS TABLE (tenant_id uuid, scope text, allowed_origins text[])
  LANGUAGE sql VOLATILE SECURITY DEFINER
  SET search_path = chatbot, pg_temp
  AS $$
    UPDATE chatbot.api_keys k
       SET last_used_at = now()
     WHERE k.key_hash = p_hash AND k.revoked_at IS NULL
    RETURNING k.tenant_id, k.scope, k.allowed_origins
  $$;

REVOKE ALL ON FUNCTION chatbot.resolve_api_key(text) FROM PUBLIC;

-- ---------------------------------------------------------------------------
-- Runtime grants
-- ---------------------------------------------------------------------------

GRANT USAGE ON SCHEMA chatbot TO chatbot_app;
GRANT EXECUTE ON FUNCTION chatbot.current_tenant() TO chatbot_app;
GRANT EXECUTE ON FUNCTION chatbot.resolve_api_key(text) TO chatbot_app;
GRANT SELECT, INSERT ON chatbot.tenants TO chatbot_app;
GRANT INSERT ON chatbot.api_keys TO chatbot_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON
  chatbot.tenant_config, chatbot.knowledge_entries, chatbot.knowledge_chunks,
  chatbot.conversations, chatbot.messages, chatbot.unanswered_questions
  TO chatbot_app;
