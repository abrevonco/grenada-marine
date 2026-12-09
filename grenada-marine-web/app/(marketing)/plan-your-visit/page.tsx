import type { Metadata } from "next";
import Link from "next/link";
import { EnquiryForm } from "@/components/forms/EnquiryForm";
import { Photo } from "@/components/media/Photo";
import { ButtonAnchor, ButtonLink, Eyebrow } from "@/components/ui/Button";
import { site } from "@/content/site";

export const metadata: Metadata = {
  title: "Plan Your Visit — Directions, Contact & Arrival",
  description:
    "How to reach Grenada Marine at St. David's Harbour by sea or road, office hours, on-site customs and immigration, and what to bring before you haul out.",
  alternates: { canonical: "/plan-your-visit" },
};

const checklist = [
  "A current hull and liability insurance policy, valid while the boat is out of the water",
  "Copies of your latest customs clearance, boat registration and insurance documents for our file",
  "A valid credit card to leave on file — required regardless of how you settle the account",
  "Your signed Terms and Conditions (you can now sign them online when you book)",
  "One complete set of labelled keys, or the padlock combination, for the yard office",
  "Dinghy and outboard labelled with the boat's name",
];

export default function PlanYourVisitPage() {
  return (
    <>
      <section className="container-page pb-12 pt-12 lg:pt-20">
        <Eyebrow>Plan your visit</Eyebrow>
        <div className="mt-6 grid gap-8 lg:grid-cols-12 lg:items-end">
          <h1 className="type-h1 lg:col-span-8">Arriving by sea or by road.</h1>
          <p className="type-mono text-xl leading-tight tracking-tight text-navy lg:col-span-4 lg:text-right">
            12°01.20′N
            <br />
            61°40.42′W
          </p>
        </div>
      </section>

      {/* Contact */}
      <section aria-label="Contact details" className="container-page">
        <dl className="grid gap-px border-y border-line-strong bg-line sm:grid-cols-2 lg:grid-cols-4">
          <div className="bg-warm py-6 sm:pr-6">
            <dt className="type-eyebrow !text-[0.6875rem] text-muted">Office</dt>
            <dd className="mt-3">
              <a href={site.contact.phoneHref} className="type-mono link-underline text-lg text-navy">
                {site.contact.phone}
              </a>
              <br />
              <span className="text-sm text-muted">Mobile </span>
              <a href={site.contact.mobileHref} className="type-mono link-underline text-sm text-navy">
                {site.contact.mobile}
              </a>
            </dd>
          </div>
          <div className="bg-warm py-6 sm:pl-6 lg:pr-6">
            <dt className="type-eyebrow !text-[0.6875rem] text-muted">Email</dt>
            <dd className="mt-3 space-y-1 text-[0.9375rem]">
              <a href={`mailto:${site.contact.customerService}`} className="link-underline block break-all text-navy">
                {site.contact.customerService}
              </a>
              <a href={`mailto:${site.contact.info}`} className="link-underline block text-navy">
                {site.contact.info}
              </a>
            </dd>
          </div>
          <div className="bg-warm py-6 sm:pr-6 lg:pl-6">
            <dt className="type-eyebrow !text-[0.6875rem] text-muted">Office hours</dt>
            <dd className="mt-3 text-[0.9375rem]">
              {site.officeHours.days}
              <br />
              {site.officeHours.hours}
              <br />
              <span className="text-muted">{site.officeHours.note}</span>
            </dd>
          </div>
          <div className="bg-warm py-6 sm:pl-6">
            <dt className="type-eyebrow !text-[0.6875rem] text-muted">Customs & Immigration</dt>
            <dd className="mt-3 text-[0.9375rem]">
              On site
              <br />
              {site.customsHours}
            </dd>
          </div>
        </dl>
      </section>

      {/* Map + arrival */}
      <section aria-labelledby="arrival-title" className="section-y">
        <div className="container-page grid gap-12 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-5">
            <h2 id="arrival-title" className="type-h2">
              Finding the yard.
            </h2>

            <div className="mt-10 space-y-10">
              <div>
                <h3 className="type-eyebrow text-teal-ink">By sea</h3>
                <p className="mt-3 text-[1.0625rem]">
                  We&apos;re in St. David&apos;s Harbour on Grenada&apos;s south-east coast, a bay
                  sheltered by reefs and a headland on either side. Please call the office before
                  you arrive so we can tell you where to go — no vessel may enter or approach
                  the Travelift slipway unless the yard office has told you to.
                </p>
              </div>
              <div>
                <h3 className="type-eyebrow text-teal-ink">By road</h3>
                <p className="mt-3 text-[1.0625rem]">
                  {site.address.street}, {site.address.locality} — around 45 minutes&apos; drive
                  from St. George&apos;s. Once you&apos;re here, we run transport to St.
                  George&apos;s and Grand Anse for shopping and restaurants.
                </p>
              </div>
              <div>
                <h3 className="type-eyebrow text-teal-ink">Clearing in</h3>
                <p className="mt-3 text-[1.0625rem]">
                  Customs & Immigration attend the yard on{" "}
                  {site.customsHours}. We can also
                  prepare your C14 customs form and handle broker formalities —{" "}
                  <Link href="/rates#general" className="text-link">
                    see rates
                  </Link>
                  .
                </p>
              </div>
            </div>

            <div className="mt-10 flex flex-col gap-3 sm:flex-row">
              <ButtonAnchor href={site.mapsUrl} target="_blank" rel="noopener" arrow>
                Get directions
              </ButtonAnchor>
              <ButtonAnchor href={site.contact.phoneHref} variant="secondary">
                Call the office
              </ButtonAnchor>
            </div>
          </div>

          <div className="grid gap-4 lg:col-span-7">
            <div className="relative aspect-[4/3] overflow-hidden border hairline bg-sand lg:aspect-[16/11]">
              <iframe
                src={site.mapsEmbed}
                title="Map showing Grenada Marine at St. David's Harbour, Grenada"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                className="absolute inset-0 h-full w-full"
              />
            </div>
            <Photo image="harbourApproach" reveal sizes="(min-width: 1024px) 58vw, 100vw" className="aspect-[21/9]" />
            <p className="text-sm text-muted">The approach into St. David&apos;s Harbour.</p>
          </div>
        </div>
      </section>

      {/* Before you haul */}
      <section aria-labelledby="checklist-title" className="bg-mist">
        <div className="container-page grid gap-12 py-section lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-4">
            <Eyebrow>Before you haul out</Eyebrow>
            <h2 id="checklist-title" className="type-h2 mt-5">
              What to bring, and what to leave with us.
            </h2>
            <p className="mt-6 text-[1.0625rem]">
              Book at least 30 days ahead. Hauls and launches run Monday to Friday — not on
              weekends or public holidays.
            </p>
            <ButtonLink href="/book" className="mt-8">
              Start a booking
            </ButtonLink>
          </div>
          <ol className="grid content-start gap-px bg-line lg:col-span-7 lg:col-start-6">
            {checklist.map((item, i) => (
              <li key={item} className="grid grid-cols-[2.5rem_1fr] gap-4 bg-mist py-5">
                <span className="type-mono text-sm text-brass-ink">{String(i + 1).padStart(2, "0")}</span>
                <span className="text-[1.0625rem]">{item}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Staying aboard */}
      <section aria-labelledby="aboard-title" className="section-y">
        <div className="container-page grid gap-12 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-5">
            <h2 id="aboard-title" className="type-h2">
              Living aboard in the yard.
            </h2>
          </div>
          <div className="grid gap-6 text-[1.0625rem] sm:grid-cols-2 lg:col-span-7">
            <p>
              Liveaboards are welcome on the hard, with showers, restrooms, laundry and Wi-Fi on
              site, and Laura&apos;s restaurant on the beach. A daily liveaboard rate applies per
              person.
            </p>
            <p>
              Expecting visitors? Let security or the yard office know in advance. Nobody may
              board an unattended boat without your written consent, and pets stay on a leash in
              the designated area.
            </p>
          </div>
        </div>
      </section>

      {/* Enquiry */}
      <section id="enquire" aria-labelledby="enquire-title" className="on-dark scroll-mt-24 bg-navy text-white">
        <div className="container-page grid gap-12 py-section lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-4">
            <p className="type-eyebrow text-brass">Enquiries</p>
            <h2 id="enquire-title" className="type-h2 mt-5 !text-white">
              Planning a haul-out or refit? Tell us about your vessel.
            </h2>
            <p className="mt-6 text-white/75">
              For a firm booking, use the{" "}
              <Link href="/book" className="text-white underline underline-offset-4">
                online booking
              </Link>
              . For anything else — questions, estimates, dockage — send us a note here.
            </p>
          </div>
          <div className="bg-warm p-6 text-graphite sm:p-10 lg:col-span-7 lg:col-start-6">
            <EnquiryForm />
          </div>
        </div>
      </section>
    </>
  );
}
