/**
 * Booking model shared by the client wizard and the server action. Field
 * coverage mirrors the official "Boat Information & Reservation Form" PDF,
 * with questions shown only when they apply to the chosen service.
 */

import { isEmail, isPhone, toPositiveNumber } from "./validation";

export const serviceOptions = [
  {
    value: "haul-storage",
    title: "Haul-out & storage",
    text: "Lift out and store ashore — for the season or longer — with any work done while she's out.",
  },
  {
    value: "haul-work",
    title: "Haul-out for work",
    text: "Come out for a bottom job, repairs or a refit, then launch when the work is finished.",
  },
  {
    value: "dockage",
    title: "Dockage",
    text: "Alongside berth or service dock, with power and water.",
  },
  {
    value: "estimate",
    title: "Estimate only",
    text: "Tell us about the boat and the work, and we'll prepare an estimate before you commit.",
  },
] as const;

export type ServiceType = (typeof serviceOptions)[number]["value"];

export const workCategories = [
  "Electrical / systems",
  "Mechanical",
  "Paint / finishing",
  "Metal work",
  "General services",
  "Woodwork",
  "Rigging",
  "Fibreglass / composite",
] as const;

export type WorkCategory = (typeof workCategories)[number];

export const hullTypes = ["Monohull", "Catamaran", "Trimaran"] as const;
export const constructionTypes = ["Composite / GRP", "Steel", "Aluminium", "Ferro cement", "Wood", "Other"] as const;
export const heardFromOptions = ["Compass", "All At Sea", "Facebook", "Yachting Pages", "Noonsite", "Web search", "Referral", "Other"] as const;

export type BookingDraft = {
  service: ServiceType | "";
  storageType: "stands" | "cradle" | "";
  works: WorkCategory[];
  workDescription: string;
  vessel: {
    name: string;
    hullType: (typeof hullTypes)[number] | "";
    make: string;
    model: string;
    year: string;
    color: string;
    loaFt: string;
    beamFt: string;
    draftFt: string;
    displacementTons: string;
    mastHeightFt: string;
    keelType: string;
    rigType: string;
    construction: (typeof constructionTypes)[number] | "";
    registration: string;
    hullId: string;
    insurer: string;
    policyNumber: string;
  };
  engine: { make: string; model: string; year: string; serial: string; fuel: string };
  customer: {
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    country: string;
    address: string;
    role: "owner" | "captain" | "agent" | "";
    ownerName: string;
    returning: "yes" | "no" | "";
  };
  dates: {
    haulDate: string;
    launchDate: string;
    arrivalDate: string;
    nights: string;
    flexible: boolean;
    portOfEntry: string;
  };
  extras: {
    liveaboard: boolean;
    liveaboardPeople: string;
    power: "none" | "regular" | "heavy";
    keys: "key" | "combination" | "";
    firearms: "yes" | "no" | "";
    dinghy: string;
    outboard: string;
    comments: string;
    heardFrom: string;
  };
};

export const emptyDraft: BookingDraft = {
  service: "",
  storageType: "",
  works: [],
  workDescription: "",
  vessel: {
    name: "", hullType: "", make: "", model: "", year: "", color: "", loaFt: "", beamFt: "",
    draftFt: "", displacementTons: "", mastHeightFt: "", keelType: "", rigType: "",
    construction: "", registration: "", hullId: "", insurer: "", policyNumber: "",
  },
  engine: { make: "", model: "", year: "", serial: "", fuel: "" },
  customer: {
    firstName: "", lastName: "", email: "", phone: "", country: "", address: "",
    role: "", ownerName: "", returning: "",
  },
  dates: { haulDate: "", launchDate: "", arrivalDate: "", nights: "", flexible: false, portOfEntry: "" },
  extras: {
    liveaboard: false, liveaboardPeople: "", power: "none", keys: "", firearms: "",
    dinghy: "", outboard: "", comments: "", heardFrom: "",
  },
};

export type StepId = "service" | "vessel" | "customer" | "dates" | "extras" | "review" | "sign";

export const stepLabels: Record<StepId, string> = {
  service: "Service",
  vessel: "Vessel",
  customer: "Your details",
  dates: "Dates",
  extras: "Requirements",
  review: "Review",
  sign: "Agreement",
};

export const isHaul = (s: BookingDraft["service"]) => s === "haul-storage" || s === "haul-work";

/** The agreement is required for any booking that brings a boat into the yard. */
export const needsAgreement = (s: BookingDraft["service"]) => s !== "estimate" && s !== "";

export function stepsFor(service: BookingDraft["service"]): StepId[] {
  const steps: StepId[] = ["service", "vessel", "customer", "dates", "extras", "review"];
  if (needsAgreement(service)) steps.push("sign");
  return steps;
}

export type Errors = Record<string, string>;

const MAX_BEAM = 31;
const MAX_TONS = 70;

function isWeekend(iso: string): boolean {
  const d = new Date(`${iso}T12:00:00`);
  const day = d.getDay();
  return day === 0 || day === 6;
}

function daysFromToday(iso: string, today: Date): number {
  const d = new Date(`${iso}T12:00:00`);
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 12);
  return Math.round((d.getTime() - t.getTime()) / 86_400_000);
}

/** Blocking errors for a step. */
export function validateStep(step: StepId, d: BookingDraft, today = new Date()): Errors {
  const e: Errors = {};
  const haul = isHaul(d.service);

  if (step === "service") {
    if (!d.service) e.service = "Choose the service you'd like to book.";
    if (d.service === "haul-storage" && !d.storageType)
      e.storageType = "Choose stands or a cradle.";
    if ((d.service === "haul-work" || d.service === "estimate") && d.works.length === 0)
      e.works = "Choose at least one kind of work.";
  }

  if (step === "vessel") {
    const v = d.vessel;
    if (!v.name.trim()) e["vessel.name"] = "Enter the boat's name.";
    if (!v.hullType) e["vessel.hullType"] = "Choose the hull type.";
    if (!v.make.trim()) e["vessel.make"] = "Enter the builder or make.";
    if (!toPositiveNumber(v.loaFt)) e["vessel.loaFt"] = "Enter length overall in feet.";
    if (haul && !toPositiveNumber(v.beamFt)) e["vessel.beamFt"] = "Enter the beam in feet — we need it to check the Travelift.";
    if (haul && !v.insurer.trim()) e["vessel.insurer"] = "Insurance is required while the boat is ashore.";
    if (haul && !v.policyNumber.trim()) e["vessel.policyNumber"] = "Enter the policy number.";
    if (v.year && !/^(19|20)\d{2}$/.test(v.year)) e["vessel.year"] = "Enter a four-digit year.";
  }

  if (step === "customer") {
    const c = d.customer;
    if (!c.firstName.trim()) e["customer.firstName"] = "Enter your first name.";
    if (!c.lastName.trim()) e["customer.lastName"] = "Enter your family name.";
    if (!isEmail(c.email)) e["customer.email"] = "Enter a valid email address.";
    if (!isPhone(c.phone)) e["customer.phone"] = "Enter a phone number, including the country code.";
    if (!c.country.trim()) e["customer.country"] = "Enter your country.";
    if (!c.role) e["customer.role"] = "Tell us your relationship to the boat.";
    if (c.role && c.role !== "owner" && !c.ownerName.trim())
      e["customer.ownerName"] = "Enter the owner's name.";
  }

  if (step === "dates") {
    const t = d.dates;
    if (haul) {
      if (!t.haulDate) e["dates.haulDate"] = "Choose a haul-out date.";
      else if (daysFromToday(t.haulDate, today) < 0) e["dates.haulDate"] = "Choose a date in the future.";
      if (d.service === "haul-work" && !t.launchDate) e["dates.launchDate"] = "Choose a target launch date.";
      if (t.launchDate && t.haulDate && t.launchDate <= t.haulDate)
        e["dates.launchDate"] = "Launch must be after the haul-out date.";
    }
    if (d.service === "dockage") {
      if (!t.arrivalDate) e["dates.arrivalDate"] = "Choose your arrival date.";
      if (!toPositiveNumber(t.nights)) e["dates.nights"] = "Enter the number of nights.";
    }
  }

  if (step === "extras") {
    const x = d.extras;
    if (haul && !x.keys) e["extras.keys"] = "Tell us whether you'll leave a key or a combination.";
    if (haul && !x.firearms) e["extras.firearms"] = "Please answer this question.";
    if (x.liveaboard && !toPositiveNumber(x.liveaboardPeople))
      e["extras.liveaboardPeople"] = "How many people will live aboard?";
  }

  return e;
}

/** Non-blocking advisories shown alongside the form. */
export function advisories(step: StepId, d: BookingDraft, today = new Date()): string[] {
  const out: string[] = [];
  if (step === "vessel" && isHaul(d.service)) {
    const beam = toPositiveNumber(d.vessel.beamFt);
    const tons = toPositiveNumber(d.vessel.displacementTons);
    const loa = toPositiveNumber(d.vessel.loaFt);
    if (beam && beam > MAX_BEAM)
      out.push(`The Travelift's maximum beam is ${MAX_BEAM} ft. Please call the office before booking.`);
    if (tons && tons > MAX_TONS)
      out.push(`The Travelift lifts up to ${MAX_TONS} tons. Please call the office before booking.`);
    if (loa && loa >= 65) out.push("Published haul rates go up to 64 ft. The office will quote for larger boats.");
  }
  if (step === "dates" && isHaul(d.service)) {
    const { haulDate, launchDate } = d.dates;
    if (haulDate && daysFromToday(haulDate, today) >= 0 && daysFromToday(haulDate, today) < 30)
      out.push("We ask for at least 30 days' notice. We'll do our best, but a sooner date may not be available.");
    if ((haulDate && isWeekend(haulDate)) || (launchDate && isWeekend(launchDate)))
      out.push("Hauls and launches run Monday to Friday. Weekend moves are by special arrangement, at extra charge.");
  }
  return out;
}

export function validateAll(d: BookingDraft): Errors {
  return stepsFor(d.service)
    .filter((s) => s !== "review" && s !== "sign")
    .reduce<Errors>((acc, s) => ({ ...acc, ...validateStep(s, d) }), {});
}

/* ---------------------------------------------------------------------- */
/* Signing                                                                 */
/* ---------------------------------------------------------------------- */

export type SignatureInput = {
  agreementId: string;
  agreementVersion: string;
  /** SHA-256 of the canonical agreement text, computed in the browser. */
  clientDocumentHash: string;
  signerName: string;
  method: "drawn" | "typed";
  /** PNG data URL of the drawn signature; absent when typed. */
  signatureImage?: string;
  consents: { readTerms: boolean; accurate: boolean; electronic: boolean };
  /** ISO timestamp from the signer's device (server time is authoritative). */
  clientSignedAt: string;
  timezone: string;
};

export type SigningEvidence = {
  agreementId: string;
  agreementVersion: string;
  documentHash: string;
  hashMatchesClient: boolean;
  signerName: string;
  signerEmail: string;
  method: "drawn" | "typed";
  consents: SignatureInput["consents"];
  serverReceivedAt: string;
  clientSignedAt: string;
  timezone: string;
  ipAddress: string | null;
  userAgent: string | null;
};

export type BookingResult =
  | { status: "invalid"; errors: Errors }
  | {
      status: "delivered" | "not-configured" | "failed";
      reference: string;
      receivedAt: string;
      evidence?: SigningEvidence;
    };
