import type { Agreement } from "@/content/agreements";

/** Renders an agreement as readable, semantic HTML. */
export function AgreementDocument({
  agreement,
  headingLevel = 2,
}: {
  agreement: Agreement;
  headingLevel?: 2 | 3;
}) {
  const H = headingLevel === 2 ? "h2" : "h3";
  // Continuous clause numbering across sections.
  const offsets = agreement.sections.map((_, i) =>
    agreement.sections.slice(0, i).reduce((n, sec) => n + sec.clauses.length, 0),
  );
  return (
    <div className="text-[1rem] leading-[1.7]">
      {agreement.preamble.map((p) => (
        <p key={p.slice(0, 32)} className="mb-4">
          {p}
        </p>
      ))}
      {agreement.sections.map((section, si) => (
        <section key={section.heading} className="mt-10">
          <H className="type-eyebrow border-b hairline pb-2 !text-[0.75rem] text-navy">
            {section.heading}
          </H>
          <ol className="mt-4 space-y-3">
            {section.clauses.map((c, ci) => (
              <li key={c.slice(0, 40)} className="grid grid-cols-[2.25rem_1fr] gap-2">
                <span className="type-mono pt-0.5 text-xs text-muted">{offsets[si] + ci + 1}.</span>
                <span>{c}</span>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}
