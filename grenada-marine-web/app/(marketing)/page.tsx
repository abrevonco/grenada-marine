import type { Metadata } from "next";
import { BookingPromo } from "@/components/home/BookingPromo";
import { Capabilities } from "@/components/home/Capabilities";
import { Credibility } from "@/components/home/Credibility";
import { FacilityShowcase } from "@/components/home/FacilityShowcase";
import { Hero } from "@/components/home/Hero";
import { Hospitality } from "@/components/home/Hospitality";
import { Introduction } from "@/components/home/Introduction";
import { Location } from "@/components/home/Location";
import { TechnicalServices } from "@/components/home/TechnicalServices";

export const metadata: Metadata = {
  title: { absolute: "Grenada Marine — Boatyard, Haul-Out & Yacht Storage in Grenada" },
  description:
    "Family-owned boatyard at St. David's Harbour, Grenada. 70-ton Travelift haul-out, storage ashore for around 250 yachts, and in-house mechanical, paint, glass, rigging and fabrication.",
  alternates: { canonical: "/" },
};

/*
 * Testimonials are intentionally omitted: no verified, authorised customer
 * testimonials have been supplied. See docs/CONTENT_SOURCES.md.
 */
export default function HomePage() {
  return (
    <>
      <Hero />
      <Introduction />
      <Capabilities />
      <FacilityShowcase />
      <TechnicalServices />
      <Hospitality />
      <Credibility />
      <Location />
      <BookingPromo />
    </>
  );
}
