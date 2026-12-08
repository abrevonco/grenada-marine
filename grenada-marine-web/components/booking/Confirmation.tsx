"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { termsAndConditions as terms } from "@/content/agreements";
import { rateCalc } from "@/content/rates";
import { site } from "@/content/site";
import { type BookingDraft, type BookingResult, isHaul } from "@/lib/booking";
import { Summary } from "./Summary";

type Done = Exclude<BookingResult, { status: "invalid" }>;

const fmt = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { dateStyle: "long", timeStyle: "long" });

export function Confirmation({
  result,
  draft,
  signatureImage,
  onStartOver,
}: {
  result: Done;
  draft: BookingDraft;
  signatureImage: string | null;
  onStartOver: () => void;
}) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => headingRef.current?.focus(), []);

  const sent = result.status === "delivered";
  const multi = draft.vessel.hullType === "Catamaran" || draft.vessel.hullType === "Trimaran";
  const deposit = multi ? rateCalc.deposit.multi : rateCalc.deposit.mono;

  const emailBody = encodeURIComponent(
    `Booking reference ${result.reference}\n\nPlease find my booking summary attached (saved as PDF from the website).`,
  );

  return (
    <div className="grid gap-12">
      <header className="grid gap-4">
        <p className={`type-eyebrow ${sent ? "text-teal-ink" : "text-brass-ink"}`}>
          {sent ? "Booking received" : "Booking not sent"}
        </p>
        <h2 ref={headingRef} tabIndex={-1} className="type-h2 outline-none">
          {sent
            ? `Thank you, ${draft.customer.firstName}. Your booking is with the yard office.`
            : "Your booking is complete, but it hasn't reached us yet."}
        </h2>
        <p className="type-mono text-lg text-navy">Reference {result.reference}</p>
      </header>

      {!sent && (
        <div role="alert" className="border-l-2 border-brass bg-white p-6">
          <p className="font-heading font-semibold text-navy">
            {result.status === "not-configured"
              ? "Online bookings aren't connected to the yard office yet, so nothing has been sent."
              : "Something went wrong sending your booking."}
          </p>
          <p className="mt-2">
            Save this page as a PDF using the button below, then email it to{" "}
            <a
              className="text-link break-all"
              href={`mailto:${site.contact.customerService}?subject=${encodeURIComponent(`Booking ${result.reference}`)}&body=${emailBody}`}
            >
              {site.contact.customerService}
            </a>{" "}
            or call {site.contact.phone}.
          </p>
        </div>
      )}

      <div className="no-print flex flex-col gap-3 sm:flex-row">
        <button type="button" className="btn btn-primary" onClick={() => window.print()}>
          Print or save as PDF
        </button>
        <button type="button" className="btn btn-secondary" onClick={onStartOver}>
          Start another booking
        </button>
      </div>

      {sent && (
        <section aria-labelledby="next-title" className="grid gap-4">
          <h3 id="next-title" className="type-eyebrow text-muted">What happens next</h3>
          <ol className="grid gap-px bg-line">
            {[
              "The yard office checks your booking against the schedule and confirms your dates by email.",
              isHaul(draft.service)
                ? `We'll ask you to pay the non-refundable haul reservation deposit (US$${deposit}) and leave a valid credit card on file.`
                : "We'll confirm availability and any charges.",
              "Bring the documents on the Plan Your Visit checklist when you arrive.",
            ].map((t, i) => (
              <li key={t} className="grid grid-cols-[2.5rem_1fr] bg-warm py-4">
                <span className="type-mono text-sm text-brass-ink">0{i + 1}</span>
                <span>{t}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section aria-labelledby="copy-title" className="border hairline bg-white p-6 sm:p-10">
        <div className="mb-8 flex flex-wrap items-baseline justify-between gap-2">
          <h3 id="copy-title" className="font-heading text-xl font-semibold text-navy">
            Booking summary
          </h3>
          <p className="type-mono text-xs text-muted">Received {fmt(result.receivedAt)}</p>
        </div>
        <Summary draft={draft} />

        {result.evidence && (
          <div className="mt-12 break-inside-avoid border-t border-line-strong pt-8">
            <h3 className="type-eyebrow text-navy">Agreement — signing record</h3>
            <div className="mt-6 grid gap-8 md:grid-cols-[1fr_16rem]">
              <dl className="grid gap-2 text-[0.9375rem]">
                {(
                  [
                    ["Document", `${terms.title}, version ${result.evidence.agreementVersion}`],
                    ["Signed by", result.evidence.signerName],
                    ["Email", result.evidence.signerEmail],
                    ["Method", result.evidence.method === "drawn" ? "Drawn signature" : "Typed signature"],
                    ["Recorded at", fmt(result.evidence.serverReceivedAt)],
                    ["Signer's time zone", result.evidence.timezone],
                    ["IP address", result.evidence.ipAddress ?? "Not available"],
                  ] as const
                ).map(([k, v]) => (
                  <div key={k} className="grid gap-1 sm:grid-cols-[10rem_1fr]">
                    <dt className="text-muted">{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
                <div className="grid gap-1 sm:grid-cols-[10rem_1fr]">
                  <dt className="text-muted">Document SHA-256</dt>
                  <dd className="type-mono break-all text-xs">
                    {result.evidence.documentHash}
                    {!result.evidence.hashMatchesClient && (
                      <span className="block text-[#a32d1f]">Did not match the copy in your browser — the office will re-send the agreement.</span>
                    )}
                  </dd>
                </div>
              </dl>
              <div>
                {result.evidence.method === "drawn" && signatureImage ? (
                  // eslint-disable-next-line @next/next/no-img-element -- in-memory data URL
                  <img src={signatureImage} alt={`Signature of ${result.evidence.signerName}`} className="w-full border-b border-navy" />
                ) : (
                  <p className="border-b border-navy pb-2 font-heading text-2xl italic text-navy">
                    {result.evidence.signerName}
                  </p>
                )}
                <p className="mt-2 text-xs text-muted">Signature</p>
              </div>
            </div>
            <p className="mt-8 text-xs text-muted">
              This record shows what you agreed to and when. It is not an independently
              certified e-signature; Grenada Marine will countersign and confirm your booking.
            </p>
          </div>
        )}
      </section>

      <p className="no-print text-sm text-muted">
        Questions? See <Link href="/plan-your-visit" className="text-link">Plan Your Visit</Link> or call{" "}
        <a href={site.contact.phoneHref} className="text-link">{site.contact.phone}</a>.
      </p>
    </div>
  );
}
