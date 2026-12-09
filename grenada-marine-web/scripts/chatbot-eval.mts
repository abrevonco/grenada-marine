/**
 * Retrieval/answer check against the seeded Grenada Marine tenant with the
 * real embedding model (pnpm chatbot:eval). Used to tune thresholds and
 * off-topic examples.
 *
 * `expect` is one of:
 *   - acceptable cited-title substrings ("a|b") → must be answered from them
 *   - "not_found"    → about the marina but not covered: fallback, logged
 *   - "out_of_scope" → unrelated to the marina: scope message, not logged
 */
import { createChatbotEngine, OllamaEmbedder } from "@abrevon/chatbot-core";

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

const engine = createChatbotEngine({
  databaseUrl: process.env.CHATBOT_DATABASE_URL ?? "postgres://chatbot_app:chatbot_app@localhost:5433/chatbot",
  embedder: new OllamaEmbedder({ baseUrl: process.env.OLLAMA_URL, model: process.env.CHATBOT_EMBEDDING_MODEL }),
});

try {
  const session = await engine.connect(process.env.CHATBOT_PLAYGROUND_KEY);
  let pass = 0;
  for (const c of cases) {
    const { message } = await session.sendMessage({ message: c.q, channel: "api" });
    const cited = message.citations[0];
    const ok =
      c.expect === "not_found" || c.expect === "out_of_scope"
        ? message.outcome === c.expect
        : message.outcome === "answered" &&
          !!cited &&
          c.expect.split("|").some((e) => cited.title.toLowerCase().includes(e.toLowerCase()));
    if (ok) pass++;
    const top = cited ?? message.related[0];
    console.log(
      `${ok ? "PASS" : "FAIL"}  ${message.outcome.padEnd(12)}  ${top ? top.score.toFixed(3) : "  -  "}  ${c.q}\n` +
        `      → ${top?.title ?? "(none)"}   [want: ${c.expect}]`,
    );
  }
  console.log(`\n${pass}/${cases.length} passed`);
} finally {
  await engine.close();
}
