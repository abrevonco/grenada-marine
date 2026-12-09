import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import postgres from "postgres";

const MIGRATIONS_DIR = fileURLToPath(new URL("../../../migrations/", import.meta.url));

/**
 * Applies pending SQL migrations in filename order, each in its own
 * transaction. Must run as the schema owner (chatbot_owner), never as the
 * runtime role.
 */
export async function migrate(ownerUrl: string, log: (line: string) => void = () => {}) {
  const sql = postgres(ownerUrl, { max: 1, onnotice: () => {} });
  try {
    await sql`CREATE SCHEMA IF NOT EXISTS chatbot`;
    await sql`
      CREATE TABLE IF NOT EXISTS chatbot.migrations (
        name text PRIMARY KEY,
        applied_at timestamptz NOT NULL DEFAULT now()
      )`;
    const applied = new Set((await sql<{ name: string }[]>`SELECT name FROM chatbot.migrations`).map((r) => r.name));
    const files = (await readdir(MIGRATIONS_DIR)).filter((f) => f.endsWith(".sql")).sort();
    for (const file of files) {
      if (applied.has(file)) continue;
      const body = await readFile(path.join(MIGRATIONS_DIR, file), "utf8");
      await sql.begin(async (tx) => {
        await tx.unsafe(body);
        await tx`INSERT INTO chatbot.migrations (name) VALUES (${file})`;
      });
      log(`applied ${file}`);
    }
  } finally {
    await sql.end();
  }
}

/** Drops every chatbot table. For tests only. */
export async function resetSchema(ownerUrl: string) {
  const sql = postgres(ownerUrl, { max: 1, onnotice: () => {} });
  try {
    await sql`DROP SCHEMA IF EXISTS chatbot CASCADE`;
  } finally {
    await sql.end();
  }
}
