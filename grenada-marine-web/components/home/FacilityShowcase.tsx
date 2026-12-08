import { Photo } from "@/components/media/Photo";
import { ButtonLink, Eyebrow } from "@/components/ui/Button";
import { liftingEquipment } from "@/content/facilities";

export function FacilityShowcase() {
  return (
    <section aria-labelledby="facility-title" className="section-y">
      <div className="container-page grid gap-12 lg:grid-cols-12 lg:gap-8">
        <figure className="lg:col-span-5 lg:row-span-2">
          <Photo
            image="dockSailboat"
            reveal
            sizes="(min-width: 1024px) 40vw, 100vw"
            className="aspect-[4/5] lg:aspect-[3/4]"
          />
          <figcaption className="mt-3 text-sm text-muted">
            Alongside the dock, with the yard office and storage area behind.
          </figcaption>
        </figure>

        <div className="lg:col-span-6 lg:col-start-7 lg:pt-12">
          <Eyebrow>Facilities</Eyebrow>
          <h2 id="facility-title" className="type-h2 mt-5">
            Built around a sheltered harbour.
          </h2>
          <p className="mt-6 max-w-xl text-[1.0625rem]">
            St. David&apos;s Harbour is protected by reefs and the headland on either side. The
            Travelift slipway, a 100-metre alongside dock with power and water, and the
            storage yard all sit on the same ten-acre site — along with a chandlery, a sail loft
            and Laura&apos;s restaurant on the beach.
          </p>

          <dl className="mt-10 grid grid-cols-2 gap-px border hairline bg-line">
            {liftingEquipment.map((spec) => (
              <div key={spec.label} className="bg-warm p-5">
                <dt className="type-eyebrow !text-[0.6875rem] text-muted">{spec.label}</dt>
                <dd className="mt-3 font-heading text-3xl font-medium tracking-tight text-navy">
                  <span className="tabular">{spec.value}</span>
                  {spec.unit && (
                    <span className="ml-1.5 text-base font-semibold text-muted">{spec.unit}</span>
                  )}
                </dd>
              </div>
            ))}
          </dl>

          <ButtonLink href="/facilities" variant="secondary" className="mt-10">
            Tour the facilities
          </ButtonLink>
        </div>

        <figure className="lg:col-span-7 lg:col-start-6 lg:mt-8">
          <Photo
            image="waterfront"
            reveal
            sizes="(min-width: 1024px) 58vw, 100vw"
            className="aspect-[16/9] sm:aspect-[3/1]"
          />
          <figcaption className="mt-3 text-sm text-muted">
            The view back to the beach from the end of the dock.
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
