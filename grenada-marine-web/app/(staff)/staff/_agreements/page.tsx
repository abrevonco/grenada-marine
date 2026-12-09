import type { Metadata } from "next";
import Link from "next/link";
import { StatusBadge } from "@/components/portal/agreements";
import { agreements, formatDay, lastEvent, needsAction } from "@/lib/sample-agreements";

export const metadata: Metadata = {
  title: "Agreements",
};

/** Signed-in pages render on the client after the session check, so there is nothing to prerender. */
export const instant = false;

export default function StaffAgreementsPage() {
  const waiting = agreements.filter((a) => a.status === "awaiting-signature").length;
  const toCountersign = agreements.filter((a) => a.status === "signed").length;
  const attention = agreements.filter((a) => needsAction(a.status)).length;
  const sorted = [...agreements].sort((a, b) => lastEvent(b).at.localeCompare(lastEvent(a).at));

  return (
    <div>
      <div role="note" className="mb-8 border-l-4 border-brass bg-[#fbf4e6] px-5 py-3 text-sm text-graphite">
        <strong className="font-heading text-navy">Prototype — sample data only.</strong> No real customer data is shown or stored here.
      </div>

      <h1 className="type-h2">Agreements</h1>
      <p className="mt-2 max-w-2xl text-[0.9375rem] text-muted">
        Every booking agreement, from signing link to filed copy. Open one to see what happened and what to do next.
      </p>

      <dl className="mt-8 grid gap-4 sm:grid-cols-3">
        {[
          { label: "Need your action", value: attention, note: "Countersign or resend", alert: attention > 0 },
          { label: "Waiting on the client", value: waiting, note: "Signing link sent" },
          { label: "Ready to countersign", value: toCountersign, note: "Client has signed" },
        ].map((s) => (
          <div key={s.label} className={`border bg-white p-5 ${s.alert ? "border-brass" : "hairline"}`}>
            <dt className="type-eyebrow text-muted">{s.label}</dt>
            <dd className={`mt-2 font-heading text-4xl tabular ${s.alert ? "text-brass-ink" : "text-navy"}`}>{s.value}</dd>
            <p className="mt-1 text-sm text-muted">{s.note}</p>
          </div>
        ))}
      </dl>

      <div className="mt-10 overflow-x-auto border hairline bg-white">
        <table className="w-full min-w-[44rem] text-left text-[0.9375rem]">
          <thead className="border-b border-line-strong bg-warm">
            <tr>
              {["Vessel & client", "Service", "Status", "Last activity"].map((h) => (
                <th key={h} scope="col" className="type-eyebrow px-5 py-3 !text-[0.6875rem] text-muted">
                  {h}
                </th>
              ))}
              <th scope="col" className="w-10 px-3 py-3">
                <span className="sr-only">Open</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {sorted.map((a) => {
              const last = lastEvent(a);
              return (
                <tr key={a.ref} className="group relative transition-colors hover:bg-[#e9ecef]">
                  <td className="px-5 py-4">
                    <Link
                      href={`/staff/_agreements/${a.ref}`}
                      className="font-heading font-semibold text-navy before:absolute before:inset-0 before:content-[''] focus-visible:outline-offset-[-2px]"
                    >
                      {a.vessel.name}
                    </Link>
                    <span className="text-muted"> · {a.vessel.description}</span>
                    <p className="mt-0.5 text-sm text-muted">
                      {a.client.name}
                      {a.client.onBehalfOf ? ` (for ${a.client.onBehalfOf})` : ""} · <span className="type-mono text-xs">{a.ref}</span>
                    </p>
                  </td>
                  <td className="px-5 py-4">
                    <p>{a.service}</p>
                    <p className="text-sm text-muted">{a.dates}</p>
                  </td>
                  <td className="px-5 py-4">
                    <StatusBadge status={a.status} />
                  </td>
                  <td className="px-5 py-4 text-sm">
                    <p>{last.title}</p>
                    <p className="text-muted">{formatDay(last.at)}</p>
                  </td>
                  <td className="px-3 py-4 text-muted transition-colors group-hover:text-navy" aria-hidden="true">
                    →
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
