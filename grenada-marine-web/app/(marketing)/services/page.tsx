import type { Metadata } from "next";
import Link from "next/link";
import { Photo } from "@/components/media/Photo";
import { Arrow, ButtonLink, Eyebrow } from "@/components/ui/Button";
import { services } from "@/content/services";

export const metadata: Metadata = {
  title: "Marine Services — Haul-Out, Storage, Repairs & Refits",
  description:
    "Haul-out and launching, yacht storage, mechanical and electrical, fibreglass, Awlgrip painting, rigging, fabrication and woodwork at Grenada Marine, St. David's, Grenada.",
  alternates: { canonical: "/services" },
};

const haulOutSteps = [
  {
    title: "Reserve",
    text: "Give us at least 30 days' notice of your haul and launch dates. A non-refundable deposit secures the slot.",
  },
  {
    title: "Haul",
    text: "The crew lifts your boat on the 70-ton Marine Travelift, Monday to Friday.",
  },
  {
    title: "Wash",
    text: "Every hull is pressure-washed as she comes out — or heavy-scrubbed if she needs it.",
  },
  {
    title: "Chock & secure",
    text: "Moved to her designated spot, chocked on stands or in a cradle, and strapped to ground anchors.",
  },
  {
    title: "Work & launch",
    text: "We carry out the agreed work list. Once the account is settled, she goes back in.",
  },
];

export default function ServicesPage() {
  return (
    <>
      <section className="container-page pb-16 pt-12 lg:pb-24 lg:pt-20">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <Eyebrow>Marine services</Eyebrow>
            <h1 className="type-h1 mt-6">From a bottom job to a complete refit.</h1>
          </div>
          <div className="self-end lg:col-span-4">
            <p className="type-lede text-graphite/85">
              Every trade your boat is likely to need, working from the same yard and the same
              schedule.
            </p>
          </div>
        </div>
      </section>

      {/* Haul-out sequence */}
      <section aria-labelledby="sequence-title" className="on-dark bg-navy text-white">
        <div className="container-page py-16 lg:py-24">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <h2 id="sequence-title" className="type-h2 max-w-xl !text-white">
              How a haul-out works.
            </h2>
            <Link
              href="/services/haul-out-and-launching"
              className="group inline-flex items-center gap-3 font-heading font-semibold text-white"
            >
              <span className="link-underline">Haul-out & launching in detail</span>
              <Arrow />
            </Link>
          </div>
          <ol className="mt-14 grid gap-10 sm:grid-cols-2 lg:grid-cols-5 lg:gap-0">
            {haulOutSteps.map((step, i) => (
              <li key={step.title} className="relative lg:pr-8">
                <div className="flex items-center gap-4">
                  <span className="flex h-10 w-10 flex-none items-center justify-center rounded-full border border-brass type-mono text-sm text-brass">
                    {i + 1}
                  </span>
                  {i < haulOutSteps.length - 1 && (
                    <span aria-hidden="true" className="hidden h-px flex-1 bg-white/20 lg:block" />
                  )}
                </div>
                <h3 className="mt-6 font-heading text-xl font-semibold !text-white">{step.title}</h3>
                <p className="mt-2 text-[0.975rem] text-white/72">{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Catalogue */}
      <section aria-labelledby="catalogue-title" className="section-y">
        <div className="container-page">
          <h2 id="catalogue-title" className="sr-only">
            Service categories
          </h2>
          <ol className="border-t border-line-strong">
            {services.map((s, i) => (
              <li key={s.slug}>
                <article className="grid gap-6 border-b hairline py-10 lg:grid-cols-12 lg:gap-8 lg:py-14">
                  <p className="type-mono text-sm text-brass-ink lg:col-span-1">{s.index}</p>
                  <div className="lg:col-span-5">
                    <h3 className="type-h3">
                      <Link href={`/services/${s.slug}`} className="link-underline">
                        {s.name}
                      </Link>
                    </h3>
                    <p className="mt-3 max-w-md text-[1rem] text-graphite/85">{s.summary}</p>
                    <Link
                      href={`/services/${s.slug}`}
                      className="group mt-6 inline-flex items-center gap-3 font-heading text-[0.9375rem] font-semibold text-navy"
                      aria-label={`${s.name}: details, rates and booking`}
                    >
                      <span className="link-underline">Details & rates</span>
                      <Arrow />
                    </Link>
                  </div>
                  <ul className="type-mono grid content-start gap-x-8 gap-y-2.5 text-[0.875rem] text-graphite sm:grid-cols-2 lg:col-span-6">
                    {s.items.map((item) => (
                      <li key={item.name} className="flex gap-3">
                        <span aria-hidden="true" className="text-brass-ink">
                          —
                        </span>
                        {item.name}
                      </li>
                    ))}
                  </ul>
                </article>
                {i === 1 && (
                  <figure className="-mx-gutter py-10 lg:mx-0 lg:py-14">
                    <div className="grid gap-4 sm:grid-cols-12">
                      <Photo image="pressureWash" sizes="(min-width: 640px) 40vw, 100vw" className="aspect-[4/3] sm:col-span-5 sm:aspect-auto" />
                      <Photo image="marinaDock" sizes="(min-width: 640px) 60vw, 100vw" className="aspect-[16/9] sm:col-span-7" />
                    </div>
                    <figcaption className="container-page mt-3 text-sm text-muted lg:px-0">
                      Hull preparation in the yard, and yachts along the dock.
                    </figcaption>
                  </figure>
                )}
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Owner's work */}
      <section aria-labelledby="owners-title" className="bg-mist">
        <div className="container-page grid gap-10 py-16 lg:grid-cols-12 lg:py-24">
          <div className="lg:col-span-5">
            <Eyebrow>Doing your own work</Eyebrow>
            <h2 id="owners-title" className="type-h2 mt-5">
              Owners, skippers and crew are welcome to work on their own boats.
            </h2>
          </div>
          <div className="space-y-5 text-[1.0625rem] lg:col-span-6 lg:col-start-7">
            <p>
              Let the yard office know what you plan to do before you start, keep your work
              area clean, and dispose of waste properly. Scaffolding can be set up for you.
            </p>
            <p>
              Outside contractors aren&apos;t permitted to work in the yard. For safety and
              environmental reasons, heavy sanding, grinding, welding, peeling, fibreglass work,
              sandblasting, spraying, steel grinding and osmosis projects are carried out by
              Grenada Marine staff.
            </p>
            <div className="flex flex-col gap-3 pt-4 sm:flex-row">
              <ButtonLink href="/book?service=estimate">Request an estimate</ButtonLink>
              <ButtonLink href="/rates" variant="secondary" arrow={false}>
                View yard rates
              </ButtonLink>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
