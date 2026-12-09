import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EnquiryForm } from "@/components/forms/EnquiryForm";
import { Eyebrow } from "@/components/ui/Button";
import { formatPrice } from "@/components/vessels/VesselCard";
import { getVessel, vessels } from "@/content/vessels";

/**
 * Every page in this segment is prerendered from local content, so a
 * blocking navigation is effectively instant; it avoids a skeleton flash
 * while the App Shell resolves `params`.
 */
export const instant = false;

/**
 * With Cache Components, generateStaticParams must return at least one
 * entry. While no listings are published we return a placeholder that
 * resolves to a 404 (see Next.js docs: generate-static-params).
 */
export function generateStaticParams() {
  return vessels.length > 0
    ? vessels.map((v) => ({ slug: v.slug }))
    : [{ slug: "__no-listings__" }];
}

export async function generateMetadata({
  params,
}: PageProps<"/boats-for-sale/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const v = getVessel(slug);
  if (!v) return { robots: { index: false } };
  return {
    title: `${v.name} — ${v.year ?? ""} ${v.make} ${v.model} for sale`.replace(/\s+/g, " "),
    description: v.summary,
    alternates: { canonical: `/boats-for-sale/${v.slug}` },
    openGraph: v.photos[0] ? { images: [{ url: v.photos[0].src, alt: v.photos[0].alt }] } : undefined,
  };
}

export default async function VesselPage({ params }: PageProps<"/boats-for-sale/[slug]">) {
  const { slug } = await params;
  const v = getVessel(slug);
  if (!v) notFound();

  const specs: [string, string | undefined][] = [
    ["Type", v.type],
    ["Builder", v.make],
    ["Model", v.model],
    ["Year", v.year?.toString()],
    ["Length overall", `${v.lengthFt} ft`],
    ["Beam", v.beamFt ? `${v.beamFt} ft` : undefined],
    ["Draft", v.draftFt ? `${v.draftFt} ft` : undefined],
    ["Hull", v.hullMaterial],
    ["Engines", v.engines],
    ["Lying", v.location],
  ];
  const [lead, ...gallery] = v.photos;

  return (
    <>
      <section className="container-page pb-12 pt-10 lg:pt-16">
        <nav aria-label="Breadcrumb" className="type-eyebrow !text-[0.6875rem] text-muted">
          <Link href="/boats-for-sale" className="link-underline">
            Boats for sale
          </Link>{" "}
          / <span className="text-navy">{v.name}</span>
        </nav>
        <div className="mt-8 grid gap-6 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-8">
            <Eyebrow>{v.category === "project" ? "Project boat" : "Ready to sail"}</Eyebrow>
            <h1 className="type-h1 mt-4">{v.name}</h1>
            <p className="type-lede mt-4 text-muted">
              {[v.year, v.make, v.model].filter(Boolean).join(" ")}
            </p>
          </div>
          <p className="type-mono text-2xl text-navy lg:col-span-4 lg:text-right">{formatPrice(v)}</p>
        </div>
      </section>

      {lead && (
        <div className="container-page">
          <div className="relative aspect-[16/9] overflow-hidden bg-sand">
            <Image src={lead.src} alt={lead.alt} fill preload sizes="100vw" className="object-cover" />
          </div>
          {gallery.length > 0 && (
            <ul className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
              {gallery.map((p) => (
                <li key={p.src} className="relative aspect-[4/3] overflow-hidden bg-sand">
                  <Image src={p.src} alt={p.alt} fill sizes="25vw" className="object-cover" />
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <section className="container-page grid gap-12 py-16 lg:grid-cols-12 lg:gap-8 lg:py-24">
        <div className="lg:col-span-7">
          {v.description.map((p, i) => (
            <p key={i} className={i === 0 ? "type-lede text-navy" : "mt-6 text-[1.0625rem]"}>
              {p}
            </p>
          ))}
          {v.highlights && (
            <ul className="mt-10 space-y-2">
              {v.highlights.map((h) => (
                <li key={h} className="flex gap-3">
                  <span aria-hidden="true" className="text-brass-ink">—</span>
                  {h}
                </li>
              ))}
            </ul>
          )}
        </div>
        <aside className="lg:col-span-4 lg:col-start-9">
          <h2 className="type-eyebrow text-muted">Specifications</h2>
          <dl className="mt-4 divide-y divide-line border-y hairline">
            {specs
              .filter((s): s is [string, string] => Boolean(s[1]))
              .map(([k, val]) => (
                <div key={k} className="flex justify-between gap-6 py-3 text-[0.9375rem]">
                  <dt className="text-muted">{k}</dt>
                  <dd className="type-mono text-right text-navy">{val}</dd>
                </div>
              ))}
          </dl>
        </aside>
      </section>

      <section className="bg-mist">
        <div className="container-page grid gap-10 py-16 lg:grid-cols-12 lg:py-24">
          <div className="lg:col-span-4">
            <h2 className="type-h2">Ask about {v.name}.</h2>
            <p className="mt-4">Send us your questions and the yard office will reply with what we know about her.</p>
          </div>
          <div className="bg-warm p-6 sm:p-10 lg:col-span-7 lg:col-start-6">
            <EnquiryForm
              defaultTopic="Boats for sale"
              vessel={`${v.name} (${v.slug})`}
              submitLabel="Send enquiry"
              messagePlaceholder={`Questions about ${v.name}, or when you'd like to see her.`}
            />
          </div>
        </div>
      </section>
    </>
  );
}
