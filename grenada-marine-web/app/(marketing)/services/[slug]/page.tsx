import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Photo, PhotoCredit } from "@/components/media/Photo";
import { RateGroupTables } from "@/components/rates/RateTable";
import { Arrow, ButtonLink, Eyebrow } from "@/components/ui/Button";
import { getRateGroup, rateSheet } from "@/content/rates";
import { getService, services } from "@/content/services";
import { site } from "@/content/site";
import { JsonLd } from "@/lib/jsonld";

/**
 * Every page in this segment is prerendered from local content, so a
 * blocking navigation is effectively instant; it avoids a skeleton flash
 * while the App Shell resolves `params`.
 */
export const instant = false;

export function generateStaticParams() {
  return services.map((s) => ({ slug: s.slug }));
}

export async function generateMetadata({ params }: PageProps<"/services/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const service = getService(slug);
  if (!service) return {};
  return {
    title: service.seo.title,
    description: service.seo.description,
    alternates: { canonical: `/services/${service.slug}` },
  };
}

export default async function ServicePage({ params }: PageProps<"/services/[slug]">) {
  const { slug } = await params;
  const service = getService(slug);
  if (!service) notFound();

  const position = services.findIndex((s) => s.slug === service.slug);
  const next = services[(position + 1) % services.length];
  const [lede, ...rest] = service.intro;

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Service",
          name: service.name,
          serviceType: service.name,
          description: service.seo.description,
          areaServed: "Grenada",
          provider: { "@id": `${site.url}/#business` },
          url: `${site.url}/services/${service.slug}`,
        }}
      />

      {/* Hero — photographic where we have a genuine photo, typographic otherwise */}
      {service.image ? (
        <section className="container-page grid gap-10 pb-16 pt-10 lg:grid-cols-12 lg:gap-8 lg:pb-24 lg:pt-16">
          <div className="flex flex-col lg:col-span-6 lg:pr-8">
            <Breadcrumb name={service.name} />
            <p className="type-mono mt-10 text-sm text-brass-ink">
              {service.index} / {String(services.length).padStart(2, "0")}
            </p>
            <Eyebrow className="mt-3">{service.name}</Eyebrow>
            <h1 className="type-h1 mt-5">{service.headline}</h1>
          </div>
          <figure className="-mx-gutter lg:col-span-6 lg:mx-0 lg:-mr-gutter">
            <Photo
              image={service.image}
              preload
              sizes="(min-width: 1024px) 50vw, 100vw"
              className="aspect-[4/3] lg:aspect-[5/4]"
            />
            <figcaption className="container-page mt-3 flex flex-col gap-1 text-sm text-muted sm:flex-row sm:justify-between lg:px-0">
              <span>{service.imageCaption}</span>
              <PhotoCredit image={service.image} />
            </figcaption>
          </figure>
        </section>
      ) : (
        <section className="on-dark bg-navy text-white">
          <div className="container-page relative overflow-hidden pb-16 pt-10 lg:pb-24 lg:pt-16">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -right-4 top-0 select-none font-heading text-[clamp(10rem,30vw,26rem)] font-medium leading-none tracking-tighter text-white/[0.05]"
            >
              {service.index}
            </span>
            <Breadcrumb name={service.name} tone="light" />
            <div className="relative mt-10 grid gap-10 lg:grid-cols-12">
              <div className="lg:col-span-8">
                <Eyebrow className="!text-brass">{service.name}</Eyebrow>
                <h1 className="type-h1 mt-5 !text-white">{service.headline}</h1>
              </div>
              <ul className="type-mono self-end space-y-2 text-sm text-white/75 lg:col-span-4">
                {service.items.map((i) => (
                  <li key={i.name} className="flex gap-3">
                    <span className="text-brass">—</span>
                    {i.name}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}

      {/* Introduction & scope */}
      <section className="container-page grid gap-12 py-16 lg:grid-cols-12 lg:gap-8 lg:py-24">
        <div className="lg:col-span-7">
          <p className="type-lede text-navy">{lede}</p>
          {rest.map((p) => (
            <p key={p.slice(0, 24)} className="mt-6 max-w-2xl text-[1.0625rem]">
              {p}
            </p>
          ))}

          {service.provenance && (
            <figure className="mt-12 border-l-2 border-brass pl-6">
              <blockquote className="font-heading text-xl font-medium leading-snug text-navy">
                {service.provenance.text}
              </blockquote>
              <figcaption className="type-mono mt-3 text-xs text-muted">
                Source: {service.provenance.source}
              </figcaption>
            </figure>
          )}
        </div>

        <div className="lg:col-span-4 lg:col-start-9">
          <h2 className="type-eyebrow text-muted">What we do</h2>
          <dl className="mt-5 divide-y divide-line border-y hairline">
            {service.items.map((item) => (
              <div key={item.name} className="py-4">
                <dt className="font-heading font-semibold text-navy">{item.name}</dt>
                {item.detail && <dd className="mt-1 text-[0.9375rem] text-muted">{item.detail}</dd>}
              </div>
            ))}
          </dl>

          {service.brands && (
            <div className="mt-10">
              <h2 className="type-eyebrow text-muted">Manufacturers we work with</h2>
              <p className="mt-4 font-heading text-lg font-semibold leading-relaxed text-navy/80">
                {service.brands.join(" · ")}
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Good to know */}
      <section aria-labelledby="notes-title" className="bg-mist">
        <div className="container-page grid gap-10 py-16 lg:grid-cols-12 lg:py-24">
          <div className="lg:col-span-4">
            <Eyebrow>Before you book</Eyebrow>
            <h2 id="notes-title" className="type-h2 mt-5">
              Good to know.
            </h2>
          </div>
          <ol className="grid gap-px bg-line lg:col-span-8">
            {service.goodToKnow.map((note, i) => (
              <li key={note} className="grid grid-cols-[2.5rem_1fr] gap-4 bg-mist py-5">
                <span className="type-mono text-sm text-brass-ink">{String(i + 1).padStart(2, "0")}</span>
                <p className="text-[1rem]">{note}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Rates excerpt */}
      <section aria-labelledby="rates-title" className="container-page py-16 lg:py-24">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <Eyebrow>Rates</Eyebrow>
            <h2 id="rates-title" className="type-h2 mt-5">
              Published rates.
            </h2>
          </div>
          <p className="max-w-sm text-sm text-muted">
            From the yard rate sheet effective {rateSheet.effective}. All prices in US dollars;
            please confirm current rates with the office.
          </p>
        </div>
        <div className="mt-12 grid gap-14 lg:grid-cols-2 lg:gap-12">
          {service.rateGroups.map((id) => {
            const group = getRateGroup(id);
            return (
              <div key={id}>
                <h3 className="type-h3">{group.title}</h3>
                <p className="mb-6 mt-2 text-[0.9375rem] text-muted">{group.intro}</p>
                <RateGroupTables group={group} />
              </div>
            );
          })}
        </div>
        <Link
          href="/rates"
          className="group mt-12 inline-flex items-center gap-3 font-heading font-semibold text-navy"
        >
          <span className="link-underline">See the full rate sheet</span>
          <Arrow />
        </Link>
      </section>

      {/* Next steps */}
      <section className="border-t hairline">
        <div className="container-page grid gap-10 py-16 lg:grid-cols-12 lg:py-20">
          <div className="lg:col-span-7">
            <h2 className="type-h2">Tell us about your boat.</h2>
            <p className="mt-4 max-w-lg text-[1.0625rem]">
              Start a booking with your vessel details and the work you have in mind. We&apos;ll
              come back to you to confirm dates and costs.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <ButtonLink href={`/book?service=${service.bookingService}`}>Start a booking</ButtonLink>
              <ButtonLink href="/plan-your-visit#enquire" variant="secondary" arrow={false}>
                Ask a question first
              </ButtonLink>
            </div>
          </div>
          <Link
            href={`/services/${next.slug}`}
            className="group flex flex-col justify-between border-t border-line-strong pt-6 lg:col-span-4 lg:col-start-9 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0"
          >
            <span className="type-eyebrow text-muted">Next service</span>
            <span className="mt-4 flex items-end justify-between gap-4">
              <span className="type-h3 link-underline">{next.name}</span>
              <Arrow className="mb-2 text-navy transition-transform group-hover:translate-x-1" />
            </span>
          </Link>
        </div>
      </section>
    </>
  );
}

function Breadcrumb({ name, tone = "dark" }: { name: string; tone?: "dark" | "light" }) {
  const muted = tone === "dark" ? "text-muted" : "text-white/60";
  return (
    <nav aria-label="Breadcrumb">
      <ol className={`type-eyebrow flex flex-wrap gap-2 !text-[0.6875rem] ${muted}`}>
        <li>
          <Link href="/services" className="link-underline">
            Services
          </Link>
        </li>
        <li aria-hidden="true">/</li>
        <li aria-current="page" className={tone === "dark" ? "text-navy" : "text-white"}>
          {name}
        </li>
      </ol>
    </nav>
  );
}
