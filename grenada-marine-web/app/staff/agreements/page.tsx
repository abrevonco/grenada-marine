import type { Metadata } from "next";
import Link from "next/link";
import { termsAndConditions as terms } from "@/content/agreements";

/*
 * PROTOTYPE — interface design for the staff document tracker.
 * There is no authentication or datastore in this repository, so this page
 * renders clearly-labelled sample records only. It must sit behind staff
 * authentication and read from the bookings store before going live; see
 * docs/BOOKING_AND_SIGNING.md.
 */

export const metadata: Metadata = {
  title: "Agreements — staff prototype",
  robots: { index: false, follow: false },
};

type Status = "awaiting-signature" | "signed" | "countersigned" | "filed" | "expired";

const statusStyle: Record<Status, { label: string; className: string }> = {
  "awaiting-signature": { label: "Awaiting signature", className: "bg-[#fbf4e6] text-brass-ink" },
  signed: { label: "Signed by client", className: "bg-mist text-teal-ink" },
  countersigned: { label: "Countersigned", className: "bg-navy text-white" },
  filed: { label: "Filed", className: "bg-sand text-graphite" },
  expired: { label: "Link expired", className: "bg-white text-muted border border-line-strong" },
};

const sample: {
  ref: string;
  vessel: string;
  client: string;
  service: string;
  status: Status;
  updated: string;
  events: string[];
}[] = [
  {
    ref: "GM-SAMPLE-0001",
    vessel: "Sample Vessel A · 42 ft monohull",
    client: "Sample Client A",
    service: "Haul-out & storage",
    status: "signed",
    updated: "Sample timestamp",
    events: ["Booking submitted", "Agreement viewed", "Signed (drawn) — hash verified", "Confirmation email queued"],
  },
  {
    ref: "GM-SAMPLE-0002",
    vessel: "Sample Vessel B · 46 ft catamaran",
    client: "Sample Agent B (for Sample Owner)",
    service: "Haul-out for work",
    status: "countersigned",
    updated: "Sample timestamp",
    events: ["Booking submitted", "Signed (typed)", "Countersigned by yard office", "PDF sent to client"],
  },
  {
    ref: "GM-SAMPLE-0003",
    vessel: "Sample Vessel C · 38 ft monohull",
    client: "Sample Client C",
    service: "Dockage",
    status: "awaiting-signature",
    updated: "Sample timestamp",
    events: ["Booking created by office", "Signing link sent"],
  },
];

export default function StaffAgreementsPage() {
  return (
    <div className="container-page py-12 lg:py-16">
      <div role="note" className="mb-10 border border-brass/60 bg-[#fbf4e6] px-5 py-4 text-[0.9375rem]">
        <strong className="font-heading text-navy">Interface prototype — sample data only.</strong>{" "}
        This screen shows how the yard office would track agreements once bookings are stored in
        a database behind staff sign-in. No real customer data is shown or stored here.
      </div>

      <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
        <div>
          <p className="type-eyebrow text-teal-ink">Yard office</p>
          <h1 className="type-h2 mt-3">Agreements</h1>
          <p className="type-mono mt-2 text-xs text-muted">
            Current document: {terms.title} v{terms.version}
          </p>
        </div>
        <ul className="flex flex-wrap gap-2 text-sm" aria-label="Status key">
          {(Object.keys(statusStyle) as Status[]).map((s) => (
            <li key={s} className={`px-2.5 py-1 font-heading font-semibold ${statusStyle[s].className}`}>
              {statusStyle[s].label}
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-10 overflow-x-auto border hairline bg-white">
        <table className="w-full min-w-[56rem] text-left text-[0.9375rem]">
          <thead className="border-b border-line-strong bg-warm">
            <tr>
              {["Reference", "Vessel", "Client", "Service", "Status", "Updated", "Audit trail"].map((h) => (
                <th key={h} scope="col" className="type-eyebrow px-4 py-3 !text-[0.6875rem] text-muted">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {sample.map((r) => (
              <tr key={r.ref} className="align-top">
                <td className="type-mono px-4 py-4 text-xs text-navy">{r.ref}</td>
                <td className="px-4 py-4">{r.vessel}</td>
                <td className="px-4 py-4">{r.client}</td>
                <td className="px-4 py-4">{r.service}</td>
                <td className="px-4 py-4">
                  <span className={`inline-block px-2.5 py-1 text-xs font-semibold ${statusStyle[r.status].className}`}>
                    {statusStyle[r.status].label}
                  </span>
                </td>
                <td className="px-4 py-4 text-muted">{r.updated}</td>
                <td className="px-4 py-4">
                  <details>
                    <summary className="text-link cursor-pointer text-sm">{r.events.length} events</summary>
                    <ol className="mt-2 space-y-1 text-sm text-muted">
                      {r.events.map((e) => (
                        <li key={e}>— {e}</li>
                      ))}
                    </ol>
                  </details>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="mt-8 text-sm text-muted">
        Planned actions per record: view signed PDF, countersign, resend signing link, download
        evidence, mark as filed. See the integration notes in the repository.{" "}
        <Link href="/" className="text-link">
          Back to the website
        </Link>
      </p>
    </div>
  );
}
