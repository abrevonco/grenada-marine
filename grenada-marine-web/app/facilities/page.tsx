import type { Metadata } from "next";
import Link from "next/link";
import { Photo, PhotoCredit } from "@/components/media/Photo";
import { ButtonLink, Eyebrow } from "@/components/ui/Button";
import { amenities, liftingEquipment, onSite, yardFeatures } from "@/content/facilities";
import { services } from "@/content/services";
import { site } from "@/content/site";

export const metadata: Metadata = {
  title: "Boatyard Facilities — Travelift, Storage & Dock",
  description:
    "A 70-ton Marine Travelift, storage ashore for around 250 yachts, a 100 m alongside dock with power and water, on-site chandlery, sail loft and restaurant at St. David's Harbour, Grenada.",
  alternates: { canonical: "/facilities" },
};

export default function FacilitiesPage() {
  return (
    <>
      <section className="container-page pb-12 pt-12 lg:pt-20">
        <Eyebrow>Facilities</Eyebrow>
        <div className="mt-6 grid gap-8 lg:grid-cols-12 lg:items-end">
          <h1 className="type-h1 lg:col-span-8">Ten acres on St. David&apos;s Harbour.</h1>
          <p className="text-[1.0625rem] lg:col-span-4">
            The slipway, the storage yard, the workshops, the dock and the beach are all on one
            site, so your boat — and you — rarely need to leave it.
          </p>
        </div>
      </section>

      <figure>
        <Photo image="marinaDock" preload sizes="100vw" className="aspect-[16/10] w-full sm:aspect-[21/9]" />
        <figcaption className="container-page mt-3 text-sm text-muted">
          Yachts along the dock in St. David&apos;s Harbour.
        </figcaption>
      </figure>

      {/* The yard */}
      <section aria-labelledby="yard-title" className="section-y">
        <div className="container-page grid gap-12 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-4">
            <div className="lg:sticky lg:top-[calc(var(--header-height)+2rem)]">
              <p className="type-mono text-sm text-brass-ink">01</p>
              <h2 id="yard-title" className="type-h2 mt-4">
                The storage yard.
              </h2>
              <p className="mt-6 text-[1.0625rem]">
                Storage runs up the valley from the waterfront, laid out in areas by boat type.
              </p>
              <ul className="mt-8 divide-y divide-line border-y hairline">
                {yardFeatures.map((f) => (
                  <li key={f} className="py-3 text-[0.975rem]">
                    {f}
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div className="grid gap-4 lg:col-span-8">
            <Photo image="yardAerial" reveal sizes="(min-width: 1024px) 66vw, 100vw" className="aspect-[4/3]" />
            <Photo image="storageSquall" reveal sizes="(min-width: 1024px) 66vw, 100vw" className="aspect-[21/9]" />
            <p className="text-sm text-muted">
              The yard from the air, and boats on stands as a squall comes over the hills.
            </p>
          </div>
        </div>
      </section>

      {/* Lifting */}
      <section aria-labelledby="lift-title" className="on-dark bg-navy text-white">
        <div className="container-page grid gap-12 py-section lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-5">
            <p className="type-mono text-sm text-brass">02</p>
            <h2 id="lift-title" className="type-h2 mt-4 !text-white">
              Lifting and moving boats.
            </h2>
            <p className="mt-6 max-w-md text-white/75">
              Hauling and launching runs on a Marine Travelift. Inside the yard, a Travelift
              stacker and a Hostar stacker place and retrieve boats in storage.
            </p>

            <dl className="mt-10 border-t border-white/15">
              {liftingEquipment.map((spec) => (
                <div
                  key={spec.label}
                  className="flex items-baseline justify-between gap-6 border-b border-white/15 py-5"
                >
                  <dt className="text-white/80">{spec.label}</dt>
                  <dd className="font-heading text-4xl font-medium tracking-tight text-white">
                    <span className="tabular">{spec.value}</span>
                    <span className="type-mono ml-2 text-sm text-brass">{spec.unit}</span>
                  </dd>
                </div>
              ))}
            </dl>
            <p className="mt-6 text-sm text-white/65">
              Boats beyond these limits: call the office to discuss before booking.
            </p>
          </div>

          <figure className="lg:col-span-6 lg:col-start-7">
            <Photo image="travelift" reveal sizes="(min-width: 1024px) 50vw, 100vw" className="aspect-[4/3] lg:aspect-[4/5]" />
            <figcaption className="mt-3 flex flex-col gap-1 text-sm text-white/60 sm:flex-row sm:justify-between">
              <span>A sailing yacht in the Travelift slings.</span>
              <PhotoCredit image="travelift" />
            </figcaption>
          </figure>
        </div>
      </section>

      {/* Waterfront */}
      <section aria-labelledby="dock-title" className="section-y">
        <div className="container-page grid gap-12 lg:grid-cols-12 lg:gap-8">
          <figure className="lg:col-span-5">
            <Photo image="dockSailboat" reveal sizes="(min-width: 1024px) 40vw, 100vw" className="aspect-[4/5]" />
            <figcaption className="mt-3 text-sm text-muted">Alongside the dock.</figcaption>
          </figure>
          <div className="lg:col-span-6 lg:col-start-7 lg:pt-16">
            <p className="type-mono text-sm text-brass-ink">03</p>
            <h2 id="dock-title" className="type-h2 mt-4">
              The dock and the harbour.
            </h2>
            <p className="mt-6 text-[1.0625rem]">
              St. David&apos;s Harbour is protected by reefs and the headland on either side. Our
              100-metre alongside dock has power and water, and there is a separate service dock. Moorings are available in
              the harbour, and diesel is on site.
            </p>
            <dl className="mt-10 grid grid-cols-2 gap-px border hairline bg-line">
              {[
                ["Alongside dock", "100 m"],
                ["Shore power & water", "On the dock"],
                ["Service dock", "Daily rate"],
                ["Moorings", "Daily rate"],
              ].map(([k, v]) => (
                <div key={k} className="bg-warm p-5">
                  <dt className="type-eyebrow !text-[0.6875rem] text-muted">{k}</dt>
                  <dd className="mt-2 font-heading text-xl font-semibold text-navy">{v}</dd>
                </div>
              ))}
            </dl>
            <ButtonLink href="/rates#dock" variant="secondary" className="mt-10">
              Dock & mooring rates
            </ButtonLink>
          </div>
        </div>
      </section>

      {/* Workshops */}
      <section aria-labelledby="shops-title" className="bg-sand">
        <div className="container-page grid gap-12 py-section lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-5">
            <p className="type-mono text-sm text-brass-ink">04</p>
            <h2 id="shops-title" className="type-h2 mt-4">
              Workshops and trades.
            </h2>
            <p className="mt-6 max-w-md text-[1.0625rem]">
              Mechanical, electrical, glass, paint, rigging, metal and wood — every trade works
              on site, under one work list and one schedule.
            </p>
          </div>
          <ul className="grid gap-px border-y border-line-strong bg-line sm:grid-cols-2 lg:col-span-7">
            {services
              .filter((s) => s.slug !== "haul-out-and-launching" && s.slug !== "storage-and-hurricane-season")
              .map((s) => (
                <li key={s.slug} className="bg-sand">
                  <Link href={`/services/${s.slug}`} className="group block py-6 sm:px-6">
                    <span className="type-mono text-xs text-brass-ink">{s.index}</span>
                    <span className="mt-2 block font-heading text-xl font-semibold text-navy group-hover:text-teal-ink">
                      {s.name}
                    </span>
                    <span className="mt-1 block text-[0.9375rem] text-muted">{s.summary}</span>
                  </Link>
                </li>
              ))}
          </ul>
        </div>
      </section>

      {/* Hospitality */}
      <section aria-labelledby="amenities-title" className="section-y">
        <div className="container-page">
          <div className="grid gap-8 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <p className="type-mono text-sm text-brass-ink">05</p>
              <h2 id="amenities-title" className="type-h2 mt-4">
                Beach, restaurant and the everyday essentials.
              </h2>
            </div>
            <p className="self-end text-[1.0625rem] lg:col-span-5 lg:col-start-8">
              Laura&apos;s restaurant and bar sits on a shallow, calm, white-sand beach that is
              safe for children. For everything else, we run transport to St. George&apos;s and
              Grand Anse.
            </p>
          </div>

          <figure className="-mx-gutter mt-12 lg:mx-0">
            <Photo image="waterfront" reveal sizes="100vw" className="aspect-[16/9] sm:aspect-[3/1]" />
            <figcaption className="container-page mt-3 text-sm text-muted lg:px-0">
              The beach and waterfront from the end of the dock.
            </figcaption>
          </figure>

          <div className="mt-14 grid gap-12 lg:grid-cols-12 lg:gap-8">
            <ul className="grid gap-px border-y hairline bg-line sm:grid-cols-2 lg:col-span-8">
              {onSite.map((p) => (
                <li key={p.name} className="bg-warm py-6 sm:pr-8">
                  <p className="type-eyebrow !text-[0.6875rem] text-brass-ink">{p.kind}</p>
                  <p className="mt-2 font-heading text-xl font-semibold text-navy">{p.name}</p>
                  <p className="mt-1 text-[0.9375rem] text-muted">{p.detail}</p>
                </li>
              ))}
            </ul>
            <div className="lg:col-span-3 lg:col-start-10">
              <h3 className="type-eyebrow text-muted">Also on site</h3>
              <ul className="mt-5 space-y-2.5 text-[0.975rem]">
                {amenities.map((a) => (
                  <li key={a} className="flex gap-3">
                    <span aria-hidden="true" className="text-brass-ink">—</span>
                    {a}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      <section className="border-t hairline">
        <div className="container-page flex flex-col justify-between gap-8 py-16 lg:flex-row lg:items-center">
          <p className="type-h3 max-w-2xl">
            Arriving soon? Customs & Immigration are on site {site.customsHours.toLowerCase()}.
          </p>
          <ButtonLink href="/plan-your-visit">Plan your visit</ButtonLink>
        </div>
      </section>
    </>
  );
}
