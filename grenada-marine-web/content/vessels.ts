import type { SiteImage } from "./images";

/**
 * Vessel inventory for /boats-for-sale.
 *
 * The current grenadamarine.com site does not publish any individual
 * listings, so this list is intentionally empty. Add listings here (or wire
 * this module to a CMS) using the `Vessel` shape — the listing grid, detail
 * pages, sitemap and enquiry form all read from it.
 *
 * Never add a listing without the owner's or broker's confirmed details.
 */

export type VesselCategory = "maintained" | "project";

export type Vessel = {
  slug: string;
  name: string;
  category: VesselCategory;
  type: "Monohull" | "Catamaran" | "Trimaran" | "Power";
  make: string;
  model: string;
  year?: number;
  lengthFt: number;
  beamFt?: number;
  draftFt?: number;
  hullMaterial?: string;
  engines?: string;
  location: string;
  /** Asking price in USD. Omit when the price is on application. */
  priceUSD?: number;
  summary: string;
  description: string[];
  highlights?: string[];
  photos: SiteImage[];
  listedOn: string;
  status: "available" | "under-offer" | "sold";
};

export const vessels: Vessel[] = [];

export function getVessel(slug: string): Vessel | undefined {
  return vessels.find((v) => v.slug === slug);
}

export function vesselsBy(category: VesselCategory): Vessel[] {
  return vessels.filter((v) => v.category === category && v.status !== "sold");
}

export const vesselCategories: Record<
  VesselCategory,
  { title: string; lede: string; body: string }
> = {
  maintained: {
    title: "Ready to sail",
    lede: "Well-maintained boats at sensible prices, ready for the water.",
    body: "Whether you have a leisurely cruise or a longer passage in mind, send us an enquiry about any listing and we'll answer your questions about the boat, her equipment and her condition.",
  },
  project: {
    title: "Project boats",
    lede: "Affordable boats that need commitment, time and some elbow grease.",
    body: "Each project boat holds the potential for a rewarding restoration. If you have the drive but not all of the know-how, we can help you find the resources — and the yard is right here when you need it.",
  },
};
