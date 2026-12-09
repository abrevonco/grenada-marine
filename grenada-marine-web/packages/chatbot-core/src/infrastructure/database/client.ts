import postgres from "postgres";
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import { sql } from "drizzle-orm";
import * as schema from "./schema";
import { ChatbotError } from "../../domain/errors";

export type Db = PostgresJsDatabase<typeof schema>;
/** A transaction already scoped to one tenant by `withTenant`. */
export type TenantTx = Parameters<Parameters<Db["transaction"]>[0]>[0];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (value: string) => UUID.test(value);

export type Database = {
  db: Db;
  /**
   * Runs `fn` in a transaction where Postgres RLS restricts every query to
   * `tenantId`. This is the only way application code reaches tenant data.
   */
  withTenant<T>(tenantId: string, fn: (tx: TenantTx) => Promise<T>): Promise<T>;
  close(): Promise<void>;
};

export function createDatabase(url: string, options: { max?: number } = {}): Database {
  // idle_timeout closes unused connections, so a pool that is no longer
  // referenced (e.g. after a dev-server reload) does not hold them forever.
  const client = postgres(url, { max: options.max ?? 10, idle_timeout: 30, onnotice: () => {} });
  const db = drizzle(client, { schema });
  return {
    db,
    async withTenant(tenantId, fn) {
      if (!isUuid(tenantId)) throw new ChatbotError("unauthorized", "Invalid tenant");
      return db.transaction(async (tx) => {
        await tx.execute(sql`select set_config('app.tenant_id', ${tenantId}, true)`);
        return fn(tx);
      });
    },
    close: () => client.end(),
  };
}
