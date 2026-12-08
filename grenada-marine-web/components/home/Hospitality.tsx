import { Photo } from "@/components/media/Photo";
import { Eyebrow } from "@/components/ui/Button";
import { amenities, onSite } from "@/content/facilities";

export function Hospitality() {
  return (
    <section aria-labelledby="hospitality-title" className="section-y">
      <div className="container-page grid gap-12 lg:grid-cols-12 lg:gap-8">
        <div className="lg:col-span-5 lg:pr-6">
          <Eyebrow>Life in the yard</Eyebrow>
          <h2 id="hospitality-title" className="type-h2 mt-5">
            A boatyard with a beach.
          </h2>
          <div className="mt-8 space-y-5 text-[1.0625rem]">
            <p>
              Grenada Marine is one of the few boatyards with a calm, white-sand beach right in
              front of its restaurant. Once the day&apos;s work is done, Laura&apos;s is the place
              for a beer, a snack or a good meal.
            </p>
            <p>
              The yard is some distance from town, so we run transport to St. George&apos;s and
              the Grand Anse area for shopping, restaurants and bars.
            </p>
          </div>
        </div>

        <figure className="lg:col-span-7">
          <Photo
            image="catamaran"
            reveal
            sizes="(min-width: 1024px) 58vw, 100vw"
            className="aspect-[16/10]"
          />
          <figcaption className="mt-3 text-sm text-muted">
            Alongside at Grenada Marine, with the hills of St. David&apos;s behind.
          </figcaption>
        </figure>

        <div className="grid gap-10 border-t hairline pt-10 md:grid-cols-2 lg:col-span-12 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-7">
            <h3 className="type-eyebrow text-muted">On site</h3>
            <ul className="mt-6 grid gap-px bg-line sm:grid-cols-2">
              {onSite.map((place) => (
                <li key={place.name} className="bg-warm py-5 sm:pr-6 sm:[&:nth-child(even)]:pl-6">
                  <p className="type-eyebrow !text-[0.6875rem] text-brass-ink">{place.kind}</p>
                  <p className="mt-2 font-heading text-lg font-semibold text-navy">{place.name}</p>
                  <p className="mt-1 text-[0.9375rem] text-muted">{place.detail}</p>
                </li>
              ))}
            </ul>
          </div>
          <div className="lg:col-span-4 lg:col-start-9">
            <h3 className="type-eyebrow text-muted">Amenities</h3>
            <ul className="mt-6 divide-y divide-line border-y hairline">
              {amenities.map((a) => (
                <li key={a} className="py-3 text-[0.975rem]">
                  {a}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
