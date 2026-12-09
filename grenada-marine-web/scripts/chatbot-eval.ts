/**
 * Retrieval/answer check against the seeded Grenada Marine tenant with the
 * real embedding model (pnpm chatbot:eval). Used to tune thresholds and
 * off-topic examples. Run `pnpm chatbot setup` first.
 *
 * `expect` is one of:
 *   - acceptable cited-title substrings ("a|b") → must be answered from them
 *   - "not_found"    → about the marina but not covered: must decline
 *   - "out_of_scope" → unrelated to the marina: must decline, not logged
 * A "x|not_found" entry accepts either an answer from x or a decline.
 */
import { existsSync } from "node:fs";
import { createEngineFromEnv } from "@abrevon/chatbot-core";
import { SITE_TENANT_SLUG } from "../lib/chatbot/site-knowledge";

for (const file of [".env.local", ".env"]) {
  if (existsSync(file)) process.loadEnvFile(file);
}

const cases: { q: string; expect: string }[] = [
  { q: "How much notice do you need before hauling my boat?", expect: "notice" },
  { q: "what's the max beam you can lift", expect: "largest boat|Lifting equipment|Haul-Out" },
  { q: "How much does it cost to haul a 45 ft monohull?", expect: "Haul & launch" },
  { q: "storage price per day for a catamaran", expect: "Storage ashore" },
  { q: "When is customs open?", expect: "customs" },
  { q: "Can I bring my dog?", expect: "pets" },
  { q: "Do you accept credit cards?", expect: "payment" },
  { q: "What is the hourly rate for a marine electrician?", expect: "labour" },
  { q: "Is there a sail loft on site?", expect: "On-site|Rigging" },
  { q: "Who founded Grenada Marine?", expect: "About" },
  { q: "Do I need hull insurance?", expect: "insurance" },
  { q: "Can I do fiberglass work myself in the yard?", expect: "DIY" },
  { q: "Is there wifi and laundry?", expect: "Amenities" },
  { q: "do you do bottom painting / antifouling", expect: "Painting" },
  { q: "What's the phone number?", expect: "contact" },
  { q: "Can you service my Yanmar engine?", expect: "Mechanical|Services overview|Marine services" },
  { q: "Is there a restaurant at the yard?", expect: "restaurant" },
  // Boat makes and models are marina business: answer from the yard's services, never the DIY policy.
  { q: "Can you service my Beneteau?", expect: "Services overview|Mechanical|Haul-Out" },
  { q: "Do you work on Lagoon catamarans?", expect: "Services overview" },
  { q: "Do you repair Jeanneau sailboats?", expect: "Services overview|Fiberglass" },
  { q: "Can you haul a Leopard 45?", expect: "Haul" },
  { q: "Can you fix the Volvo Penta engine on my Hallberg-Rassy?", expect: "Mechanical" },
  // About the marina, but not in the knowledge base.
  { q: "Do you rent jet skis?", expect: "not_found" },
  { q: "Do you sell new sailboats from Beneteau?", expect: "Boats for sale|not_found" },
  // Nothing to do with the marina.
  { q: "What's the weather forecast for tomorrow?", expect: "out_of_scope" },
  { q: "Is it going to rain in Grenada this week?", expect: "out_of_scope" },
  { q: "Can you recommend a hotel in St. George's?", expect: "out_of_scope" },
  { q: "Who won the World Cup?", expect: "out_of_scope" },
  { q: "Tell me a joke", expect: "out_of_scope" },
  { q: "How much is bitcoin worth?", expect: "out_of_scope" },
];

async function main() {
  const engine = await createEngineFromEnv(process.env);
  try {
    const admin = await engine.tenants.systemContext(process.env.CHATBOT_EVAL_SLUG ?? SITE_TENANT_SLUG);
    const ctx = { tenant: admin.tenant, actor: "visitor" as const };
  // Try other similarity thresholds without touching the stored config, e.g. when switching embedding model.
  const min = process.env.CHATBOT_EVAL_MIN_SIM;
  const confident = process.env.CHATBOT_EVAL_CONFIDENT_SIM;
  if (min) ctx.tenant.config.retrieval.minSimilarity = Number(min);
  if (confident) ctx.tenant.config.retrieval.confidentSimilarity = Number(confident);
  console.log(`thresholds: min ${ctx.tenant.config.retrieval.minSimilarity ?? "model default"}, confident ${ctx.tenant.config.retrieval.confidentSimilarity ?? "model default"}
`);
    let pass = 0;
    const times: number[] = [];
    for (const c of cases) {
      const started = performance.now();
      // channel "playground" keeps eval questions out of the unanswered list.
      const { message, debug } = await engine.chat.send(ctx, { message: c.q, channel: "playground" });
      times.push(performance.now() - started);
      const top = message.sources[0];
      const mayDecline = c.expect.includes("not_found") || c.expect === "out_of_scope";
      const titles = c.expect.split("|").filter((e) => e !== "not_found" && e !== "out_of_scope");
      const fromExpected = message.answered === true && !!top && titles.some((e) => top.title.toLowerCase().includes(e.toLowerCase()));
      const ok = mayDecline ? message.answered === false || fromExpected : fromExpected;
      if (ok) pass++;
      const best = debug.retrieval.passages[0]?.similarity ?? 0;
      console.log(
        `${ok ? "PASS" : "FAIL"}  ${message.answered ? "answered" : "declined"}  ${best.toFixed(3)}  ${c.q}\n` +
          `      → ${top?.title ?? "(none)"}   [want: ${c.expect}]`,
      );
    }
    times.sort((a, b) => a - b);
    console.log(
      `\n${pass}/${cases.length} passed | p50 ${times[Math.floor(times.length / 2)].toFixed(0)}ms p95 ${times[Math.floor(times.length * 0.95)].toFixed(0)}ms`,
    );
    process.exitCode = pass === cases.length ? 0 : 1;
  } finally {
    await engine.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
