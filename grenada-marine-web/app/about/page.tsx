import type { Metadata } from "next";
import { Photo } from "@/components/media/Photo";
import { ButtonLink, Eyebrow } from "@/components/ui/Button";
import { founderQuote, milestones } from "@/content/company";
import { facts } from "@/content/site";

export const metadata: Metadata = {
  title: "About Grenada Marine — A Family-Owned Grenadian Boatyard",
  description:
    "Founded in 1998 by Jason Fletcher and partners, Grenada Marine is a family-owned boatyard of around 80 people at St. David's Harbour, Grenada.",
  alternates: { canonical: "/about" },
};

const principles = [
  {
    title: "Accurate estimates",
    text: "Careful estimating and quoting, so the work list and the bill hold no surprises.",
  },
  {
    title: "Proper scheduling",
    text: "Supervision and project management from haul through to launch.",
  },
  {
    title: "Standing behind the work",
    text: "If a client isn't happy, we do what it takes to put it right.",
  },
];

export default function AboutPage() {
  return (
    <>
      <section className="container-page grid gap-12 pb-16 pt-12 lg:grid-cols-12 lg:gap-8 lg:pb-24 lg:pt-20">
        <div className="lg:col-span-7">
          <Eyebrow>About Grenada Marine</Eyebrow>
          <h1 className="type-h1 mt-6">A boatyard built in the bush.</h1>
          <p className="type-lede mt-8 max-w-xl text-graphite/85">
            Grenada Marine started with ten acres of overgrown land on a sheltered bay, and a
            Grenadian sailor who could see what it might become.
          </p>
        </div>
        <figure className="lg:col-span-4 lg:col-start-9">
          <Photo image="jasonAndLaura" preload sizes="(min-width: 1024px) 30vw, 80vw" className="aspect-[3/4] max-w-sm" />
          <figcaption className="mt-3 text-sm text-muted">Jason and Laura of Grenada Marine.</figcaption>
        </figure>
      </section>

      {/* Story */}
      <section aria-labelledby="story-title" className="border-t hairline">
        <div className="container-page grid gap-12 py-16 lg:grid-cols-12 lg:gap-8 lg:py-24">
          <div className="lg:col-span-3">
            <h2 id="story-title" className="type-eyebrow text-muted lg:sticky lg:top-[calc(var(--header-height)+2rem)]">
              Our story
            </h2>
          </div>
          <div className="max-w-2xl space-y-6 text-[1.125rem] leading-[1.75] lg:col-span-7">
            <p className="first-letter:float-left first-letter:mr-3 first-letter:mt-1 first-letter:font-heading first-letter:text-[4.5rem] first-letter:font-medium first-letter:leading-[0.8] first-letter:text-navy">
              Jason Fletcher was born and raised in Grenada, and learned to sail as a boy in the
              Grenada Yacht Club&apos;s sailing programmes. After school he bought a small fishing
              boat, began fishing commercially, and went on to build and buy his own fleet of
              trawlers.
            </p>
            <p>
              His seafood business was based at the old Grenada Yacht Services yard in St.
              George&apos;s — now Port Louis Marina — which was then in poor repair. Before long he
              was also selling fuel and looking after the visiting yachts. When an attempt to buy
              the yard fell through, a good friend showed him a ten-acre parcel in the sheltered
              bay of St. David&apos;s.
            </p>
            <figure className="my-12 border-l-2 border-brass py-1 pl-6 sm:pl-8">
              <blockquote className="type-statement text-navy">
                &ldquo;I instantly had a vision of what would become Grenada Marine.&rdquo;
              </blockquote>
              <figcaption className="type-mono mt-4 text-xs text-muted">
                Jason Fletcher, in All At Sea
              </figcaption>
            </figure>
            <p>
              With close friends and family — George Radix, Stefan Fletcher and Patrick
              Brathwaite — he started building the yard in 1998. The timing mattered: insurers
              had begun excluding much of the northern Caribbean during hurricane season, and
              Grenada was the first destination south of that zone. The yard hauled its first
              boat in July 1999.
            </p>
            <p>
              In 2004, Hurricane Ivan toppled 32 of the 200 boats then in storage. The team
              rebuilt 25 of them, to the satisfaction of owners, insurance companies and, in
              some cases, manufacturers. It remains one of the clearest measures of what the
              yard can do.
            </p>
          </div>
        </div>
      </section>

      {/* Milestones */}
      <section aria-labelledby="timeline-title" className="on-dark bg-navy text-white">
        <div className="container-page py-section">
          <h2 id="timeline-title" className="type-h2 max-w-xl !text-white">
            From the first haul to around {facts.storageCapacity} boats ashore.
          </h2>
          <ol className="mt-16 grid gap-px bg-white/15 md:grid-cols-2 lg:grid-cols-4">
            {milestones.map((m) => (
              <li key={m.year} className="bg-navy pb-4 pt-8 md:px-6 md:first:pl-0 lg:[&:nth-child(3)]:pl-6 md:[&:nth-child(3)]:pl-0">
                <p className="font-heading text-5xl font-medium tracking-tight text-brass">{m.year}</p>
                <h3 className="mt-6 font-heading text-lg font-semibold !text-white">{m.title}</h3>
                <p className="mt-2 text-[0.975rem] text-white/72">{m.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* People */}
      <section aria-labelledby="people-title" className="section-y">
        <div className="container-page grid gap-12 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-5">
            <Eyebrow>The people</Eyebrow>
            <h2 id="people-title" className="type-h2 mt-5">
              Around {facts.employees} people, many of them here since the start.
            </h2>
          </div>
          <div className="space-y-6 text-[1.0625rem] lg:col-span-6 lg:col-start-7 lg:pt-14">
            <p>
              Grenada Marine is family-owned, and the spirit of the yard is set by its
              all-Grenadian yard crew: a friendly, hard-working group who take care of the core
              of the business — moving boats and parking them safely on the hard.
            </p>
            <p>
              Alongside them work the mechanics, electricians, painters, riggers, glass, metal
              and wood specialists who carry out everything from a summer haul-out to a full
              refit.
            </p>
          </div>
        </div>

        <div className="container-page mt-16 grid gap-4 sm:grid-cols-12">
          <Photo image="storageSquall" reveal sizes="(min-width: 640px) 58vw, 100vw" className="aspect-[16/10] sm:col-span-7 sm:aspect-auto" />
          <Photo image="pressureWash" reveal sizes="(min-width: 640px) 42vw, 100vw" className="aspect-[4/3] sm:col-span-5" />
        </div>
      </section>

      {/* Principles */}
      <section aria-labelledby="principles-title" className="bg-sand">
        <div className="container-page grid gap-12 py-section lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-5">
            <Eyebrow>How we work</Eyebrow>
            <h2 id="principles-title" className="type-h2 mt-5">
              A well-repaired boat and a client who&apos;s happy with the result.
            </h2>
            <blockquote className="mt-10 border-l-2 border-brass pl-6">
              <p className="text-[1.0625rem] italic text-navy">&ldquo;{founderQuote.text}&rdquo;</p>
              <footer className="type-mono mt-3 text-xs text-muted">
                {founderQuote.name}, {founderQuote.source}
              </footer>
            </blockquote>
          </div>
          <ol className="grid content-start gap-px bg-line-strong lg:col-span-6 lg:col-start-7">
            {principles.map((p, i) => (
              <li key={p.title} className="grid grid-cols-[3rem_1fr] gap-4 bg-sand py-8">
                <span className="type-mono text-sm text-brass-ink">0{i + 1}</span>
                <div>
                  <h3 className="type-h3">{p.title}</h3>
                  <p className="mt-2">{p.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="container-page flex flex-col justify-between gap-8 py-16 lg:flex-row lg:items-center lg:py-20">
        <p className="type-h3 max-w-xl">See the yard for yourself — or tell us about your boat.</p>
        <div className="flex flex-col gap-3 sm:flex-row">
          <ButtonLink href="/plan-your-visit">Plan your visit</ButtonLink>
          <ButtonLink href="/facilities" variant="secondary" arrow={false}>
            Tour the facilities
          </ButtonLink>
        </div>
      </section>
    </>
  );
}
