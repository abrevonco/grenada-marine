/**
 * Builds the Grenada Marine knowledge base for the assistant from the
 * site's typed content (content/*.ts), so the assistant and the website
 * state the same facts. Q&A answers are composed from the same constants.
 *
 * Rate rows marked `verify` (ambiguous in the source PDF) are left out:
 * the assistant must not state unconfirmed prices as fact.
 */
import type { CreateKnowledgeRequest } from "@abrevon/chatbot-contracts";
import { DEFAULT_OFF_TOPIC_EXAMPLES } from "@abrevon/chatbot-core";
import { termsAndConditions } from "../content/agreements";
import { founderQuote, milestones } from "../content/company";
import { amenities, liftingEquipment, onSite, waterfront, yardFeatures } from "../content/facilities";
import { paymentTerms, rateGroups, rateSheet, type RateGroup } from "../content/rates";
import { manufacturers, services } from "../content/services";
import { facts, site } from "../content/site";

export type SeedEntry = CreateKnowledgeRequest & { externalKey: string };

const SOURCE_SITE = "grenadamarine.com";
const SOURCE_RATES = `Yard Services Rates, effective ${rateSheet.effective}`;
const SOURCE_TERMS = `Terms and Conditions (${termsAndConditions.effective})`;

const lines = (items: readonly string[]) => items.map((i) => `- ${i}`).join("\n");

function serviceEntries(): SeedEntry[] {
  return services.map((s) => ({
    externalKey: `service:${s.slug}`,
    kind: "manual",
    title: s.name,
    category: "Services",
    source: SOURCE_SITE,
    url: `/services/${s.slug}`,
    content: [
      s.summary,
      ...s.intro,
      `## What's included\n${lines(s.items.map((i) => (i.detail ? `${i.name}: ${i.detail}.` : `${i.name}.`)))}`,
      s.goodToKnow.length ? `## Good to know\n${lines(s.goodToKnow)}` : "",
      s.brands?.length ? `## Brands\nWe work with ${s.brands.join(", ")}.` : "",
    ]
      .filter(Boolean)
      .join("\n\n"),
  }));
}

/** One entry listing every service, so general "what do you do / can you work on my boat" questions have an answer. */
function servicesOverview(): SeedEntry {
  return {
    externalKey: "service:overview",
    kind: "manual",
    title: "Services overview — what the yard does",
    category: "Services",
    source: SOURCE_SITE,
    url: "/services",
    content: [
      `${site.description}\n\n## Services offered by the yard`,
      services.map((s) => `${s.name}: ${s.summary}`).join("\n"),
    ].join("\n\n"),
  };
}

function rateContent(group: RateGroup): string {
  const parts = [`${group.intro} Prices in ${rateSheet.currency}, effective ${rateSheet.effective}.`];
  for (const table of group.tables) {
    const rows = table.rows
      .filter((r) => !r.verify)
      .map((r) => {
        // Rows repeat their table caption so each line stands alone in a chunk or excerpt.
        const item = table.caption ? `${table.caption}, ${r.item}` : r.item;
        const label = r.note ? `${item} (${r.note})` : item;
        if (Array.isArray(r.price)) {
          const cols = table.columns ?? [];
          return `${label}: ${r.price.map((p, i) => `${cols[i] ?? `Option ${i + 1}`} ${p}`).join(", ")}.`;
        }
        return `${label}: ${r.price}.`;
      });
    if (rows.length === 0) continue;
    parts.push(`${table.caption ? `## ${table.caption}\n` : ""}${rows.join("\n")}`);
  }
  if (group.footnotes?.length) parts.push(group.footnotes.join("\n"));
  return parts.join("\n\n");
}

function rateEntries(): SeedEntry[] {
  return [
    ...rateGroups.map(
      (g): SeedEntry => ({
        externalKey: `rates:${g.id}`,
        kind: "structured",
        title: `Rates — ${g.title}`,
        category: "Rates",
        source: SOURCE_RATES,
        url: `/rates#${g.id}`,
        content: rateContent(g),
      }),
    ),
    {
      externalKey: "rates:payment",
      kind: "policy",
      title: "Payment, deposits and accounts",
      category: "Rates",
      source: SOURCE_RATES,
      url: "/rates",
      content: [
        `## Deposits\n${paymentTerms.deposits.map((d) => `${d.label}: ${d.value}, non-refundable.`).join("\n")}`,
        `## Accepted payment methods\nWe accept ${paymentTerms.accepted.join(", ")}.\nNot accepted: ${paymentTerms.notAccepted}`,
        `## Conditions\n${paymentTerms.conditions.join("\n")}`,
      ].join("\n\n"),
    },
  ];
}

function facilityEntries(): SeedEntry[] {
  const spec = (s: { label: string; value: string; unit?: string }) =>
    `${s.label}: ${s.value}${s.unit ? ` ${s.unit}` : ""}.`;
  return [
    {
      externalKey: "facilities:yard",
      kind: "structured",
      title: "Lifting equipment and yard",
      category: "Facilities",
      source: SOURCE_SITE,
      url: "/facilities",
      content: [
        `## Lifting equipment\n${liftingEquipment.map(spec).join("\n")}`,
        `## The yard\n${yardFeatures.join(".\n")}.`,
        `## Waterfront\n${waterfront.map(spec).join("\n")}`,
      ].join("\n\n"),
    },
    {
      externalKey: "facilities:on-site",
      kind: "structured",
      title: "On-site businesses and services",
      category: "Facilities",
      source: SOURCE_SITE,
      url: "/facilities",
      content: onSite.map((o) => `${o.name} (${o.kind}): ${o.detail}`).join("\n"),
    },
    {
      externalKey: "facilities:amenities",
      kind: "structured",
      title: "Amenities for crews and visitors",
      category: "Facilities",
      source: SOURCE_SITE,
      url: "/facilities",
      content: `Amenities at the yard: ${amenities.join("; ")}.`,
    },
  ];
}

function companyEntries(): SeedEntry[] {
  return [
    {
      externalKey: "site:contact",
      kind: "structured",
      title: "Contact details and office hours",
      category: "Contact",
      source: SOURCE_SITE,
      url: "/plan-your-visit",
      content: [
        `Phone: ${site.contact.phone}. Mobile: ${site.contact.mobile}.`,
        `Email: ${site.contact.info} (general) or ${site.contact.customerService} (customer service).`,
        `Office hours: ${site.officeHours.days}, ${site.officeHours.hours}. ${site.officeHours.note}.`,
        `Customs and Immigration clearance on site: ${site.customsHours}.`,
      ].join("\n"),
    },
    {
      externalKey: "site:location",
      kind: "structured",
      title: "Location and how to find us",
      category: "Contact",
      source: SOURCE_SITE,
      url: "/plan-your-visit",
      content: [
        `${site.name} is on ${site.address.street}, ${site.address.locality}, ${site.address.country}, on ${facts.acres} acres of beachfront at St. David's Harbour on Grenada's south-east coast.`,
        `Coordinates: ${site.coordinates.display}.`,
        `Postal address: ${site.address.postal}.`,
      ].join("\n"),
    },
    {
      // Mirrors "Finding the yard" on /plan-your-visit.
      externalKey: "site:directions",
      kind: "manual",
      title: "Finding the yard — directions by sea and by road",
      category: "Contact",
      source: SOURCE_SITE,
      url: "/plan-your-visit",
      content: [
        "## By sea\nWe're in St. David's Harbour on Grenada's south-east coast, a bay sheltered by reefs and a headland on either side. Please call the office before you arrive so we can tell you where to go — no vessel may enter or approach the Travelift slipway unless the yard office has told you to.",
        `## By road\n${site.address.street}, ${site.address.locality} — around 45 minutes' drive from St. George's. Once you're here, we run transport to St. George's and Grand Anse for shopping and restaurants.`,
        `Directions on Google Maps: ${site.mapsUrl}`,
      ].join("\n\n"),
    },
    {
      externalKey: "company:about",
      kind: "manual",
      title: "About Grenada Marine",
      category: "About",
      source: "grenadamarine.com; All At Sea founder profile",
      url: "/about",
      content: [
        `${site.legalName}. ${site.description}`,
        `A family-owned yard with around ${facts.employees} employees and storage for approximately ${facts.storageCapacity} yachts.`,
        `## History\n${milestones.map((m) => `${m.year} — ${m.title}: ${m.text}`).join("\n")}`,
        `“${founderQuote.text}” — ${founderQuote.name}, ${founderQuote.role}.`,
        `## Manufacturers we work with\n${manufacturers.join(", ")}.`,
      ].join("\n\n"),
    },
  ];
}

function termsEntries(): SeedEntry[] {
  return termsAndConditions.sections.map((section) => ({
    externalKey: `terms:${section.heading.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
    kind: "policy",
    title: `Terms — ${section.heading}`,
    category: "Policies",
    source: SOURCE_TERMS,
    url: "/terms",
    content: section.clauses.join("\n"),
  }));
}

/** Common visitor questions with answers composed from the same facts as the site. */
function qaEntries(): SeedEntry[] {
  const qa = (key: string, question: string, answer: string, url: string, category: string, source = SOURCE_SITE): SeedEntry => ({
    externalKey: `qa:${key}`,
    kind: "qa",
    // The title (shown as the source) is the first wording; the stored question may list more.
    title: question.slice(0, question.indexOf("?") + 1) || question,
    question,
    content: answer,
    url,
    category,
    source,
  });
  const deposit = (label: string) => paymentTerms.deposits.find((d) => d.label.includes(label))?.value;
  return [
    qa(
      "office-hours",
      "What are your office hours? When are you open, and at what times?",
      `The office is open ${site.officeHours.days}, ${site.officeHours.hours}, and closed 12:00 – 1:00 pm for lunch.`,
      "/plan-your-visit",
      "Contact",
    ),
    qa(
      "contact",
      "How can I contact the yard? What is your phone number or email?",
      `Call ${site.contact.phone} (mobile ${site.contact.mobile}) or email ${site.contact.info}.`,
      "/plan-your-visit",
      "Contact",
    ),
    qa(
      "location",
      "Where is the marina located? What's the address?",
      `${site.name} is on ${site.address.street}, ${site.address.locality}, on St. David's Harbour on Grenada's south-east coast (${site.coordinates.display}).`,
      "/plan-your-visit",
      "Contact",
    ),
    qa(
      "max-size",
      "What is the largest boat you can haul?",
      `Our Marine Travelift lifts up to ${facts.travelliftTons} tons with a maximum beam of ${facts.maxBeamFt} ft. For vessels over 64 ft, please contact the office.`,
      "/services/haul-out-and-launching",
      "Services",
    ),
    qa(
      "notice",
      "How much notice do you need to haul out?",
      "Please give the office at least 30 days' notice of your intended haul and launch dates so the lift can be scheduled.",
      "/services/haul-out-and-launching",
      "Services",
      SOURCE_TERMS,
    ),
    qa(
      "deposit",
      "Is there a deposit to reserve a haul-out?",
      `Yes. A non-refundable haul reservation deposit secures your date: ${deposit("monohull")} for monohulls and ${deposit("multihull")} for multihulls.`,
      "/rates",
      "Rates",
      SOURCE_RATES,
    ),
    qa(
      "weekend-launch",
      "Do you haul or launch on weekends?",
      "Launches are scheduled Monday to Friday only. Weekend and public-holiday moves can be considered case by case, at an additional charge.",
      "/services/haul-out-and-launching",
      "Services",
    ),
    qa(
      "customs",
      "Can I clear customs and immigration at the yard?",
      `Yes. Customs and Immigration clear on site ${site.customsHours}.`,
      "/facilities",
      "Facilities",
    ),
    qa(
      "storage-capacity",
      "How many boats can you store?",
      `We have storage ashore for approximately ${facts.storageCapacity} yachts, arranged by boat type, with one-piece steel cradles and tie-down anchors throughout the yard.`,
      "/services/storage-and-hurricane-season",
      "Services",
    ),
    qa(
      "diy",
      "Can boat owners do their own DIY work on their boat in the yard?",
      "Boat owners, skippers and crew may work on their own boats, but must tell the boatyard what work they plan before starting. Heavy sanding, grinding, welding, peeling, fiberglass work, sandblasting, spraying, steel grinding and osmosis-type projects are not permitted, and outside contractors are not allowed.",
      "/terms",
      "Policies",
      SOURCE_TERMS,
    ),
    qa(
      "insurance",
      "Do I need insurance to store my boat?",
      "Yes. Yachts must be covered with adequate insurance, both liability and hull.",
      "/terms",
      "Policies",
      SOURCE_TERMS,
    ),
    qa(
      "pets",
      "Are pets allowed in the yard? Can I bring my dog?",
      "Yes, pets must be on a leash at all times and walked in the area the boatyard designates. Owners clean up after their pets.",
      "/terms",
      "Policies",
      SOURCE_TERMS,
    ),
    qa(
      "payment-methods",
      "What payment methods do you accept? Do you take credit cards?",
      `We accept ${paymentTerms.accepted.join(", ")}. We don't accept ${paymentTerms.notAccepted.toLowerCase()}`,
      "/rates",
      "Rates",
      SOURCE_RATES,
    ),
    qa(
      "restaurant",
      "Is there a restaurant at the yard?",
      `Yes — ${onSite[0].name}, a ${onSite[0].kind.toLowerCase()} on the beach.`,
      "/facilities",
      "Facilities",
    ),
  ];
}

export function grenadaMarineKnowledge(): SeedEntry[] {
  return [
    servicesOverview(),
    ...serviceEntries(),
    ...rateEntries(),
    ...facilityEntries(),
    ...companyEntries(),
    ...termsEntries(),
    ...qaEntries(),
  ];
}

export const grenadaMarineConfig = {
  // Tuned for nomic-embed-text with pnpm chatbot:eval. Precision over recall:
  // a fallback with related links is safe, a confident wrong answer is not.
  minScore: 0.68,
  floorScore: 0.5,
  suggestedQuestions: [
    "How much notice do you need to haul out?",
    "What is the largest boat you can haul?",
    "What are your office hours?",
  ],
  fallbackMessage: "I couldn't find that in Grenada Marine's published information, so I won't guess.",
  offTopicExamples: DEFAULT_OFF_TOPIC_EXAMPLES,
  outOfScopeMessage:
    "I can only help with questions about Grenada Marine — haul-outs, storage, yard services, rates, facilities and policies. For anything else, our office team may be able to point you in the right direction.",
  contactEmail: site.contact.info,
  contactPhone: site.contact.phone,
};
