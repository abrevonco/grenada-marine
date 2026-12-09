/**
 * Chatbot operations CLI (platform operator). Usage: pnpm chatbot <command> [--flags]
 *
 *   setup                         Migrate, create the Grenada Marine tenant if missing, seed site content,
 *                                 and write the publishable key to .env.local. Safe to re-run.
 *   migrate                       Apply database migrations.
 *   tenant:create --slug --name [--plan free|paid]
 *   tenant:plan   --slug --plan free|paid
 *   tenant:list
 *   key:create    --slug --kind publishable|secret [--label]
 *   seed          [--slug grenada-marine]          Import content/*.ts as published knowledge.
 *   reindex       [--slug grenada-marine]          Re-embed pending, failed or out-of-date entries.
 *   ingest        --url <url> [--slug] [--max-pages 10] [--publish]
 *   ask           "question" [--slug] [--mode extractive|llm]
 *
 * Reads .env.local / .env. With PGlite (no DATABASE_URL), stop `pnpm dev` first:
 * the embedded database allows one process at a time.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createEngineFromEnv } from "@abrevon/chatbot-core";
import { SITE_TENANT_SLUG, siteAssistantConfig, siteKnowledge } from "../lib/chatbot/site-knowledge";

for (const file of [".env.local", ".env"]) {
  if (existsSync(file)) process.loadEnvFile(file);
}

const [command, ...rest] = process.argv.slice(2);
const flags: Record<string, string | true> = {};
const positional: string[] = [];
for (let i = 0; i < rest.length; i++) {
  const a = rest[i];
  if (a.startsWith("--")) {
    const next = rest[i + 1];
    if (next && !next.startsWith("--")) {
      flags[a.slice(2)] = next;
      i++;
    } else {
      flags[a.slice(2)] = true;
    }
  } else positional.push(a);
}
const str = (name: string, fallback?: string) => {
  const v = flags[name];
  if (typeof v === "string") return v;
  if (fallback !== undefined) return fallback;
  throw new Error(`--${name} is required`);
};

function upsertEnvLocal(name: string, value: string) {
  const file = path.resolve(".env.local");
  const current = existsSync(file) ? readFileSync(file, "utf8") : "";
  if (new RegExp(`^${name}=.+$`, "m").test(current)) return false;
  const next = new RegExp(`^${name}=$`, "m").test(current)
    ? current.replace(new RegExp(`^${name}=$`, "m"), `${name}=${value}`)
    : `${current}${current && !current.endsWith("\n") ? "\n" : ""}${name}=${value}\n`;
  writeFileSync(file, next);
  return true;
}

async function main() {
  if (!command || command === "help" || command === "--help") {
    console.log(readFileSync(new URL(import.meta.url), "utf8").split("*/")[0]);
    return;
  }
  const engine = await createEngineFromEnv(process.env);
  console.log(`chatbot: ${engine.databaseKind} database, embeddings ${engine.embeddings.id}, LLM providers [${[...engine.llmProviders.keys()].join(", ") || "none"}]`);
  try {
    switch (command) {
      case "migrate": {
        const r = await engine.migrate();
        console.log(r.applied.length ? `Applied: ${r.applied.join(", ")}` : "Database is up to date.");
        break;
      }
      case "setup": {
        let tenant = await engine.tenants.findBySlug(SITE_TENANT_SLUG);
        if (!tenant) {
          // Local development gets the paid plan so both answer modes can be tried.
          tenant = await engine.tenants.createTenant({
            slug: SITE_TENANT_SLUG,
            name: "Grenada Marine",
            plan: (str("plan", "paid") as "free" | "paid"),
          });
          const ctx = { tenant, actor: "system" as const };
          await engine.settings.update(ctx, siteAssistantConfig);
          const pk = await engine.tenants.issueApiKey(tenant.id, "publishable", "website widget");
          const sk = await engine.tenants.issueApiKey(tenant.id, "secret", "owner");
          const wrote = upsertEnvLocal("NEXT_PUBLIC_CHATBOT_KEY", pk.key);
          console.log(`\nCreated tenant "${tenant.slug}" (${tenant.plan} plan).`);
          console.log(`  Publishable key (website widget): ${pk.key}${wrote ? "  → written to .env.local" : ""}`);
          console.log(`  Secret key (admin sign-in):       ${sk.key}`);
          console.log("  Keep the secret key safe: it is shown only once. Sign in at /staff/assistant.\n");
        } else {
          console.log(`Tenant "${tenant.slug}" already exists (${tenant.plan} plan).`);
        }
        await seed(engine, SITE_TENANT_SLUG);
        break;
      }
      case "tenant:create": {
        const t = await engine.tenants.createTenant({ slug: str("slug"), name: str("name"), plan: str("plan", "free") as "free" | "paid" });
        console.log(`Created ${t.slug} (${t.id}, ${t.plan}).`);
        break;
      }
      case "tenant:plan": {
        const t = await engine.tenants.systemContext(str("slug"));
        const updated = await engine.tenants.setPlan(t.tenant.id, str("plan") as "free" | "paid");
        console.log(`${updated.slug} is now on the ${updated.plan} plan.`);
        break;
      }
      case "tenant:list": {
        for (const t of await engine.tenants.listTenants()) console.log(`${t.slug}\t${t.plan}\t${t.status}\t${t.id}`);
        break;
      }
      case "key:create": {
        const t = await engine.tenants.systemContext(str("slug"));
        const kind = str("kind") as "publishable" | "secret";
        const k = await engine.tenants.issueApiKey(t.tenant.id, kind, str("label", "") || null);
        console.log(`${kind} key for ${t.tenant.slug}: ${k.key}\n(shown once — store it now)`);
        break;
      }
      case "seed":
        await seed(engine, str("slug", SITE_TENANT_SLUG));
        break;
      case "reindex": {
        const ctx = await engine.tenants.systemContext(str("slug", SITE_TENANT_SLUG));
        const results = await engine.knowledge.reindexPending(ctx);
        const failed = results.filter((r) => r.status === "failed");
        console.log(`Re-indexed ${results.length - failed.length} entries${failed.length ? `, ${failed.length} failed:` : "."}`);
        for (const f of failed) console.log(`  ${f.entryId}: ${f.error}`);
        break;
      }
      case "ingest": {
        const ctx = await engine.tenants.systemContext(str("slug", SITE_TENANT_SLUG));
        const r = await engine.website.ingest(ctx, { url: str("url"), maxPages: Number(str("max-pages", "10")), publish: flags.publish === true });
        for (const p of r.pages) console.log(`${p.outcome.padEnd(9)} ${p.url}${p.detail ? ` — ${p.detail}` : ""}`);
        break;
      }
      case "ask": {
        const ctx = await engine.tenants.systemContext(str("slug", SITE_TENANT_SLUG));
        const r = await engine.chat.send(ctx, {
          message: positional.join(" "),
          channel: "playground",
          requestedMode: flags.mode as "extractive" | "llm" | undefined,
        });
        console.log(`\n[${r.message.mode}, ${r.message.confidence}${r.debug.fallbackReason ? ` — ${r.debug.fallbackReason}` : ""}]\n`);
        console.log(r.message.content);
        for (const [i, s] of r.message.sources.entries()) console.log(`  [${i + 1}] ${s.title}${s.url ? ` (${s.url})` : ""}`);
        console.log(`\nTop passages (query: "${r.debug.retrieval.query}", min ${r.debug.retrieval.thresholds.minSimilarity}):`);
        for (const p of r.debug.retrieval.candidates.slice(0, 5)) {
          console.log(`  ${p.score.toFixed(3)} sim=${p.similarity.toFixed(3)} kw=${p.keywordScore.toFixed(3)}  ${p.title}${p.heading ? ` › ${p.heading}` : ""}`);
        }
        break;
      }
      default:
        throw new Error(`Unknown command "${command}". Run "pnpm chatbot help".`);
    }
  } finally {
    await engine.close();
  }
}

async function seed(engine: Awaited<ReturnType<typeof createEngineFromEnv>>, slug: string) {
  const ctx = await engine.tenants.systemContext(slug);
  const items = siteKnowledge();
  console.log(`Importing ${items.length} entries from content/ (embedding with ${engine.embeddings.id})…`);
  const results = await engine.knowledge.importEntries(ctx, items, { publish: true, archiveMissing: true });
  const count = (o: string) => results.filter((r) => r.outcome === o).length;
  console.log(`Created ${count("created")}, updated ${count("updated")}, unchanged ${count("unchanged")}.`);
  const failed = (await engine.knowledge.list(ctx, { limit: 200 })).items.filter((e) => e.indexStatus === "failed");
  if (failed.length) {
    console.warn(`\n${failed.length} entries could not be indexed: ${failed[0].indexError}`);
    console.warn('Check that the embedding provider is running (e.g. "ollama serve" and "ollama pull nomic-embed-text"), then run "pnpm chatbot:reindex".');
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
