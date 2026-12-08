import { Photo } from "@/components/media/Photo";
import { Eyebrow } from "@/components/ui/Button";

export function Introduction() {
  return (
    <section aria-labelledby="intro-title" className="pt-section">
      <div className="container-page grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-3">
          <Eyebrow>The yard</Eyebrow>
          <h2 id="intro-title" className="sr-only">
            About the Grenada Marine boatyard
          </h2>
        </div>
        <div className="lg:col-span-9 xl:col-span-8">
          <p className="type-statement reveal text-navy">
            Grenada Marine is a working boatyard on ten acres of beachfront at St. David&apos;s
            Harbour, a sheltered bay on the island&apos;s south-east coast.{" "}
            <span className="text-muted">
              Owners leave their boats with us for the hurricane season, bring them in for a
              bottom job or a topside respray, or trust us with a complete refit.
            </span>
          </p>
          <div className="mt-10 grid gap-6 text-[1.0625rem] sm:grid-cols-2 lg:mt-14 lg:max-w-3xl">
            <p>
              We are a family-owned business of around 80 people, and many of them have been
              here since the start. The yard crew is all Grenadian, and takes pride in the care
              it takes to move a boat safely and store her properly ashore.
            </p>
            <p>
              Mechanics, electricians, painters, riggers, glass, metal and wood specialists all
              work on site — so the work on your boat is planned as one project, from haul-out
              through to launch.
            </p>
          </div>
        </div>
      </div>

      <figure className="mt-16 lg:mt-24">
        <Photo
          image="yardAerial"
          reveal
          sizes="100vw"
          className="aspect-[4/3] w-full sm:aspect-[16/9] lg:aspect-[21/9]"
        />
        <figcaption className="container-page mt-4 flex flex-col gap-1 text-sm text-muted sm:flex-row sm:justify-between">
          <span>
            St. David&apos;s Harbour from the air: storage ashore runs up the valley from the beach
            and docks.
          </span>
          <span className="type-mono text-xs tracking-wider">12°01′N · 61°40′W</span>
        </figcaption>
      </figure>
    </section>
  );
}
