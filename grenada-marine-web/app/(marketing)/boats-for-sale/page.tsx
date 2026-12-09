import type { Metadata } from "next";
import { EnquiryForm } from "@/components/forms/EnquiryForm";
import { Photo } from "@/components/media/Photo";
import { Eyebrow } from "@/components/ui/Button";
import { VesselCard } from "@/components/vessels/VesselCard";
import { site } from "@/content/site";
import { type VesselCategory, vesselCategories, vesselsBy } from "@/content/vessels";

export const metadata: Metadata = {
  title: "Boats for Sale in Grenada — Yachts & Project Boats",
  description:
    "Well-maintained yachts and affordable project boats for sale at Grenada Marine, St. David's, Grenada. Send an enquiry for current availability.",
  alternates: { canonical: "/boats-for-sale" },
};

const categoryImage: Record<VesselCategory, "travelift" | "pressureWash"> = {
  maintained: "travelift",
  project: "pressureWash",
};

export default function BoatsForSalePage() {
  const categories = (Object.keys(vesselCategories) as VesselCategory[]).map((key) => ({
    key,
    ...vesselCategories[key],
    vessels: vesselsBy(key),
  }));
  const total = categories.reduce((n, c) => n + c.vessels.length, 0);

  return (
    <>
      <section className="container-page pb-16 pt-12 lg:pb-20 lg:pt-20">
        <Eyebrow>Boats for sale</Eyebrow>
        <div className="mt-6 grid gap-8 lg:grid-cols-12 lg:items-end">
          <h1 className="type-h1 lg:col-span-8">Boats looking for their next owner.</h1>
          <p className="text-[1.0625rem] lg:col-span-4">
            From boats ready to sail away to project boats waiting for someone with the time and
            commitment to bring them back.
          </p>
        </div>
      </section>

      {categories.map((c, i) => (
        <section
          key={c.key}
          id={c.key}
          aria-labelledby={`${c.key}-title`}
          className={i % 2 === 0 ? "border-t hairline" : "border-t hairline bg-sand"}
        >
          <div className="container-page grid gap-10 py-16 lg:grid-cols-12 lg:gap-8 lg:py-24">
            <div className={`lg:col-span-5 ${i % 2 === 1 ? "lg:order-2 lg:col-start-8" : ""}`}>
              <p className="type-mono text-sm text-brass-ink">{String(i + 1).padStart(2, "0")}</p>
              <h2 id={`${c.key}-title`} className="type-h2 mt-4">
                {c.title}
              </h2>
              <p className="type-lede mt-6 text-navy">{c.lede}</p>
              <p className="mt-5 text-[1.0625rem]">{c.body}</p>
            </div>
            <div className={`lg:col-span-6 ${i % 2 === 1 ? "lg:order-1 lg:col-span-6" : "lg:col-start-7"}`}>
              <Photo
                image={categoryImage[c.key]}
                reveal
                sizes="(min-width: 1024px) 50vw, 100vw"
                className="aspect-[16/10]"
              />
            </div>

            <div className="lg:order-3 lg:col-span-12">
              {c.vessels.length > 0 ? (
                <div className="grid gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
                  {c.vessels.map((v) => (
                    <VesselCard key={v.slug} vessel={v} />
                  ))}
                </div>
              ) : (
                <p className="type-mono border-y border-line-strong py-5 text-sm text-muted">
                  No {c.key === "project" ? "project boats" : "boats"} are listed online at the
                  moment — send us an enquiry below for current availability.
                </p>
              )}
            </div>
          </div>
        </section>
      ))}

      <section id="enquire" aria-labelledby="enquire-title" className="on-dark bg-navy text-white">
        <div className="container-page grid gap-12 py-section lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-4">
            <p className="type-eyebrow text-brass">Enquire</p>
            <h2 id="enquire-title" className="type-h2 mt-5 !text-white">
              {total > 0 ? "Ask about a boat." : "Tell us what you're looking for."}
            </h2>
            <p className="mt-6 text-white/75">
              Your perfect boat might be just a message away. Tell us the type, size and budget
              you have in mind and we&apos;ll let you know what&apos;s available.
            </p>
            <p className="mt-6 text-white/75">
              Or call{" "}
              <a href={site.contact.phoneHref} className="text-white underline underline-offset-4">
                {site.contact.phone}
              </a>
              .
            </p>
          </div>
          <div className="bg-warm p-6 text-graphite sm:p-10 lg:col-span-7 lg:col-start-6">
            <EnquiryForm
              defaultTopic="Boats for sale"
              submitLabel="Send boat enquiry"
              messagePlaceholder="The kind of boat you're after — type, length, budget, and whether you'd consider a project."
            />
          </div>
        </div>
      </section>
    </>
  );
}
