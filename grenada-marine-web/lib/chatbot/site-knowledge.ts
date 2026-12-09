import type { ImportedEntry } from "@abrevon/chatbot-core";
import { termsAndConditions } from "@/content/agreements";
import { founderQuote, milestones } from "@/content/company";
import { amenities, liftingEquipment, onSite, waterfront, yardFeatures } from "@/content/facilities";
import { paymentTerms, rateGroups, rateSheet, type RateTable } from "@/content/rates";
import { services } from "@/content/services";
import { facts, site } from "@/content/site";

/**
 * Turns the website's verified content (content/*.ts) into knowledge entries
 * for the Grenada Marine assistant. Nothing here is new information: every
 * sentence is assembled from the same typed data the pages render, so the
 * assistant and the website cannot disagree. Re-run `pnpm chatbot:seed` after
 * editing content; entries update in place by `importKey`.
 */

const list = (items: readonly string[]) => items.map((i) => `- ${i}`).join("\n");

function rateTableText(t: RateTable): string {
  const rows = t.rows.map((r) => {
    const label = r.note ? `${r.item} (${r.note})` : r.item;
    const price = Array.isArray(r.price)
      ? r.price.map((p, i) => `${t.columns?.[i] ?? `Option ${i + 1}`}: ${p}`).join("; ")
      : r.price;
    return `- ${label}: ${price}${r.verify ? " (to be confirmed with the office)" : ""}`;
  });
  return [t.caption ? `${t.caption}:` : null, ...rows].filter(Boolean).join("\n");
}

export function siteKnowledge(): ImportedEntry[] {
  const entries: ImportedEntry[] = [];

  /* Services: one article per service page. */
  for (const s of services) {
    entries.push({
      importKey: `service:${s.slug}`,
      kind: "article",
      title: s.name,
      category: "Services",
      url: `/services/${s.slug}`,
      content: [
        `# ${s.name}`,
        s.summary,
        ...s.intro,
        `## What's included\n\n${list(s.items.map((i) => (i.detail ? `${i.name}: ${i.detail}` : i.name)))}`,
        s.goodToKnow.length ? `## Good to know\n\n${list(s.goodToKnow)}` : "",
        s.brands?.length ? `## Brands we work with\n\n${s.brands.join(", ")}.` : "",
      ]
        .filter(Boolean)
        .join("\n\n"),
    });
  }

  /* Rates: one entry per rate group, so answers cite the right table. */
  for (const g of rateGroups) {
    entries.push({
      importKey: `rates:${g.id}`,
      kind: "policy",
      title: `Rates — ${g.title}`,
      category: "Rates",
      url: `/rates#${g.id}`,
      content: [
        `# ${g.title} rates`,
        `${g.intro} All prices in ${rateSheet.currency}, from the ${rateSheet.title} effective ${rateSheet.effective}.`,
        ...g.tables.map(rateTableText),
        g.footnotes?.length ? list(g.footnotes) : "",
      ]
        .filter(Boolean)
        .join("\n\n"),
    });
  }

  entries.push({
    importKey: "payment-terms",
    kind: "policy",
    title: "Deposits, payment and accounts",
    category: "Rates",
    url: "/rates",
    content: [
      "# Deposits",
      list(paymentTerms.deposits.map((d) => `${d.label}: ${d.value} (non-refundable)`)),
      "# Accepted payment methods",
      `${list(paymentTerms.accepted)}\n\nNot accepted: ${paymentTerms.notAccepted}`,
      "# Account conditions",
      list(paymentTerms.conditions),
    ].join("\n\n"),
  });

  /* Facilities. */
  entries.push({
    importKey: "facilities",
    kind: "article",
    title: "Facilities and equipment",
    category: "Facilities",
    url: "/facilities",
    content: [
      "# Lifting equipment",
      list(liftingEquipment.map((e) => `${e.label}: ${e.value}${e.unit ? ` ${e.unit}` : ""}`)),
      "# The yard",
      list(yardFeatures),
      "# Waterfront",
      list(waterfront.map((w) => `${w.label}: ${w.value}${w.unit ? ` ${w.unit}` : ""}`)),
      "# On site",
      list(onSite.map((o) => `${o.name} (${o.kind}): ${o.detail}`)),
      "# Amenities",
      list(amenities),
    ].join("\n\n"),
  });

  /* Contact, location and hours. */
  entries.push({
    importKey: "contact",
    kind: "policy",
    title: "Contact details, location and office hours",
    category: "Visiting",
    url: "/plan-your-visit",
    content: [
      `# Contact ${site.name}`,
      list([
        `Office phone: ${site.contact.phone}`,
        `Mobile: ${site.contact.mobile}`,
        `Customer service email: ${site.contact.customerService}`,
        `General email: ${site.contact.info}`,
      ]),
      "# Location",
      `${site.address.street}, ${site.address.locality}, ${site.address.country}. Postal address: ${site.address.postal}. Coordinates: ${site.coordinates.display}.`,
      "# Office hours",
      `${site.officeHours.days}, ${site.officeHours.hours}. ${site.officeHours.note}.`,
      `Customs and Immigration clearance on site: ${site.customsHours}.`,
    ].join("\n\n"),
  });

  /* About. */
  entries.push({
    importKey: "about",
    kind: "article",
    title: "About Grenada Marine",
    category: "About",
    url: "/about",
    content: [
      `# About ${site.name}`,
      `${site.name} (${site.legalName}) is a family-owned boatyard on ${facts.acres} acres of beachfront at St. David's Harbour on Grenada's south-east coast, with around ${facts.employees} employees and storage for around ${facts.storageCapacity} yachts.`,
      "# History",
      list(milestones.map((m) => `${m.year} — ${m.title}: ${m.text}`)),
      `“${founderQuote.text}” — ${founderQuote.name}, ${founderQuote.role}`,
    ].join("\n\n"),
  });

  /* Terms and conditions, one entry per section. */
  for (const s of termsAndConditions.sections) {
    entries.push({
      importKey: `terms:${s.heading.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
      kind: "policy",
      title: `Terms and Conditions — ${s.heading}`,
      category: "Terms",
      url: "/terms",
      content: `# ${s.heading}\n\n${list(s.clauses)}`,
    });
  }

  /* FAQs for the most common questions; answers quote the data above. */
  const faq = (importKey: string, title: string, content: string, url: string, category: string) =>
    entries.push({ importKey: `faq:${importKey}`, kind: "faq", title, content, url, category });

  const deposit = (label: string) => paymentTerms.deposits.find((d) => d.label.includes(label))?.value;
  faq(
    "haul-deposit",
    "How much is the haul reservation deposit?",
    `A non-refundable haul reservation deposit secures your date: ${deposit("monohull")} for monohulls and ${deposit("multihull")} for multihulls.`,
    "/rates",
    "Rates",
  );
  faq(
    "max-size",
    "What size of boat can you haul?",
    `The Marine Travelift lifts up to ${facts.travelliftTons} tons with a maximum beam of ${facts.maxBeamFt} ft. Haul and launch rates are published for boats up to 64 ft; for vessels over 64 ft, please contact the office.`,
    "/services/haul-out-and-launching",
    "Haul-out",
  );
  faq(
    "office-hours",
    "What are your office hours?",
    `The office is open ${site.officeHours.days}, ${site.officeHours.hours}. ${site.officeHours.note}. Customs and Immigration are on site ${site.customsHours}.`,
    "/plan-your-visit",
    "Visiting",
  );
  faq(
    "payment-methods",
    "Which payment methods do you accept?",
    `Accepted: ${paymentTerms.accepted.join(", ")}. Not accepted: ${paymentTerms.notAccepted}`,
    "/rates",
    "Rates",
  );
  faq(
    "contact",
    "How do I contact the office?",
    `Call ${site.contact.phone} (mobile ${site.contact.mobile}) or email ${site.contact.customerService}.`,
    "/plan-your-visit",
    "Visiting",
  );
  faq(
    "booking-notice",
    "How much notice do I need to give for a haul-out?",
    "Please give the office at least 30 days' notice of your intended haul and launch dates so the lift can be scheduled. Hauls and launches run Monday to Friday. You can request a haul date online on the booking page.",
    "/book",
    "Haul-out",
  );

  return entries;
}

export const SITE_TENANT_SLUG = "grenada-marine";

/** Assistant settings for the Grenada Marine tenant, in the site's voice. */
export const siteAssistantConfig = {
  assistant: {
    name: "Yard Assistant",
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
  answering: {
    instructions:
      "Write for yacht owners, captains and crews. Be specific and practical, use proper marine terms, and avoid marketing language. All prices are in US dollars unless stated.",
  },
};
