/**
 * Central image registry. Pages reference photographs by key, never by path,
 * so any image can be swapped here without touching layout code.
 *
 * All photographs below were published by Grenada Marine on grenadamarine.com
 * (most appear to originate from the company's Facebook page). Re-use on the
 * new site assumes the business holds the rights; see docs/ASSETS.md for the
 * outstanding confirmations (notably the photographer credit on the
 * haul-out photograph).
 */

export type SiteImage = {
  src: string;
  width: number;
  height: number;
  alt: string;
  /** Visible credit line, when the photographer is known. */
  credit?: string;
  /** CSS object-position used when the image is cropped by its container. */
  focus?: string;
};

export const images = {
  yardAerial: {
    src: "/images/yard/yard-aerial.webp",
    width: 2048,
    height: 1365,
    alt: "Aerial view of the Grenada Marine boatyard: rows of yachts stored ashore in a green valley running down to the beach and docks at St. David's Harbour.",
    focus: "62% 55%",
  },
  travelift: {
    src: "/images/yard/travelift-haul-out.webp",
    width: 2048,
    height: 1365,
    alt: "A sailing yacht lifted clear of the water in the slings of the Marine Travelift while three of the yard crew watch from the slipway.",
    credit: "© Samira Sab— (full credit to be confirmed)",
    focus: "50% 40%",
  },
  storageSquall: {
    src: "/images/yard/storage-yard-squall.webp",
    width: 2400,
    height: 1080,
    alt: "Sailing yachts on stands in the storage yard under a dark rain squall, with the wooded hillside behind.",
    focus: "50% 60%",
  },
  dockSailboat: {
    src: "/images/yard/sailboat-alongside-dock.webp",
    width: 1536,
    height: 2048,
    alt: "A white racing sloop tied alongside the wooden dock, with the yard buildings and storage area on the shore behind.",
    focus: "50% 55%",
  },
  marinaDock: {
    src: "/images/yard/marina-dock.webp",
    width: 2048,
    height: 1129,
    alt: "Yachts moored along the dock in St. David's Harbour on a clear day.",
    focus: "50% 50%",
  },
  waterfront: {
    src: "/images/yard/waterfront-panorama.webp",
    width: 2400,
    height: 788,
    alt: "Panorama of the Grenada Marine waterfront from the end of the dock: calm water, the beach, palms and the yard buildings.",
    focus: "50% 50%",
  },
  catamaran: {
    src: "/images/yard/catamaran-alongside.webp",
    width: 1028,
    height: 585,
    alt: "A power catamaran alongside at Grenada Marine with the wooded shoreline behind.",
    focus: "50% 50%",
  },
  pressureWash: {
    src: "/images/yard/hull-pressure-wash.webp",
    width: 960,
    height: 540,
    alt: "A yard technician in protective overalls pressure-washing the hull of a yacht on the hard.",
    focus: "55% 45%",
  },
  harbourApproach: {
    src: "/images/yard/harbour-approach.webp",
    width: 1920,
    height: 1080,
    alt: "St. David's Harbour seen from the water, with yacht masts at the yard and green hills behind.",
    focus: "60% 60%",
  },
  jasonAndLaura: {
    src: "/images/yard/jason-and-laura.webp",
    width: 546,
    height: 740,
    alt: "Jason and Laura of Grenada Marine smiling on the deck of a boat.",
    focus: "50% 35%",
  },
} satisfies Record<string, SiteImage>;

export type ImageKey = keyof typeof images;
