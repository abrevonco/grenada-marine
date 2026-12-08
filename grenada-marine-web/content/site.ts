/**
 * Core business facts. Every value here was taken from an official Grenada
 * Marine source (grenadamarine.com, the 2025 rate sheet or the Terms of
 * Service PDF). See docs/CONTENT_SOURCES.md before changing anything.
 */

export const site = {
  name: "Grenada Marine",
  legalName: "South Coast Holdings trading as Grenada Marine",
  tagline: "Boatyard · Marina · Restaurant",
  /*
   * Public origin for canonical URLs, sitemap, JSON-LD and social cards.
   * NEXT_PUBLIC_SITE_URL wins; on Vercel the production domain is used so
   * share cards resolve on the deployment that is live. Server-only use.
   */
  url:
    process.env.NEXT_PUBLIC_SITE_URL ??
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : "https://grenadamarine.com"),
  description:
    "Haul-out, storage ashore, maintenance and refit services on ten acres of beachfront at St. David's Harbour, on Grenada's south-east coast.",

  contact: {
    phone: "+1 473 443 1667",
    phoneHref: "tel:+14734431667",
    mobile: "+1 473 405 1623",
    mobileHref: "tel:+14734051623",
    customerService: "customerservice@grenadamarine.com",
    info: "info@grenadamarine.com",
  },

  address: {
    street: "La Chaussée Road",
    locality: "St. David's",
    country: "Grenada, West Indies",
    postal: "P.O. Box 679, St. George's",
  },

  /** Published on grenadamarine.com as "Latitude 12° 01:20 | Longitude 61° 40:42". */
  coordinates: {
    display: "12°01.20′N  61°40.42′W",
    lat: 12.0229768,
    lng: -61.6785087,
  },

  /**
   * The website header lists Mon–Fri 8:00–4:00; the 2025 rate sheet lists
   * Mon–Fri 8:00–5:00 with a 12:00–1:00 lunch closure. We publish the more
   * detailed rate-sheet hours. CONTENT GAP: confirm with the office.
   */
  officeHours: {
    days: "Monday to Friday",
    hours: "8:00 am – 5:00 pm",
    note: "Closed 12:00 – 1:00 pm for lunch",
    schema: ["Mo-Fr 08:00-12:00", "Mo-Fr 13:00-17:00"],
  },

  customsHours: "Tuesday & Thursday, 8:00 am – 12:00 pm",

  social: {
    facebook: "https://www.facebook.com/GrenadaMarineBoatyard/",
    instagram: "https://www.instagram.com/grenada_marine/",
  },

  mapsUrl:
    "https://www.google.com/maps/dir/?api=1&destination=12.0229768,-61.6785087",
  mapsEmbed:
    "https://maps.google.com/maps?q=12.0229768,-61.6785087&t=k&z=16&output=embed",
} as const;

/** Figures used across the site. Sources noted per line. */
export const facts = {
  founded: 1998, // All At Sea founder profile
  firstHaul: "July 1999", // All At Sea founder profile
  acres: 10, // grenadamarine.com, About
  storageCapacity: 250, // grenadamarine.com, Services ("approx 250 yachts")
  employees: 80, // grenadamarine.com, About ("around 80 employees")
  travelliftTons: 70, // grenadamarine.com + rate sheet
  maxBeamFt: 31, // 2025 rate sheet
  stackerTons: 60, // grenadamarine.com, Services
  hostarTons: 25, // grenadamarine.com, Services
  dockMeters: 100, // grenadamarine.com, Services
} as const;

export type NavItem = { href: string; label: string };

export const primaryNav: NavItem[] = [
  { href: "/services", label: "Services" },
  { href: "/facilities", label: "Facilities" },
  { href: "/rates", label: "Rates" },
  { href: "/boats-for-sale", label: "Boats for Sale" },
  { href: "/about", label: "About" },
  { href: "/plan-your-visit", label: "Plan Your Visit" },
];
