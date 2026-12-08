"use client";

import { useRef, useState } from "react";
import { AgreementDocument } from "@/components/agreements/AgreementDocument";
import { reservationDeclaration, termsAndConditions as terms } from "@/content/agreements";
import type { Errors } from "@/lib/booking";
import { StepHeading } from "./fields";
import { SignaturePad } from "./SignaturePad";

export type SignatureState = {
  signerName: string;
  method: "drawn" | "typed";
  image: string | null;
  consents: { readTerms: boolean; accurate: boolean; electronic: boolean };
};

export function SignStep({
  value,
  onChange,
  errors,
  actingFor,
}: {
  value: SignatureState;
  onChange: (next: SignatureState) => void;
  errors: Errors;
  /** Owner's name when the signer is a captain or agent. */
  actingFor?: string;
}) {
  const [readToEnd, setReadToEnd] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const onScroll = () => {
    const el = scrollRef.current;
    if (el && el.scrollTop + el.clientHeight >= el.scrollHeight - 24) setReadToEnd(true);
  };

  const set = (patch: Partial<SignatureState>) => onChange({ ...value, ...patch });
  const setConsent = (k: keyof SignatureState["consents"], v: boolean) =>
    onChange({ ...value, consents: { ...value.consents, [k]: v } });
  const onImage = (image: string | null) => onChange({ ...value, image });

  return (
    <>
      <StepHeading
        title="Review and sign the yard agreement."
        lede="Every boat in the yard needs a signed copy of our Terms and Conditions. Please read them before you sign."
      />

      <div className="grid gap-10">
        <section aria-labelledby="agreement-title">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line-strong pb-3">
            <h3 id="agreement-title" className="font-heading text-lg font-semibold text-navy">
              Grenada Marine — {terms.title}
            </h3>
            <p className="type-mono text-xs text-muted">
              Version {terms.version} · {terms.effective}
            </p>
          </div>
          <div
            ref={scrollRef}
            onScroll={onScroll}
            tabIndex={0}
            role="region"
            aria-label="Agreement text"
            className="max-h-[55vh] overflow-y-auto border-x border-b border-line bg-white px-5 py-6 sm:px-8"
          >
            <AgreementDocument agreement={terms} headingLevel={3} />
          </div>
          <p className="type-mono mt-2 text-xs text-muted" aria-live="polite">
            {readToEnd ? "✓ You've reached the end of the agreement." : "Scroll to read the full agreement."}{" "}
            <a href="/terms" target="_blank" className="text-link">
              Open in a new tab
            </a>
          </p>
        </section>

        <fieldset className="grid gap-3">
          <legend className="field-label">Please confirm</legend>
          {(
            [
              ["readTerms", `I have read and agree to the Grenada Marine ${terms.title} (version ${terms.version}).`],
              ["accurate", reservationDeclaration],
              [
                "electronic",
                "I agree to sign electronically, and that my typed name and signature below are intended to have the same effect as a handwritten signature.",
              ],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="choice">
              <input
                type="checkbox"
                checked={value.consents[key]}
                onChange={(e) => setConsent(key, e.target.checked)}
                aria-invalid={errors.consents && !value.consents[key] ? true : undefined}
              />
              <span className="text-[0.975rem] text-graphite">{label}</span>
            </label>
          ))}
          {errors.consents && <p className="field-error">{errors.consents}</p>}
        </fieldset>

        <div className="grid gap-6 border-t hairline pt-8">
          <div className="max-w-md">
            <label htmlFor="bk-signerName" className="field-label">
              Full name of signer
            </label>
            <input
              id="bk-signerName"
              value={value.signerName}
              onChange={(e) => set({ signerName: e.target.value })}
              autoComplete="name"
              className="field-input"
              aria-invalid={errors.signerName ? true : undefined}
              aria-describedby={errors.signerName ? "bk-signerName-error" : actingFor ? "bk-signerName-hint" : undefined}
            />
            {actingFor && (
              <p id="bk-signerName-hint" className="field-hint">
                Signing as authorised agent for {actingFor}.
              </p>
            )}
            {errors.signerName && (
              <p id="bk-signerName-error" className="field-error">
                {errors.signerName}
              </p>
            )}
          </div>

          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <p id="sig-label" className="field-label !mb-0">
                Signature
              </p>
              <div role="radiogroup" aria-label="Signature method" className="flex gap-1 text-sm">
                {(
                  [
                    ["drawn", "Draw"],
                    ["typed", "Type instead"],
                  ] as const
                ).map(([m, label]) => (
                  <button
                    key={m}
                    type="button"
                    role="radio"
                    aria-checked={value.method === m}
                    onClick={() => set({ method: m, image: null })}
                    className={`min-h-10 px-3 font-heading font-semibold ${
                      value.method === m ? "bg-navy text-white" : "text-navy hover:bg-navy/5"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-3">
              {value.method === "drawn" ? (
                <SignaturePad onChange={onImage} labelledBy="sig-label" />
              ) : (
                <div className="flex h-44 items-center border border-line-strong bg-white px-8 sm:h-52">
                  <p className="font-heading text-3xl italic text-navy" aria-live="polite">
                    {value.signerName || <span className="text-base not-italic text-muted">Your typed name will appear here</span>}
                  </p>
                </div>
              )}
            </div>
            {errors.signature && <p className="field-error">{errors.signature}</p>}
          </div>
        </div>

        <aside className="border-l-2 border-teal bg-white p-5 text-[0.9375rem]">
          <h3 className="font-heading font-semibold text-navy">What we record when you sign</h3>
          <p className="mt-2 text-muted">
            Your name and email, your signature, the agreement version and a SHA-256 fingerprint
            of its exact text, the time of signing, your IP address and browser. The yard office
            reviews every booking and confirms it with you by email.
          </p>
        </aside>
      </div>
    </>
  );
}
