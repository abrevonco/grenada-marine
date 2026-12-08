import { Photo, PhotoCredit } from "@/components/media/Photo";
import { ButtonLink } from "@/components/ui/Button";
import { facts, site } from "@/content/site";

const figures = [
  { value: `${facts.travelliftTons}`, unit: "t", label: "Marine Travelift" },
  { value: `${facts.maxBeamFt}`, unit: "ft", label: "Maximum beam" },
  { value: `${facts.storageCapacity}`, unit: "", label: "Yachts stored ashore", prefix: "≈" },
  { value: `${facts.acres}`, unit: "ac", label: "Beachfront yard" },
  { value: "1999", unit: "", label: "First boat hauled" },
];

export function Hero() {
  return (
    <section aria-labelledby="hero-title" className="relative overflow-hidden">
      <div className="container-page grid gap-10 pt-6 lg:grid-cols-12 lg:gap-0 lg:pt-10">
        {/* Headline column */}
        <div className="relative z-10 flex flex-col lg:col-span-6 lg:pb-16 lg:pr-10 xl:col-span-5 xl:pr-0">
          <p className="type-eyebrow flex flex-wrap items-center gap-x-3 gap-y-1 text-teal-ink">
            <span>St. David&apos;s Harbour</span>
            <span aria-hidden="true" className="h-px w-6 bg-brass" />
            <span>Grenada, W.I.</span>
          </p>

          <h1 id="hero-title" className="type-display mt-8 lg:mt-12 lg:!text-[clamp(3.5rem,6.6vw,6.75rem)]">
            <span className="block">Your vessel.</span>
            <span className="block text-teal-ink">In capable hands.</span>
          </h1>

          <p className="type-lede mt-8 max-w-[28rem] text-graphite/85 lg:mt-10 lg:!text-[1.375rem]">
            Haul-out, storage ashore, maintenance and complete refits — from a family-owned
            yard that has been lifting boats out of St. David&apos;s Harbour since 1999.
          </p>

          <div className="mt-10 flex flex-col gap-3 xs:flex-row">
            <ButtonLink href="/services">Explore marine services</ButtonLink>
            <ButtonLink href="/plan-your-visit" variant="secondary" arrow={false}>
              Plan your visit
            </ButtonLink>
          </div>

          <p className="type-mono mt-auto hidden pt-16 text-xs tracking-wider text-muted lg:block">
            {site.coordinates.display}
          </p>
        </div>

        {/* Photograph — bleeds to the right edge on large screens */}
        <figure className="relative -mx-gutter lg:col-span-6 lg:mx-0 lg:-mr-gutter xl:col-span-7">
          <Photo
            image="travelift"
            preload
            quality={85}
            sizes="(min-width: 1280px) 58vw, (min-width: 1024px) 50vw, 100vw"
            className="aspect-[4/5] sm:aspect-[16/11] lg:aspect-auto lg:h-[min(calc(100dvh-var(--header-height)-7rem),720px)] lg:min-h-[560px]"
          />
          <figcaption className="absolute bottom-0 left-0 flex max-w-[calc(100%-1.5rem)] flex-col gap-1 bg-navy px-5 py-4 text-white lg:-left-px">
            <span className="type-eyebrow text-brass">Haul-out</span>
            <span className="text-sm text-white/85">
              Lifted in the slings of our 70-ton Marine Travelift.
            </span>
            <PhotoCredit image="travelift" className="text-white/70" />
          </figcaption>
        </figure>
      </div>

      {/* Key figures */}
      <div className="container-page">
        <dl className="grid grid-cols-2 border-t hairline sm:grid-cols-3 lg:grid-cols-5">
          {figures.map((f, i) => (
            <div
              key={f.label}
              className={`flex flex-col-reverse gap-2 border-b hairline py-6 pr-4 sm:py-8 lg:border-b-0 ${
                i > 0 ? "lg:border-l lg:pl-6" : ""
              } ${i % 2 === 1 ? "border-l pl-4 sm:border-l-0 sm:pl-0" : ""} ${
                i === 4 ? "col-span-2 sm:col-span-1" : ""
              }`}
            >
              <dt className="type-eyebrow !text-[0.6875rem] text-muted">{f.label}</dt>
              <dd className="font-heading text-[2.25rem] font-medium leading-none tracking-tight text-navy sm:text-[2.75rem]">
                {f.prefix && <span className="text-brass-ink">{f.prefix}</span>}
                <span className="tabular">{f.value}</span>
                {f.unit && <span className="ml-1 text-[0.45em] font-semibold text-muted">{f.unit}</span>}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
