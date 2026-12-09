import type { ImportedEntry } from "@abrevon/chatbot-core";
import { site } from "@/content/site";
import { grenadaMarineKnowledge } from "./site-entries";

/**
 * Turns the website's verified content (content/*.ts) into knowledge entries
 * for the Grenada Marine assistant. Nothing here is new information: every
 * sentence is assembled from the same typed data the pages render, so the
 * assistant and the website cannot disagree. Re-run `pnpm chatbot seed` after
 * editing content; entries update in place by `importKey`.
 *
 * Common visitor questions are Q&A (faq) entries. The first wording is the
 * title shown as the source; further wordings become `aliases`, which are
 * embedded with the answer and used to check that the visitor really asked
 * that question.
 */
export function siteKnowledge(): ImportedEntry[] {
  return grenadaMarineKnowledge().map((e) => {
    const aliases = e.kind === "qa" && e.question ? (e.question.match(/[^?]+\?/g) ?? []).map((q) => q.trim()).slice(1) : [];
    return {
      importKey: e.externalKey,
      kind: e.kind === "qa" ? "faq" : e.kind === "policy" ? "policy" : "article",
      title: e.title,
      content: e.content,
      category: e.category ?? null,
      url: e.url ?? null,
      metadata: { ...(e.source ? { source: e.source } : {}), ...(aliases.length ? { aliases } : {}) },
    };
  });
}

export const SITE_TENANT_SLUG = "grenada-marine";

/** Assistant settings for the Grenada Marine tenant, in the site's voice. */
export const siteAssistantConfig = {
  assistant: {
    name: "Jason",
    greeting:
      "Ask about hauling, storage, rates, facilities or planning your visit. I answer from Grenada Marine's published information and show you where it came from.",
    inputPlaceholder: "e.g. What's the deposit to haul a catamaran?",
    suggestedQuestions: [
      "How much is the haul reservation deposit?",
      "What size of boat can you haul?",
      "What are your office hours?",
      "Which payment methods do you accept?",
    ],
    fallbackMessage: `I couldn't find that in Grenada Marine's published information, so I won't guess. The office can help: call ${site.contact.phone} or email ${site.contact.customerService}.`,
    disclaimer: "Answers come from Grenada Marine's published information. Please confirm prices and dates with the office.",
  },
  retrieval: {
    // Tuned with `pnpm chatbot:eval`. Precision over recall: a fallback with related links is
    // safe, a confident wrong answer is not. Similarity scales differ per embedding model.
    topK: 5,
    minSimilarity: 0.5,
    confidentSimilarity: process.env.EMBEDDING_PROVIDER === "openai" ? 0.72 : 0.68,
  },
  scope: {
    outOfScopeMessage:
      "I can only help with questions about Grenada Marine — haul-outs, storage, yard services, rates, facilities and policies. For anything else, our office team may be able to point you in the right direction.",
  },
  answering: {
    instructions:
      "Write for yacht owners, captains and crews. Be specific and practical, use proper marine terms, and avoid marketing language. All prices are in US dollars unless stated.",
  },
};
