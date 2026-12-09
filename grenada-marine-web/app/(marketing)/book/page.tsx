import type { Metadata } from "next";
import { Suspense } from "react";
import { BookingWizard } from "@/components/booking/BookingWizard";
import { Eyebrow } from "@/components/ui/Button";
import { site } from "@/content/site";
import { deliveryConfigured } from "@/lib/delivery";

export const metadata: Metadata = {
  title: "Book a Haul-Out, Storage or Dockage",
  description:
    "Reserve a haul-out, storage ashore or dockage at Grenada Marine online — vessel details, dates and the yard agreement in one booking.",
  alternates: { canonical: "/book" },
};

export default function BookPage() {
  return (
    <div className="container-page pb-section pt-10 lg:pt-16">
      <header className="mb-12 grid gap-6 border-b hairline pb-10 lg:mb-16 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-8">
          <Eyebrow>Online booking</Eyebrow>
          <h1 className="type-h1 mt-5">Book your haul-out.</h1>
        </div>
        <p className="text-[1.0625rem] lg:col-span-4">
          Haul-out, storage, dockage or an estimate. No account needed — and no forms to print,
          scan or upload. Prefer to talk it through? Call{" "}
          <a href={site.contact.phoneHref} className="text-link whitespace-nowrap">
            {site.contact.phone}
          </a>
          .
        </p>
      </header>

      <Suspense fallback={<p className="text-muted">Loading the booking form…</p>}>
        <BookingWizard deliveryEnabled={deliveryConfigured()} />
      </Suspense>
    </div>
  );
}
