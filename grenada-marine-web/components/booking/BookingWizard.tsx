"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { submitBooking } from "@/app/actions/booking";
import { Arrow } from "@/components/ui/Button";
import { canonicalAgreementText, termsAndConditions as terms } from "@/content/agreements";
import {
  type BookingDraft,
  type BookingResult,
  type Errors,
  type ServiceType,
  type StepId,
  advisories as getAdvisories,
  emptyDraft,
  needsAgreement,
  serviceOptions,
  stepLabels,
  stepsFor,
  validateStep,
} from "@/lib/booking";
import { Confirmation } from "./Confirmation";
import { type SignatureState, SignStep } from "./SignStep";
import { CustomerStep, DatesStep, ExtrasStep, ServiceStep, type StepProps, VesselStep } from "./steps";
import { Summary } from "./Summary";

const STORAGE_KEY = "gm-booking-draft-v1";

const emptySignature: SignatureState = {
  signerName: "",
  method: "drawn",
  image: null,
  consents: { readTerms: false, accurate: false, electronic: false },
};

/** Which step owns an error key, so server errors can send the user back. */
function stepForError(key: string): StepId {
  if (key.startsWith("vessel.") || key.startsWith("engine.")) return "vessel";
  if (key.startsWith("customer.")) return "customer";
  if (key.startsWith("dates.")) return "dates";
  if (key.startsWith("extras.")) return "extras";
  if (key === "signature" || key === "consents" || key === "signerName") return "sign";
  return "service";
}

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

function isServiceType(v: string | null): v is ServiceType {
  return serviceOptions.some((o) => o.value === v);
}

export function BookingWizard({ deliveryEnabled }: { deliveryEnabled: boolean }) {
  const params = useSearchParams();
  const [draft, setDraft] = useState<BookingDraft>(emptyDraft);
  const [step, setStep] = useState<StepId>("service");
  const [errors, setErrors] = useState<Errors>({});
  const [signature, setSignature] = useState<SignatureState>(emptySignature);
  const [result, setResult] = useState<Exclude<BookingResult, { status: "invalid" }> | null>(null);
  const [restored, setRestored] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [pending, startTransition] = useTransition();
  const topRef = useRef<HTMLDivElement>(null);

  // Restore a saved draft, or pre-select the service from ?service=.
  useEffect(() => {
    let saved: BookingDraft | null = null;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) saved = { ...emptyDraft, ...(JSON.parse(raw) as BookingDraft) };
    } catch {
      saved = null;
    }
    const requested = params.get("service");
    // Browser storage is only readable after hydration, so this runs once here.
    /* eslint-disable react-hooks/set-state-in-effect */
    if (saved && saved.service) {
      setDraft(saved);
      setRestored(true);
    } else if (isServiceType(requested)) {
      setDraft((d) => ({ ...d, service: requested }));
    }
    setHydrated(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [params]);

  // Persist the draft (never the signature) as the user goes.
  useEffect(() => {
    if (!hydrated || result) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
    } catch {
      /* storage unavailable — the form still works */
    }
  }, [draft, hydrated, result]);

  const steps = stepsFor(draft.service);
  const index = Math.max(steps.indexOf(step), 0);
  const isLast = index === steps.length - 1;

  const focusStep = useCallback(() => {
    requestAnimationFrame(() => {
      topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      document.querySelector<HTMLElement>("[data-step-heading]")?.focus({ preventScroll: true });
    });
  }, []);

  // Focus the first invalid control; for radio/checkbox groups, its first option.
  const focusFirstError = () =>
    requestAnimationFrame(() => {
      const el = document.querySelector<HTMLElement>("[aria-invalid='true']");
      const target = el?.tagName === "FIELDSET" ? el.querySelector<HTMLElement>("input") : el;
      target?.focus();
    });

  const goTo = (target: StepId) => {
    setErrors({});
    setStep(target);
    focusStep();
  };

  const set: StepProps["set"] = (p) => setDraft((d) => ({ ...d, ...p }));
  const patch: StepProps["patch"] = (section, values) =>
    setDraft((d) => ({ ...d, [section]: { ...d[section], ...values } }));

  const submit = () => {
    startTransition(async () => {
      let sig = null;
      if (needsAgreement(draft.service)) {
        sig = {
          agreementId: terms.id,
          agreementVersion: terms.version,
          clientDocumentHash: await sha256Hex(canonicalAgreementText(terms)),
          signerName: signature.signerName,
          method: signature.method,
          signatureImage: signature.method === "drawn" ? (signature.image ?? undefined) : undefined,
          consents: signature.consents,
          clientSignedAt: new Date().toISOString(),
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        };
      }
      try {
        const res = await submitBooking(draft, sig);
        if (res.status === "invalid") {
          setErrors(res.errors);
          const first = Object.keys(res.errors)[0];
          const target = first ? stepForError(first) : step;
          if (target !== step) setStep(target);
          focusFirstError();
          return;
        }
        setResult(res);
        try {
          window.localStorage.removeItem(STORAGE_KEY);
        } catch {
          /* ignore */
        }
        focusStep();
      } catch {
        setErrors({ submit: "We couldn't reach the server. Check your connection and try again." });
      }
    });
  };

  const next = () => {
    if (step === "sign") {
      const e: Errors = {};
      const c = signature.consents;
      if (!c.readTerms || !c.accurate || !c.electronic) e.consents = "Please tick all three confirmations.";
      if (signature.signerName.trim().length < 3) e.signerName = "Type your full name.";
      if (signature.method === "drawn" && !signature.image) e.signature = "Please sign in the box.";
      setErrors(e);
      if (Object.keys(e).length) return focusFirstError();
      return submit();
    }
    if (step === "review") {
      if (isLast) return submit();
      if (!signature.signerName) {
        setSignature((s) => ({
          ...s,
          signerName: `${draft.customer.firstName} ${draft.customer.lastName}`.trim(),
        }));
      }
      return goTo("sign");
    }
    const e = validateStep(step, draft);
    setErrors(e);
    if (Object.keys(e).length) return focusFirstError();
    goTo(steps[index + 1]);
  };

  const startOver = () => {
    setDraft(emptyDraft);
    setSignature(emptySignature);
    setResult(null);
    setRestored(false);
    setStep("service");
    focusStep();
  };

  const stepProps: StepProps = {
    draft,
    errors,
    advisories: getAdvisories(step, draft),
    set,
    patch,
  };

  return (
    <div ref={topRef} className="scroll-mt-28">
      {!deliveryEnabled && (
        <div className="no-print mb-10 border border-brass/60 bg-[#fbf4e6] px-5 py-4 text-[0.9375rem]">
          <p>
            <strong className="font-heading text-navy">Preview mode.</strong> Online bookings
            aren&apos;t connected to the yard office yet. You can complete every step, but
            nothing will be sent — you&apos;ll be able to save your booking as a PDF to email
            to us.
          </p>
        </div>
      )}

      {result ? (
        <Confirmation result={result} draft={draft} signatureImage={signature.image} onStartOver={startOver} />
      ) : (
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-8">
          {/* Progress */}
          <nav aria-label="Booking steps" className="no-print lg:col-span-3">
            <div className="lg:hidden">
              <p className="type-eyebrow text-muted">
                Step {index + 1} of {steps.length} · {stepLabels[step]}
              </p>
              <div className="mt-3 h-1 bg-line" aria-hidden="true">
                <div className="h-full bg-teal transition-[width] duration-500" style={{ width: `${((index + 1) / steps.length) * 100}%` }} />
              </div>
            </div>
            <ol className="hidden lg:sticky lg:top-[calc(var(--header-height)+2rem)] lg:block">
              {steps.map((s, i) => {
                const done = i < index;
                const current = i === index;
                return (
                  <li key={s}>
                    <button
                      type="button"
                      disabled={!done}
                      onClick={() => goTo(s)}
                      aria-current={current ? "step" : undefined}
                      className={`flex w-full items-center gap-4 border-l-2 py-3 pl-5 text-left font-heading text-[0.9375rem] transition-colors ${
                        current
                          ? "border-teal font-semibold text-navy"
                          : done
                            ? "border-navy/30 text-navy hover:border-navy"
                            : "border-line text-muted"
                      }`}
                    >
                      <span className="type-mono text-xs">{done ? "✓" : String(i + 1).padStart(2, "0")}</span>
                      {stepLabels[s]}
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>

          <div className="min-w-0 lg:col-span-8 lg:col-start-5">
            {restored && step === "service" && (
              <div className="mb-8 flex flex-col gap-3 border-l-2 border-teal bg-white px-5 py-4 text-[0.9375rem] sm:flex-row sm:items-center sm:justify-between">
                <p>We&apos;ve restored the booking you started on this device.</p>
                <button type="button" onClick={startOver} className="text-link self-start text-sm sm:self-auto">
                  Start again
                </button>
              </div>
            )}

            <form
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                next();
              }}
            >
              {step === "service" && <ServiceStep {...stepProps} />}
              {step === "vessel" && <VesselStep {...stepProps} />}
              {step === "customer" && <CustomerStep {...stepProps} />}
              {step === "dates" && <DatesStep {...stepProps} />}
              {step === "extras" && <ExtrasStep {...stepProps} />}
              {step === "review" && (
                <>
                  <div className="mb-10">
                    <h2 className="type-h2 outline-none" tabIndex={-1} data-step-heading>
                      Check your booking.
                    </h2>
                    <p className="mt-3 max-w-xl text-[1.0625rem] text-muted">
                      {needsAgreement(draft.service)
                        ? "Make any changes now. Next, you'll review and sign the yard agreement."
                        : "Make any changes, then send your request. No agreement is needed for an estimate."}
                    </p>
                  </div>
                  <Summary draft={draft} onEdit={goTo} />
                </>
              )}
              {step === "sign" && (
                <SignStep
                  value={signature}
                  onChange={setSignature}
                  errors={errors}
                  actingFor={draft.customer.role !== "owner" ? draft.customer.ownerName : undefined}
                />
              )}

              {errors.submit && (
                <p role="alert" className="field-error mt-8">
                  {errors.submit}
                </p>
              )}

              <div className="sticky bottom-0 z-10 -mx-gutter mt-12 flex items-center justify-between gap-4 border-t hairline bg-warm/95 px-gutter py-4 backdrop-blur-sm lg:static lg:mx-0 lg:bg-transparent lg:px-0 lg:py-8 lg:backdrop-blur-none">
                {index > 0 ? (
                  <button type="button" className="btn btn-secondary" onClick={() => goTo(steps[index - 1])}>
                    Back
                  </button>
                ) : (
                  <span />
                )}
                <button type="submit" className="btn btn-primary" disabled={pending}>
                  <span>
                    {pending
                      ? "Sending…"
                      : step === "sign"
                        ? "Sign and send booking"
                        : step === "review" && isLast
                          ? "Send estimate request"
                          : step === "review"
                            ? "Continue to agreement"
                            : "Continue"}
                  </span>
                  {!pending && <Arrow />}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
