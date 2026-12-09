import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StatusBadge, Timeline } from "@/components/portal/agreements";
import { termsAndConditions as terms } from "@/content/agreements";
import { agreements, formatDay, getAgreement, needsAction, statusMeta } from "@/lib/sample-agreements";

type Props = { params: Promise<{ ref: string }> };

export const instant = false;

export function generateStaticParams() {
  return agreements.map((a) => ({ ref: a.ref }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { ref } = await params;
  return { title: getAgreement(ref)?.vessel.name ?? "Agreement" };
}

export default async function AgreementDetailPage({ params }: Props) {
  const { ref } = await params;
  const a = getAgreement(ref);
  if (!a) notFound();

  const next = statusMeta[a.status].next;
  const urgent = needsAction(a.status);
  const facts: [string, string][] = [
    ["Vessel", `${a.vessel.name} · ${a.vessel.description}`],
    ["Service", a.service],
    ["Dates", a.dates],
    ["Agreement", `${terms.title}, version ${terms.version}`],
    ...(a.signature ? ([["Signature", `${a.signature.method} · ${a.signature.evidence}`]] as [string, string][]) : []),
    ["Created", formatDay(a.events[0].at)],
  ];

  return (
    <div>
      <p className="text-sm">
        <Link href="/staff/_agreements" className="text-link">
          ← All agreements
        </Link>
      </p>

      <div className="mt-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div>
          <h1 className="type-h2">{a.vessel.name}</h1>
          <p className="mt-2 text-muted">
            {a.vessel.description} · {a.client.name}
            {a.client.onBehalfOf ? ` (for ${a.client.onBehalfOf})` : ""}
          </p>
          <p className="type-mono mt-1 text-xs text-muted">{a.ref} · prototype sample</p>
        </div>
        <StatusBadge status={a.status} />
      </div>

      {/* What to do */}
      <section
        aria-label="Next step"
        className={`mt-8 flex flex-col justify-between gap-4 border-l-4 bg-white p-6 sm:flex-row sm:items-center ${urgent ? "border-brass" : "border-teal"}`}
      >
        <div>
          <p className="type-eyebrow text-muted">{urgent ? "Needs your action" : "Next step"}</p>
          <p className="mt-1 font-heading text-xl text-navy">{next.title}</p>
          <p className="mt-1 max-w-xl text-[0.9375rem] text-muted">{next.body}</p>
        </div>
        <div className="flex flex-none flex-col items-start gap-1">
          <button type="button" disabled className="btn btn-primary">
            {next.action}
          </button>
          <span className="text-xs text-muted">Available once bookings are connected.</span>
        </div>
      </section>

      <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-12">
        {/* History */}
        <section aria-labelledby="history">
          <h2 id="history" className="type-h3">
            What happened
          </h2>
          <div className="mt-6 border hairline bg-white p-6 sm:p-8">
            <Timeline events={a.events} />
          </div>
        </section>

        <div className="space-y-10">
          <section aria-labelledby="details">
            <h2 id="details" className="type-h3">
              Booking details
            </h2>
            <dl className="mt-6 divide-y divide-line border hairline bg-white text-[0.9375rem]">
              {facts.map(([label, value]) => (
                <div key={label} className="px-5 py-3">
                  <dt className="type-eyebrow !text-[0.6875rem] text-muted">{label}</dt>
                  <dd className="mt-0.5">{value}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section aria-labelledby="contact">
            <h2 id="contact" className="type-h3">
              Contact
            </h2>
            <div className="mt-6 border hairline bg-white px-5 py-4 text-[0.9375rem]">
              <p className="font-heading font-semibold text-navy">{a.client.name}</p>
              {a.client.onBehalfOf && <p className="text-sm text-muted">Acting for {a.client.onBehalfOf}</p>}
              <p className="mt-2">
                <a href={`mailto:${a.client.email}`} className="text-link">
                  {a.client.email}
                </a>
              </p>
              <p className="text-muted">{a.client.phone}</p>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
