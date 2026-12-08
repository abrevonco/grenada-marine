/**
 * Transcribed from "Grenada Marine / 12N Yard Services Rates — Effective
 * January 1st, 2025" (public/documents/grenada-marine-rate-sheet-2025.pdf).
 * All prices in USD. Wording is kept close to the source so the office can
 * check it line by line. Rows marked `verify` were ambiguous in the PDF's
 * two-column layout and must be confirmed before publishing.
 *
 * CONTENT GAP: no 2026 rate sheet has been published. Replace this file
 * when one is issued and update `rateSheet.effective`.
 */

export const rateSheet = {
  title: "Yard Services Rates",
  effective: "1 January 2025",
  effectiveISO: "2025-01-01",
  currency: "USD",
  pdf: "/documents/grenada-marine-rate-sheet-2025.pdf",
} as const;

export type RateRow = {
  item: string;
  note?: string;
  /** Single price, or one price per column when the group has columns. */
  price: string | string[];
  verify?: boolean;
};

export type RateGroupId =
  | "haul-launch"
  | "dock"
  | "storage"
  | "storage-services"
  | "general"
  | "specialty"
  | "labour";

export type RateTable = {
  caption?: string;
  columns?: string[];
  rows: RateRow[];
};

export type RateGroup = {
  id: RateGroupId;
  title: string;
  intro: string;
  tables: RateTable[];
  footnotes?: string[];
};

export const rateGroups: RateGroup[] = [
  {
    id: "haul-launch",
    title: "Haul & launch",
    intro:
      "Marine Travelift, maximum lift 70 tons, maximum beam 31 ft. Priced per foot of chargeable length.",
    tables: [
      {
        caption: "Haul & launch (combined)",
        rows: [
          { item: "0 – 49 ft", price: "$7.50 / ft" },
          { item: "50 – 54 ft", price: "$8.00 / ft" },
          { item: "55 – 59 ft", price: "$10.00 / ft" },
          { item: "60 – 64 ft", price: "$12.00 / ft" },
        ],
      },
      {
        caption: "On haul-out",
        columns: ["Monohull", "Multihull"],
        rows: [
          { item: "Chocking", price: ["$1.50 / ft", "$1.50 / ft"] },
          { item: "Pressure washing", price: "$2.25 / ft" },
          { item: "Heavy scrub / pressure wash", price: ["$3.50 / ft", "$4.50 / ft"] },
        ],
      },
    ],
    footnotes: [
      "Vessels over 64 ft: please contact the office.",
      "Non-refundable haul reservation deposit: US$500 monohulls, US$700 multihulls.",
    ],
  },
  {
    id: "dock",
    title: "Dock & moorings",
    intro: "Alongside berthing, the service dock and time in the Travelift slings.",
    tables: [
      {
        rows: [
          { item: "Moorings", price: "$10.00 / day" },
          { item: "In-sling / hoist time", note: "Exclusive of haul", price: "$200 / hour" },
          { item: "Alongside berthing", price: "$1.00 / ft / day" },
          { item: "Service dock", note: "Exclusive of utilities", price: "$100.00 / day" },
          { item: "Travelift dock", note: "After the first hour", price: "$85.00 / hour" },
        ],
      },
    ],
  },
  {
    id: "storage",
    title: "Storage ashore",
    intro:
      "Daily rates by length, with lower rates for stays beyond 120 days. Calculated on chargeable length overall, including bowsprits, davits and other extrusions.",
    tables: [
      {
        caption: "Storage, 0 – 120 days",
        columns: ["Monohull", "Multihull"],
        rows: [
          { item: "Up to 35 ft", price: ["$0.50 / ft / day", "$0.55 / ft / day"] },
          { item: "36 – 45 ft", price: ["$0.60 / ft / day", "$0.60 / ft / day"] },
          { item: "46 – 55 ft", price: ["$0.65 / ft / day", "$0.85 / ft / day"] },
          { item: "56 ft and above", price: ["$0.75 / ft / day", "$0.90 / ft / day"] },
        ],
      },
      {
        caption: "Storage, 121 days and over",
        columns: ["Monohull", "Multihull"],
        rows: [
          { item: "Up to 35 ft", price: ["$0.45 / ft / day", "$0.50 / ft / day"] },
          { item: "36 – 45 ft", price: ["$0.55 / ft / day", "$0.60 / ft / day"] },
          { item: "46 – 55 ft", price: ["$0.60 / ft / day", "$0.80 / ft / day"] },
          { item: "56 ft and above", price: ["$0.70 / ft / day", "$0.85 / ft / day"] },
        ],
      },
      {
        caption: "Chocking & cradles",
        rows: [
          { item: "Chocking, monohull", price: "$1.50 / ft / month" },
          { item: "Chocking, multihull", price: "$1.50 / ft / month" },
          {
            item: "Cradle storage",
            note: "Minimum 4 months, minimum charge 40 ft, exclusive of chocking",
            price: "$7.00 / ft / month",
          },
          { item: "Boat cradle system set-up fee", price: "$5.00 / ft" },
        ],
      },
    ],
    footnotes: ["Cradle reservation deposit: US$500, non-refundable."],
  },
  {
    id: "storage-services",
    title: "Utilities & storage services",
    intro: "Power, water and the checks and services that keep a stored boat in good order.",
    tables: [
      {
        rows: [
          { item: "Electricity", note: "Regular plug-in, under 5 kWh/day", price: "$10.00 / day" },
          { item: "Electricity", note: "Heavy load: air-conditioning or dehumidifier", price: "$12.00 / day" },
          { item: "Water", price: "$0.15 / gal" },
          { item: "Liveaboard", price: "$10.00 / person / day" },
          { item: "Mast removal & restepping", price: "Assessed individually" },
          { item: "Mast storage", note: "Masts up to 60 ft", price: "$100.00 / month" },
          { item: "Mast storage", note: "Masts over 60 ft", price: "$150.00 / month" },
          { item: "Battery check", note: "Fewer than 5 batteries", price: "$50.00 / check", verify: true },
          { item: "Battery check", note: "6 – 12 batteries", price: "$100.00 / check", verify: true },
          { item: "Battery check", note: "More than 12 batteries", price: "Assessed individually", verify: true },
          { item: "Boat caretaking", note: "Check only", price: "$80.00 / check" },
          { item: "Scaffolding for owner's work", note: "Set-up & weekly", price: "$35.00" },
        ],
      },
    ],
    footnotes: [
      "Only owners, skippers and crew may work on boats in the yard. Heavy sanding, grinding, welding, peeling, fibreglass work, sandblasting, spraying, steel grinding and osmosis projects are not permitted.",
    ],
  },
  {
    id: "general",
    title: "General services",
    intro: "Antifouling, polishing and customs paperwork.",
    tables: [
      {
        rows: [
          { item: "Bottom painting, under 40 ft", note: "Labour only — monohull", price: "$7.50 / sq ft" },
          { item: "Bottom painting, under 40 ft", note: "Labour only — multihull", price: "$9.00 / sq ft" },
          {
            item: "Bottom painting, 40 ft and over",
            note: "Labour only",
            price: "Greater of the rate above or $0.85 / ft",
          },
          { item: "Hull polishing", price: "By estimate" },
          { item: "Customs broker fees", note: "Approximate, including C14 preparation", price: "$56.00 / transaction" },
          { item: "C14 customs form", note: "Preparation only", price: "$25.00 / form" },
          { item: "Saildrive preparation & painting", note: "Materials included", price: "$125.00 each" },
          { item: "Shaft, prop & P-bracket polishing", note: "Materials included", price: "$125.00 each" },
          { item: "Outboard storage", price: "$25.00 / month" },
        ],
      },
    ],
  },
  {
    id: "specialty",
    title: "Specialty work",
    intro: "Quoted per project, exclusive of materials.",
    tables: [
      {
        rows: [
          { item: "Painting, finishing & varnishing", price: "By estimate" },
          { item: "Composite & exotic materials", price: "By estimate" },
          { item: "Fibreglass & gelcoat repairs", price: "By estimate" },
          { item: "Woodwork & carpentry", price: "By estimate" },
        ],
      },
    ],
    footnotes: [
      "Osmosis, Awlgrip, extensive jobs, design and fabrication and other special projects are by estimate only.",
    ],
  },
  {
    id: "labour",
    title: "Hourly labour",
    intro: "Trade rates, exclusive of materials.",
    tables: [
      {
        rows: [
          { item: "Rigger", price: "$65.00 / hour" },
          { item: "Rigger's assistant", price: "$55.00 / hour" },
          { item: "Marine electrician — specialist", price: "$85.00 / hour" },
          { item: "Marine electrician", price: "$65.00 / hour" },
          { item: "Plumbing", note: "Surcharge for grey/black water projects", price: "$50.00 / hour" },
          { item: "Marine mechanic — specialist", price: "$85.00 / hour" },
          { item: "Marine mechanic", price: "$65.00 / hour" },
          { item: "Metal shop specialist", price: "$75.00 / hour" },
          { item: "Metal shop assistant", price: "$37.50 / hour" },
        ],
      },
    ],
    footnotes: ["A minimum charge of US$200 applies to all off-site work."],
  },
];

export function getRateGroup(id: RateGroupId): RateGroup {
  const group = rateGroups.find((g) => g.id === id);
  if (!group) throw new Error(`Unknown rate group: ${id}`);
  return group;
}

export const paymentTerms = {
  deposits: [
    { label: "Haul reservation — monohull", value: "US$500" },
    { label: "Haul reservation — multihull", value: "US$700" },
    { label: "Cradle reservation", value: "US$500" },
  ],
  accepted: [
    "Visa and Mastercard",
    "EC, US or Euro cash",
    "Bank draft or wire transfer",
    "Certified cheques",
    "Travellers cheques",
  ],
  notAccepted: "Personal foreign cheques, postal orders and cash in other currencies.",
  conditions: [
    "Final accounts are settled in full before a boat is launched. Wire transfers must be received locally before release — allow 3 to 7 days.",
    "Every boat in the yard leaves an imprint of a valid credit card and a signed Terms and Conditions form.",
    "Storage charges are due on the first of each month and are taken from the card on file.",
    "Boats carried over from the previous calendar year move to the current year's rates.",
    "The yard cannot guarantee completion of all work within a requested timeframe.",
  ],
} as const;

/**
 * Numeric mirror of the per-foot rates above, used by the rate finder.
 * Keep in step with `rateGroups` when the rate sheet changes.
 */
export const rateCalc = {
  haulLaunch: [
    { maxFt: 49.99, perFt: 7.5 },
    { maxFt: 54.99, perFt: 8 },
    { maxFt: 59.99, perFt: 10 },
    { maxFt: 64.99, perFt: 12 },
  ],
  chockingPerFt: { mono: 1.5, multi: 1.5 },
  pressureWashPerFt: 2.25,
  storagePerFtDay: {
    short: [
      { maxFt: 35, mono: 0.5, multi: 0.55 },
      { maxFt: 45, mono: 0.6, multi: 0.6 },
      { maxFt: 55, mono: 0.65, multi: 0.85 },
      { maxFt: Infinity, mono: 0.75, multi: 0.9 },
    ],
    long: [
      { maxFt: 35, mono: 0.45, multi: 0.5 },
      { maxFt: 45, mono: 0.55, multi: 0.6 },
      { maxFt: 55, mono: 0.6, multi: 0.8 },
      { maxFt: Infinity, mono: 0.7, multi: 0.85 },
    ],
  },
  deposit: { mono: 500, multi: 700 },
  maxBeamFt: 31,
} as const;
