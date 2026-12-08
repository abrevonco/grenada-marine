import type { ImageKey } from "./images";
import type { RateGroupId } from "./rates";

/**
 * Service categories. Every capability listed here appears on the official
 * Services page, the 2025 rate sheet, the Terms of Service or the published
 * All At Sea profile of the yard. Nothing is listed that the yard has not
 * published itself.
 */

export type ServiceItem = { name: string; detail?: string };

export type Service = {
  slug: string;
  index: string;
  name: string;
  /** One line used in lists and the homepage index. */
  summary: string;
  /** Page headline on the detail page. */
  headline: string;
  intro: string[];
  items: ServiceItem[];
  /** Practical notes drawn from the rate sheet and Terms of Service. */
  goodToKnow: string[];
  /** Specific past work, quoted from published sources only. */
  provenance?: { text: string; source: string };
  brands?: string[];
  image?: ImageKey;
  imageCaption?: string;
  rateGroups: RateGroupId[];
  bookingService: "haul-storage" | "haul-work" | "dockage" | "estimate";
  seo: { title: string; description: string };
};

export const services: Service[] = [
  {
    slug: "haul-out-and-launching",
    index: "01",
    name: "Haul-Out & Launching",
    summary:
      "Lifting with our 70-ton Marine Travelift, pressure washing and careful placement in the yard.",
    headline: "Out of the water with care, back in when you're ready.",
    intro: [
      "Moving boats on and off the hard is the core of what we do, and it is handled by our all-Grenadian yard crew. The Marine Travelift lifts up to 70 tons with a maximum beam of 31 feet.",
      "Once your boat is hauled, the crew pressure-washes the hull and moves her to her designated spot. She is then chocked as you've arranged — on stands or in a cradle — and strapped down to anchors set in the ground.",
    ],
    items: [
      { name: "Haul & launch", detail: "Marine Travelift, max lift 70 tons, max beam 31 ft" },
      { name: "Pressure washing", detail: "Standard wash or heavy scrub on haul-out" },
      { name: "Chocking", detail: "On stands or in a one-piece steel cradle" },
      { name: "In-sling time", detail: "For inspections and short jobs while the boat is in the slings" },
      { name: "Travelift dock time", detail: "Charged by the hour after the first hour" },
      { name: "Tie-downs", detail: "Every boat in storage is strapped to ground anchors" },
    ],
    goodToKnow: [
      "Hauls and launches run Monday to Friday. Weekend and public-holiday moves can be considered case by case, at an additional charge.",
      "Please give the office at least 30 days' notice of your intended haul and launch dates so we can schedule the lift.",
      "A non-refundable haul reservation deposit secures your date: US$500 for monohulls, US$700 for multihulls.",
      "Chargeable length includes bowsprits, davits and other non-removable appendages. The yard measures every vessel on hauling.",
      "Yard accounts are settled in full before launch. If you pay by wire, the funds must be received locally first — allow 3 to 7 days.",
    ],
    image: "travelift",
    imageCaption: "A haul-out on the Marine Travelift slipway.",
    rateGroups: ["haul-launch"],
    bookingService: "haul-storage",
    seo: {
      title: "Boat Haul-Out & Launching in Grenada",
      description:
        "70-ton Marine Travelift haul-out, pressure washing and chocking at St. David's Harbour, Grenada. Max beam 31 ft. Reserve your haul date online.",
    },
  },
  {
    slug: "storage-and-hurricane-season",
    index: "02",
    name: "Storage & Hurricane Season",
    summary:
      "Space for around 250 yachts ashore, with steel cradles, tie-down anchors and storage areas arranged by boat type.",
    headline: "A secure place ashore for the months you're away.",
    intro: [
      "Grenada Marine was founded in the late 1990s, as insurers began excluding much of the northern Caribbean during hurricane season and owners looked south. Summer storage has been part of the yard's work ever since, and we now have room for around 250 yachts on the hard.",
      "Storage is laid out by boat type. Boats sit on stands or in one-piece steel cradles, and every vessel is strapped to anchors embedded in the ground. Our 60-ton Marine Travelift stacker and 25-ton Hostar stacker let the crew place and retrieve boats within the yard.",
      "While you're away, the yard can carry out caretaking and battery checks, and store your mast or outboard.",
    ],
    items: [
      { name: "Storage ashore", detail: "Daily rates, reduced after 120 days" },
      { name: "One-piece steel cradles", detail: "Minimum four-month period, 40 ft minimum charge" },
      { name: "Tie-down anchors", detail: "Installed throughout the storage areas" },
      { name: "Boat caretaking checks", detail: "Periodic inspections while you're away" },
      { name: "Battery checks" },
      { name: "Mast removal, restepping and storage" },
      { name: "Outboard storage" },
    ],
    goodToKnow: [
      "Remove, or arrange for us to remove, all canvas, biminis, covers, awnings and sails before you leave the boat.",
      "Boats may not be left plugged into shore power while unattended in storage.",
      "Leave one complete set of labelled keys, or the padlock combination, with the yard office. Dinghies and outboards must be labelled with the boat's name.",
      "A current hull and liability insurance policy is required while the boat is out of the water. Check your own policy's named-storm and location terms.",
      "Cradle reservations carry a non-refundable US$500 deposit.",
    ],
    image: "storageSquall",
    imageCaption: "The storage yard as a squall comes over the hills.",
    rateGroups: ["storage", "storage-services"],
    bookingService: "haul-storage",
    seo: {
      title: "Yacht Storage in Grenada — Cradles & Tie-Downs",
      description:
        "Storage ashore for around 250 yachts at Grenada Marine: steel cradles, ground tie-down anchors, caretaking checks and mast storage at St. David's Harbour.",
    },
  },
  {
    slug: "mechanical-and-electrical",
    index: "03",
    name: "Mechanical & Electrical",
    summary:
      "Engines, generators, drivetrains, charging systems, electronics, HVAC and plumbing.",
    headline: "Engines, power and systems, looked after by specialists.",
    intro: [
      "Our mechanics and marine electricians work on everything from routine engine servicing to electrical fault-finding and refits. Specialist technicians handle the more involved diagnostic and installation work.",
      "Plumbing, watermakers, air conditioning and electronics are covered too, so a boat with several systems that need attention can be handled under one work list and one project schedule.",
    ],
    items: [
      { name: "Marine mechanical", detail: "Engines, generators, drivetrains and saildrives" },
      { name: "Electrical systems", detail: "Charging, batteries, distribution and wiring" },
      { name: "Electronics", detail: "Navigation and instrument installations" },
      { name: "HVAC", detail: "Air conditioning and ventilation" },
      { name: "Plumbing", detail: "Fresh, grey and black water systems" },
    ],
    goodToKnow: [
      "Mechanical and electrical work is charged by the hour; specialist technicians are charged at a higher rate. Grey and black water projects carry an additional surcharge.",
      "Larger projects are quoted by estimate. Share as much detail as you can — engine make, model and serial numbers help us prepare.",
      "Off-site work carries a minimum charge of US$200.",
    ],
    brands: [
      "Volvo Penta",
      "Yanmar",
      "ZF Marine",
      "Northern Lights",
      "Fischer Panda",
      "WhisperPower",
      "Mastervolt",
      "Balmar",
      "Raymarine",
      "Sea Recovery",
      "Flexofold",
    ],
    rateGroups: ["labour"],
    bookingService: "haul-work",
    seo: {
      title: "Marine Mechanical & Electrical Services, Grenada",
      description:
        "Marine mechanics, electricians, electronics, HVAC and plumbing at Grenada Marine. Engines, generators, charging systems and refits in St. David's, Grenada.",
    },
  },
  {
    slug: "fiberglass-and-composites",
    index: "04",
    name: "Fiberglass & Composites",
    summary:
      "Structural repair, gelcoat, osmosis treatment and work in exotic composites.",
    headline: "Structural repair, from gelcoat to exotic laminates.",
    intro: [
      "Our glass shop repairs everything from gelcoat damage to structural laminate, and works with exotic composites as well as conventional fibreglass.",
      "This is work the yard has done at scale. When Hurricane Ivan struck in 2004 and toppled 32 of the 200 boats in storage, the team rebuilt 25 of them to the satisfaction of their owners, their insurers and, in some cases, their builders.",
    ],
    items: [
      { name: "Fibreglass & gelcoat repairs" },
      { name: "Exotic composite work" },
      { name: "Osmosis treatment", detail: "Assessed and quoted per boat" },
      { name: "Structural and insurance repairs" },
    ],
    goodToKnow: [
      "Composite and fibreglass work is quoted by estimate, exclusive of materials.",
      "For safety and environmental reasons, owners may not carry out fibreglass work, heavy sanding, grinding or osmosis projects themselves in the yard.",
    ],
    provenance: {
      text: "After Hurricane Ivan in 2004, the yard rebuilt 25 of the 32 boats toppled in storage.",
      source: "All At Sea, profile of Grenada Marine",
    },
    rateGroups: ["specialty"],
    bookingService: "haul-work",
    seo: {
      title: "Fibreglass & Composite Boat Repair, Grenada",
      description:
        "Fibreglass, gelcoat, osmosis and exotic composite repairs at Grenada Marine boatyard, St. David's Harbour, Grenada. Quoted by estimate.",
    },
  },
  {
    slug: "painting-and-finishing",
    index: "05",
    name: "Painting & Finishing",
    summary:
      "Awlgrip and Awlcraft topsides, antifouling, hull polishing, varnish and brightwork.",
    headline: "Topsides, bottoms and brightwork, finished properly.",
    intro: [
      "From a straightforward bottom job to a full topside respray, our paint crew handles the preparation that makes the finish last. We apply Awlgrip and Awlcraft systems and the usual range of antifouling coatings, including Coppercoat.",
      "Over the years the yard has Awlgripped Swans, Hinckleys, Catanas, Outremers and a Sunseeker 64, and refitted and repainted a pair of Spronk catamarans.",
    ],
    items: [
      { name: "Awlgrip / Awlcraft painting" },
      { name: "Antifouling application", detail: "Bottom painting priced per square foot, labour only" },
      { name: "Hull polishing" },
      { name: "Varnishing & brightwork" },
      { name: "Saildrive preparation & painting", detail: "Materials included" },
      { name: "Shaft, prop & P-bracket polishing", detail: "Materials included" },
    ],
    goodToKnow: [
      "Bottom painting is labour only; Awlgrip and other extensive finishing jobs are quoted by estimate.",
      "Spraying, sandblasting and heavy sanding are carried out by the yard only.",
    ],
    provenance: {
      text: "Awlgrip work on Swans, Hinckleys, Catanas, Outremers and a Sunseeker 64.",
      source: "All At Sea, profile of Grenada Marine",
    },
    brands: ["Awlgrip", "Coppercoat"],
    image: "pressureWash",
    imageCaption: "Hull preparation in the yard.",
    rateGroups: ["general"],
    bookingService: "haul-work",
    seo: {
      title: "Yacht Painting, Awlgrip & Antifouling, Grenada",
      description:
        "Awlgrip and Awlcraft topside painting, antifouling, hull polishing and varnish work at Grenada Marine boatyard in St. David's, Grenada.",
    },
  },
  {
    slug: "rigging-and-sails",
    index: "06",
    name: "Rigging & Sail Services",
    summary:
      "Full-service rigging, mast removal and restepping, plus the sail loft and canvas shop on site.",
    headline: "Rig checks, mast work and sail repairs without leaving the yard.",
    intro: [
      "Our riggers handle standing and running rigging, inspections and replacements, and can unstep and restep masts on the hard. Masts can be stored in the yard while the boat is laid up.",
      "Turbulence Sail Loft and Canvas Shop operates on site, so sails, biminis, dodgers and covers can be repaired or replaced while the rest of the work goes on.",
    ],
    items: [
      { name: "Full-service rigging", detail: "Standing and running rigging" },
      { name: "Mast removal & restepping", detail: "Assessed individually" },
      { name: "Mast storage", detail: "Up to and over 60 ft" },
      { name: "Sail loft & canvas", detail: "Turbulence Sail Loft, on site" },
    ],
    goodToKnow: [
      "Owners may not raise sails or remove standing rigging while the boat is on the hard — ask the yard and a rigger will do it.",
      "Rigging is charged hourly for a rigger and rigger's assistant.",
    ],
    image: "dockSailboat",
    imageCaption: "Alongside the dock, rigged and ready.",
    rateGroups: ["labour", "storage-services"],
    bookingService: "haul-work",
    seo: {
      title: "Yacht Rigging & Sail Services, Grenada",
      description:
        "Full-service rigging, mast removal and restepping, mast storage and an on-site sail loft and canvas shop at Grenada Marine, St. David's, Grenada.",
    },
  },
  {
    slug: "fabrication-and-woodwork",
    index: "07",
    name: "Fabrication & Woodworking",
    summary:
      "Metal shop, woodwork and carpentry, CAD/CAM design work and boatbuilding.",
    headline: "When the part doesn't exist, we make it.",
    intro: [
      "The metal shop fabricates and repairs fittings, brackets and structural components, and the joinery team takes on woodwork from interior carpentry to exterior trim.",
      "With CAD/CAM capability in-house, the yard can design and build parts that would otherwise need to be shipped in — the team has designed and fabricated custom transoms for a Brazapi 50.",
    ],
    items: [
      { name: "Metalwork & fabrication" },
      { name: "Woodwork & carpentry" },
      { name: "CAD/CAM work" },
      { name: "Boatbuilding" },
    ],
    goodToKnow: [
      "Woodwork is quoted by estimate; metal-shop time is charged hourly. Design and fabrication projects are quoted individually.",
      "Welding and steel grinding in the yard are carried out by Grenada Marine staff only.",
    ],
    provenance: {
      text: "Custom transoms designed and fabricated for a Brazapi 50.",
      source: "All At Sea, profile of Grenada Marine",
    },
    rateGroups: ["labour", "specialty"],
    bookingService: "estimate",
    seo: {
      title: "Marine Fabrication, Metalwork & Carpentry, Grenada",
      description:
        "Metal fabrication, woodwork and carpentry, CAD/CAM design and boatbuilding at Grenada Marine boatyard, St. David's, Grenada.",
    },
  },
];

export function getService(slug: string): Service | undefined {
  return services.find((s) => s.slug === slug);
}

/** Manufacturers displayed on the official site's partner strip. */
export const manufacturers = [
  "Awlgrip",
  "Balmar",
  "Coppercoat",
  "Fischer Panda",
  "Flexofold",
  "Mastervolt",
  "Northern Lights",
  "Raymarine",
  "Sea Recovery",
  "Volvo Penta",
  "WhisperPower",
  "Yanmar",
  "ZF Marine",
] as const;
