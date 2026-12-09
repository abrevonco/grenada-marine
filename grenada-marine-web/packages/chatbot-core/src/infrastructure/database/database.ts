/**
 * Minimal database access shared by node-postgres (production, Docker) and
 * PGlite (zero-infrastructure development and tests).
 *
 * Tenant isolation is enforced by PostgreSQL row-level security. Every
 * tenant-scoped operation runs through `withTenant`, which opens a
 * transaction, drops privileges to the `chatbot_app` role (subject to RLS) and
 * sets `app.tenant_id`. Policies on every tenant-owned table compare rows to
 * that setting, so a query that forgets its `tenant_id` filter still cannot
 * see another tenant's rows.
 *
 * `system` runs as the connection's own role (the schema owner, which bypasses
 * RLS). It is reserved for migrations, tenant provisioning and resolving API
 * keys/sessions — operations that happen before a tenant is known.
 */

export type Row = Record<string, unknown>;

export interface Sql {
  query<T extends Row = Row>(text: string, params?: unknown[]): Promise<T[]>;
  /** Runs a multi-statement script without parameters (migrations). */
  exec(text: string): Promise<void>;
}

export interface Database {
  /** Runs `fn` in a transaction restricted to one tenant's rows. */
  withTenant<T>(tenantId: string, fn: (sql: Sql) => Promise<T>): Promise<T>;
  /** Runs `fn` in a transaction with the connection's own (owner) privileges. */
  system<T>(fn: (sql: Sql) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

export const APP_ROLE = "chatbot_app";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function scopeToTenant(sql: Sql, tenantId: string) {
  if (!UUID.test(tenantId)) throw new Error("withTenant requires a tenant UUID");
  await sql.query(`set local role ${APP_ROLE}`);
  await sql.query(
    `select set_config('app.tenant_id', $1, true),
            -- pgvector >= 0.8: keep scanning the HNSW graph until enough rows
            -- survive the tenant/status filters (no-op on older versions).
            set_config('hnsw.iterative_scan', 'relaxed_order', true)`,
    [tenantId],
  );
}

/* ------------------------------------------------------------------ */
/* node-postgres                                                       */
/* ------------------------------------------------------------------ */

type PgPoolLike = {
  connect(): Promise<{
    query(text: string, params?: unknown[]): Promise<{ rows: Row[] }>;
    release(err?: Error | boolean): void;
  }>;
  end(): Promise<void>;
};

export function createPgDatabase(pool: PgPoolLike): Database {
  async function tx<T>(fn: (sql: Sql) => Promise<T>, tenantId?: string): Promise<T> {
    const client = await pool.connect();
    const sql: Sql = {
      query: async <R extends Row>(text: string, params?: unknown[]) => (await client.query(text, params)).rows as R[],
      exec: async (text: string) => void (await client.query(text)),
    };
    try {
      await client.query("begin");
      if (tenantId) await scopeToTenant(sql, tenantId);
      const result = await fn(sql);
      await client.query("commit");
      client.release();
      return result;
    } catch (err) {
      try {
        await client.query("rollback");
        client.release();
      } catch {
        client.release(true);
      }
      throw err;
    }
  }
  return {
    withTenant: (tenantId, fn) => tx(fn, tenantId),
    system: (fn) => tx(fn),
    close: () => pool.end(),
  };
}

/* ------------------------------------------------------------------ */
/* PGlite                                                              */
/* ------------------------------------------------------------------ */

type PGliteLike = {
  transaction<T>(
    fn: (tx: { query(text: string, params?: unknown[]): Promise<{ rows: unknown[] }>; exec(text: string): Promise<unknown> }) => Promise<T>,
  ): Promise<T>;
  close(): Promise<void>;
};

export function createPGliteDatabase(db: PGliteLike): Database {
  // PGlite is a single connection; serialise transactions explicitly so that
  // concurrent requests in `next dev` queue instead of interleaving.
  let queue: Promise<unknown> = Promise.resolve();
  function tx<T>(fn: (sql: Sql) => Promise<T>, tenantId?: string): Promise<T> {
    const run = queue.then(() =>
      db.transaction(async (t) => {
        const sql: Sql = {
          query: async <R extends Row>(text: string, params?: unknown[]) => (await t.query(text, params)).rows as R[],
          exec: async (text: string) => void (await t.exec(text)),
        };
        if (tenantId) await scopeToTenant(sql, tenantId);
        return fn(sql);
      }),
    );
    queue = run.catch(() => undefined);
    return run;
  }
  return {
    withTenant: (tenantId, fn) => tx(fn, tenantId),
    system: (fn) => tx(fn),
    close: () => db.close(),
  };
}

/** pgvector literal for a JS vector. */
export const toVector = (v: number[]) => `[${v.join(",")}]`;
