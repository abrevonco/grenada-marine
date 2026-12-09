/**
 * Seeds the local knowledge assistant (pnpm chatbot:seed).
 *
 * - Applies migrations.
 * - First run: provisions the "grenada-marine" tenant and a "demo-marina"
 *   tenant (for isolation checks), writes the Grenada Marine admin key to
 *   .env.local as CHATBOT_PLAYGROUND_KEY and prints all keys once.
 * - Every run: upserts the knowledge generated from content/*.ts, keyed by
 *   external key, so re-running updates rather than duplicates.
 *
 * Requires Postgres (pnpm chatbot:db:up) and Ollama with nomic-embed-text.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createChatbotEngine, OllamaEmbedder, type ChatbotEngine } from "@abrevon/chatbot-core";
import { migrate } from "@abrevon/chatbot-core/migrate";
import { grenadaMarineConfig, grenadaMarineKnowledge } from "./chatbot-knowledge";
import { sitePageEntries } from "./chatbot-site-pages";

const ENV_FILE = ".env.local";
const LOCAL_DEFAULTS = {
  CHATBOT_DATABASE_URL: "postgres://chatbot_app:chatbot_app@localhost:5433/chatbot",
  CHATBOT_MIGRATION_DATABASE_URL: "postgres://chatbot_owner:chatbot_owner@localhost:5433/chatbot",
  OLLAMA_URL: "http://localhost:11434",
  CHATBOT_EMBEDDING_MODEL: "nomic-embed-text",
  CHATBOT_PLAYGROUND: "1",
};

const env = (name: keyof typeof LOCAL_DEFAULTS) => process.env[name] || LOCAL_DEFAULTS[name];

async function main() {
  await migrate(env("CHATBOT_MIGRATION_DATABASE_URL"), (line) => console.log(`migrate: ${line}`));

  const engine = createChatbotEngine({
    databaseUrl: env("CHATBOT_DATABASE_URL"),
    embedder: new OllamaEmbedder({ baseUrl: env("OLLAMA_URL"), model: env("CHATBOT_EMBEDDING_MODEL") }),
  });

  try {
    let adminKey = process.env.CHATBOT_PLAYGROUND_KEY;
    if (adminKey) {
      console.log("Using CHATBOT_PLAYGROUND_KEY from the environment.");
    } else {
      adminKey = await provision(engine);
    }

    const session = await engine.connect(adminKey);
    await session.updateConfig(grenadaMarineConfig);

    // The site's chat bubble uses its own chat-scope key, kept server-side.
    if (!process.env.CHATBOT_WIDGET_KEY) {
      writeEnv({ CHATBOT_WIDGET: "1", CHATBOT_WIDGET_KEY: await session.createApiKey("chat") });
      console.log(`Created a chat key for the site's assistant bubble and wrote it to ${ENV_FILE}.`);
    }

    const entries = grenadaMarineKnowledge();
    const siteUrl = process.env.CHATBOT_SITE_URL || "http://localhost:3000";
    try {
      entries.push(...(await sitePageEntries(siteUrl)));
    } catch (error) {
      console.warn(
        `Page copy not indexed: couldn't read ${siteUrl} (${error instanceof Error ? error.message : error}). ` +
          "Start the site (pnpm dev) and re-run to include it.",
      );
    }
    let done = 0;
    for (const entry of entries) {
      await session.upsertKnowledge({ ...entry, status: "published" });
      process.stdout.write(`\rindexed ${++done}/${entries.length}`);
    }
    console.log(`\nGrenada Marine knowledge: ${entries.length} published entries.`);
  } finally {
    await engine.close();
  }
}

async function provision(engine: ChatbotEngine): Promise<string> {
  const grenada = await engine.provisionTenant({ slug: "grenada-marine", name: "Grenada Marine", plan: "free" }).catch(
    (error: { code?: string; cause?: { code?: string } }) => {
      if ((error.cause?.code ?? error.code) === "23505") {
        throw new Error(
          "Tenant grenada-marine already exists but CHATBOT_PLAYGROUND_KEY is not set. " +
            `Add its admin key to ${ENV_FILE}, or reset the database: docker compose -f infra/docker-compose.yml down -v`,
        );
      }
      throw error;
    },
  );
  const demo = await engine.provisionTenant({ slug: "demo-marina", name: "Demo Marina", plan: "free" });

  // Persist and print keys before anything that can fail (embedding), so they are never lost.
  writeEnv({ ...LOCAL_DEFAULTS, CHATBOT_PLAYGROUND_KEY: grenada.adminKey });
  console.log("\nProvisioned tenants. Keys are shown once; only hashes are stored.\n");
  console.log(`  grenada-marine  admin ${grenada.adminKey}`);
  console.log(`  grenada-marine  chat  ${grenada.chatKey}`);
  console.log(`  demo-marina     admin ${demo.adminKey}`);
  console.log(`  demo-marina     chat  ${demo.chatKey}\n`);
  console.log(`Wrote CHATBOT_PLAYGROUND_KEY and local settings to ${ENV_FILE}.\n`);

  const demoSession = await engine.connect(demo.adminKey);
  await demoSession.createKnowledge({
    kind: "manual",
    title: "Demo Marina haul-out price",
    content: "Demo Marina hauls boats for US$1 per foot. This entry exists to test tenant isolation.",
    status: "published",
  });
  return grenada.adminKey;
}

/** Adds settings to .env.local without overwriting values already there. */
function writeEnv(values: Record<string, string>) {
  const current = existsSync(ENV_FILE) ? readFileSync(ENV_FILE, "utf8") : "";
  const present = new Set(current.split(/\r?\n/).map((l) => l.split("=")[0].trim()));
  const additions = Object.entries(values)
    .filter(([k]) => !present.has(k))
    .map(([k, v]) => `${k}=${v}`);
  if (additions.length === 0) return;
  const prefix = current && !current.endsWith("\n") ? "\n" : "";
  writeFileSync(ENV_FILE, `${current}${prefix}# Knowledge assistant (written by pnpm chatbot:seed)\n${additions.join("\n")}\n`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
