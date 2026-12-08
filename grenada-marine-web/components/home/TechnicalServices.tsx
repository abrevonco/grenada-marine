import { ServiceIndex } from "@/components/services/ServiceIndex";
import { ButtonLink, Eyebrow } from "@/components/ui/Button";
import { services } from "@/content/services";

export function TechnicalServices() {
  return (
    <section aria-labelledby="services-title" className="section-y bg-mist">
      <div className="container-page">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <Eyebrow>Marine services</Eyebrow>
            <h2 id="services-title" className="type-h2 mt-5">
              Seven trades, one work list.
            </h2>
          </div>
          <p className="max-w-md text-[1.0625rem] lg:col-span-5">
            Most refits touch more than one trade. Our specialists all work in the yard, so the
            engine, the paint and the rig can be scheduled around each other instead of waiting
            on outside contractors.
          </p>
        </div>

        <div className="mt-14 lg:mt-20">
          <ServiceIndex
            services={services.map((s) => ({
              slug: s.slug,
              index: s.index,
              name: s.name,
              summary: s.summary,
              image: s.image,
              items: s.items.map((i) => i.name),
            }))}
          />
        </div>

        <div className="mt-14 flex flex-col gap-3 sm:flex-row">
          <ButtonLink href="/services">Explore marine services</ButtonLink>
          <ButtonLink href="/rates" variant="secondary" arrow={false}>
            View yard rates
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}
