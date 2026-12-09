import type { Plan } from "@abrevon/chatbot-contracts";
import type { TenantContext } from "../src/domain/types";
import type { ChatbotEngine } from "../src/engine";

let counter = 0;

export async function makeTenant(engine: ChatbotEngine, plan: Plan = "free", config: Record<string, unknown> = {}) {
  const slug = `tenant-${Date.now().toString(36)}-${++counter}`;
  const tenant = await engine.tenants.createTenant({ slug, name: `Marina ${counter}`, plan, config: config as never });
  const pk = await engine.tenants.issueApiKey(tenant.id, "publishable");
  const sk = await engine.tenants.issueApiKey(tenant.id, "secret");
  const admin: TenantContext = { tenant, actor: "admin" };
  const visitor: TenantContext = { tenant, actor: "visitor" };
  return { tenant, admin, visitor, pk: pk.key, sk: sk.key };
}

export const marinaKnowledge = [
  {
    kind: "faq" as const,
    title: "How much is the haul reservation deposit?",
    content: "A non-refundable haul reservation deposit secures your date: US$500 for monohulls, US$700 for multihulls.",
    category: "Haul-out",
    url: "/services/haul-out-and-launching",
    status: "published" as const,
  },
  {
    kind: "article" as const,
    title: "Haul-Out & Launching",
    content: [
      "# Haul-Out & Launching",
      "Moving boats on and off the hard is the core of what we do. The Marine Travelift lifts up to 70 tons with a maximum beam of 31 feet.",
      "Once your boat is hauled, the crew pressure-washes the hull and moves her to her designated spot. She is then chocked on stands or in a cradle and strapped down to ground anchors.",
      "Hauls and launches run Monday to Friday. Please give the office at least 30 days' notice of your intended haul and launch dates.",
    ].join("\n\n"),
    category: "Services",
    url: "/services/haul-out-and-launching",
    status: "published" as const,
  },
  {
    kind: "policy" as const,
    title: "Office hours",
    content: "The office is open Monday to Friday, 8:00 am to 5:00 pm, closed 12:00 to 1:00 pm for lunch. Customs clearance is available Tuesday and Thursday mornings.",
    category: "Visiting",
    url: "/plan-your-visit",
    status: "published" as const,
  },
  {
    kind: "article" as const,
    title: "Restaurant",
    content: "The waterfront restaurant serves breakfast, lunch and dinner. Crews working in the yard are welcome.",
    category: "Facilities",
    url: "/facilities",
    status: "draft" as const,
  },
];

export async function seedKnowledge(engine: ChatbotEngine, admin: TenantContext) {
  const entries = [];
  for (const k of marinaKnowledge) entries.push(await engine.knowledge.create(admin, k));
  return entries;
}
