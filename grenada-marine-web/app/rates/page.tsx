import type { Metadata } from "next";
import { RateFinder } from "@/components/rates/RateFinder";
import { RateGroupTables } from "@/components/rates/RateTable";
import { ButtonAnchor, ButtonLink, Eyebrow } from "@/components/ui/Button";
import { paymentTerms, rateGroups, rateSheet } from "@/content/rates";
import { site } from "@/content/site";

export const metadata: Metadata = {
  title: "Yard Rates — Haul-Out, Storage & Labour",
  description:
    "Published Grenada Marine yard rates in US dollars: haul and launch by length, storage ashore per foot per day, dock and moorings, utilities and hourly labour.",
  alternates: { canonical: "/rates" },
};

export default function RatesPage() {
  return (
    <>
      <section className="container-page pb-12 pt-12 lg:pb-16 lg:pt-20">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <Eyebrow>Rates</Eyebrow>
            <h1 className="type-h1 mt-6">Clear rates, per foot and per day.</h1>
            <p className="type-lede mt-8 max-w-2xl text-graphite/85">
              Haul-out, storage and labour rates for the yard. Larger and specialist jobs are
              quoted individually once we know the boat and the work.
            </p>
          </div>

          <aside className="self-end border-l-2 border-brass bg-white p-6 lg:col-span-4 lg:col-start-9">
            <p className="type-eyebrow text-brass-ink">Rate sheet</p>
            <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-[0.9375rem]">
              <dt className="text-muted">Effective</dt>
              <dd className="font-heading font-semibold text-navy">{rateSheet.effective}</dd>
              <dt className="text-muted">Currency</dt>
              <dd className="font-heading font-semibold text-navy">US dollars</dd>
            </dl>
            <p className="mt-4 text-sm">
              These are the most recently published rates. Rates can change at the start of
              each year — please confirm with the office before you book.
            </p>
            <a href={rateSheet.pdf} className="text-link mt-4 inline-block text-sm" download>
              Download the rate sheet (PDF, 86 KB)
            </a>
          </aside>
        </div>
      </section>

      {/* Rate finder */}
      <section aria-label="Rate finder" className="bg-mist">
        <div className="container-page py-12 lg:py-16">
          <RateFinder />
        </div>
      </section>

      {/* Full tables */}
      <section aria-labelledby="tables-title" className="container-page grid grid-cols-1 gap-12 py-16 lg:grid-cols-12 lg:gap-8 lg:py-24">
        <nav aria-labelledby="tables-title" className="lg:col-span-3">
          <div className="lg:sticky lg:top-[calc(var(--header-height)+2rem)]">
            <h2 id="tables-title" className="type-eyebrow text-muted">
              Rate sheet
            </h2>
            <ul className="-mx-gutter mt-4 flex gap-2 overflow-x-auto px-gutter pb-2 lg:mx-0 lg:block lg:space-y-1 lg:overflow-visible lg:px-0">
              {rateGroups.map((g) => (
                <li key={g.id} className="flex-none">
                  <a
                    href={`#${g.id}`}
                    className="block whitespace-nowrap border hairline bg-white px-4 py-2.5 font-heading text-[0.9375rem] font-medium text-navy hover:border-navy lg:border-0 lg:bg-transparent lg:px-0 lg:py-1.5 lg:hover:text-teal-ink"
                  >
                    {g.title}
                  </a>
                </li>
              ))}
              <li className="flex-none">
                <a
                  href="#payment"
                  className="block whitespace-nowrap border hairline bg-white px-4 py-2.5 font-heading text-[0.9375rem] font-medium text-navy hover:border-navy lg:border-0 lg:bg-transparent lg:px-0 lg:py-1.5 lg:hover:text-teal-ink"
                >
                  Deposits & payment
                </a>
              </li>
            </ul>
          </div>
        </nav>

        <div className="grid min-w-0 grid-cols-1 gap-20 lg:col-span-8 lg:col-start-5">
          {rateGroups.map((g) => (
            <section key={g.id} id={g.id} aria-labelledby={`${g.id}-title`}>
              <h2 id={`${g.id}-title`} className="type-h2">
                {g.title}
              </h2>
              <p className="mb-8 mt-3 max-w-xl text-[1rem] text-muted">{g.intro}</p>
              <RateGroupTables group={g} />
            </section>
          ))}

          <section id="payment" aria-labelledby="payment-title" className="border-t border-line-strong pt-14">
            <h2 id="payment-title" className="type-h2">
              Deposits & payment.
            </h2>
            <div className="mt-10 grid gap-10 md:grid-cols-2">
              <div>
                <h3 className="type-eyebrow text-muted">Reservation deposits</h3>
                <dl className="mt-4 divide-y divide-line border-y hairline">
                  {paymentTerms.deposits.map((d) => (
                    <div key={d.label} className="flex justify-between gap-6 py-3">
                      <dt>{d.label}</dt>
                      <dd className="type-mono text-navy">{d.value}</dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-3 text-sm text-muted">Deposits are non-refundable.</p>
              </div>
              <div>
                <h3 className="type-eyebrow text-muted">We accept</h3>
                <ul className="mt-4 divide-y divide-line border-y hairline">
                  {paymentTerms.accepted.map((a) => (
                    <li key={a} className="py-3">
                      {a}
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-sm text-muted">Not accepted: {paymentTerms.notAccepted}</p>
              </div>
            </div>
            <ul className="mt-10 space-y-3 text-[1rem]">
              {paymentTerms.conditions.map((c) => (
                <li key={c} className="flex gap-3">
                  <span aria-hidden="true" className="text-brass-ink">—</span>
                  {c}
                </li>
              ))}
            </ul>
          </section>
        </div>
      </section>

      <section className="on-dark bg-navy text-white">
        <div className="container-page flex flex-col justify-between gap-8 py-16 lg:flex-row lg:items-center">
          <div>
            <h2 className="type-h3 !text-white">Need a figure for a specific job?</h2>
            <p className="mt-2 text-white/75">
              Send us your boat&apos;s details and work list and we&apos;ll prepare an estimate.
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <ButtonLink href="/book?service=estimate" variant="light">
              Request an estimate
            </ButtonLink>
            <ButtonAnchor href={site.contact.phoneHref} variant="ghost-light">
              Call {site.contact.phone}
            </ButtonAnchor>
          </div>
        </div>
      </section>
    </>
  );
}
