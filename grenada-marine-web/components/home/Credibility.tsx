import { Photo } from "@/components/media/Photo";
import { ButtonLink, Eyebrow } from "@/components/ui/Button";
import { founderQuote, milestones } from "@/content/company";
import { manufacturers } from "@/content/services";

export function Credibility() {
  return (
    <section aria-labelledby="story-title" className="section-y bg-sand">
      <div className="container-page">
        <div className="grid gap-12 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-4">
            <Eyebrow>Since 1998</Eyebrow>
            <h2 id="story-title" className="type-h2 mt-5">
              Started by a Grenadian who grew up sailing.
            </h2>
            <figure className="mt-10 max-w-[16rem]">
              <Photo image="jasonAndLaura" sizes="256px" className="aspect-[3/4]" />
              <figcaption className="mt-3 text-sm text-muted">
                Jason and Laura of Grenada Marine.
              </figcaption>
            </figure>
          </div>

          <div className="lg:col-span-7 lg:col-start-6">
            <blockquote className="reveal">
              <p className="type-statement text-navy">
                <span aria-hidden="true" className="text-brass">
                  &ldquo;
                </span>
                {founderQuote.text}&rdquo;
              </p>
              <footer className="mt-6 text-[0.9375rem]">
                <span className="font-heading font-semibold text-navy">{founderQuote.name}</span>
                <span className="text-muted">, {founderQuote.role}</span>
                <cite className="type-mono ml-2 text-xs not-italic text-muted">
                  — {founderQuote.source}
                </cite>
              </footer>
            </blockquote>

            <ol className="mt-14 grid gap-px border-y hairline bg-line sm:grid-cols-2">
              {milestones.map((m) => (
                <li key={m.year} className="bg-sand py-6 sm:pr-6 sm:[&:nth-child(even)]:pl-6">
                  <p className="type-mono text-sm text-brass-ink">{m.year}</p>
                  <p className="mt-2 font-heading text-lg font-semibold text-navy">{m.title}</p>
                  <p className="mt-1.5 text-[0.9375rem] text-graphite/80">{m.text}</p>
                </li>
              ))}
            </ol>

            <ButtonLink href="/about" variant="secondary" className="mt-10">
              Read the Grenada Marine story
            </ButtonLink>
          </div>
        </div>

        <div className="mt-20 border-t border-line-strong pt-8">
          <h3 className="type-eyebrow text-muted">Manufacturers we work with</h3>
          <ul className="mt-6 flex flex-wrap gap-x-8 gap-y-3 font-heading text-lg font-semibold tracking-tight text-navy/70 sm:text-xl">
            {manufacturers.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
