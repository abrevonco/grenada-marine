import { Photo } from "@/components/media/Photo";
import { ButtonAnchor, ButtonLink, Eyebrow } from "@/components/ui/Button";
import { site } from "@/content/site";

export function Location() {
  return (
    <section aria-labelledby="location-title" className="section-y">
      <div className="container-page grid gap-12 lg:grid-cols-12 lg:gap-8">
        <div className="order-2 lg:order-1 lg:col-span-5">
          <Eyebrow>Finding us</Eyebrow>
          <h2 id="location-title" className="type-h2 mt-5">
            On Grenada&apos;s south-east coast.
          </h2>
          <p className="type-mono mt-8 text-[clamp(1.25rem,1rem+1.2vw,1.875rem)] leading-tight tracking-tight text-navy">
            12°01.20′N
            <br />
            61°40.42′W
          </p>

          <dl className="mt-10 divide-y divide-line border-y hairline text-[0.975rem]">
            <div className="grid gap-1 py-4 sm:grid-cols-[9rem_1fr]">
              <dt className="font-heading font-semibold text-navy">By sea</dt>
              <dd>St. David&apos;s Harbour, sheltered by reefs on either side. Call the office before you arrive.</dd>
            </div>
            <div className="grid gap-1 py-4 sm:grid-cols-[9rem_1fr]">
              <dt className="font-heading font-semibold text-navy">By road</dt>
              <dd>{site.address.street}, {site.address.locality} — around 45 minutes from St. George&apos;s.</dd>
            </div>
            <div className="grid gap-1 py-4 sm:grid-cols-[9rem_1fr]">
              <dt className="font-heading font-semibold text-navy">Clearance</dt>
              <dd>Customs & Immigration on site, {site.customsHours}.</dd>
            </div>
          </dl>

          <div className="mt-10 flex flex-col gap-3 sm:flex-row">
            <ButtonLink href="/plan-your-visit">Plan your visit</ButtonLink>
            <ButtonAnchor href={site.mapsUrl} variant="secondary" target="_blank" rel="noopener">
              Get directions
            </ButtonAnchor>
          </div>
        </div>

        <figure className="order-1 -mx-gutter lg:order-2 lg:col-span-7 lg:mx-0 lg:-mr-gutter">
          <Photo
            image="harbourApproach"
            reveal
            sizes="(min-width: 1024px) 60vw, 100vw"
            className="aspect-[16/10] lg:aspect-auto lg:h-full lg:min-h-[560px]"
          />
          <figcaption className="container-page mt-3 text-sm text-muted lg:px-0">
            Coming into St. David&apos;s Harbour, with the yard&apos;s masts against the hills.
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
