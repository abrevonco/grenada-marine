"use client";

import { useActionState, useEffect, useId, useRef } from "react";
import { submitEnquiry } from "@/app/actions/enquiry";
import { Arrow } from "@/components/ui/Button";
import { site } from "@/content/site";
import { type EnquiryState, type EnquiryTopic, enquiryTopics } from "@/lib/enquiry";

type Props = {
  defaultTopic?: EnquiryTopic;
  /** Pre-filled vessel reference, e.g. from a boats-for-sale listing. */
  vessel?: string;
  submitLabel?: string;
  messagePlaceholder?: string;
};

function mailtoFrom(values: Record<string, string>): string {
  const subject = `Website enquiry — ${values.topic || "General"}`;
  const body = [
    values.message,
    "",
    `Name: ${values.name}`,
    values.phone && `Phone: ${values.phone}`,
    values.vessel && `Vessel: ${values.vessel}`,
  ]
    .filter(Boolean)
    .join("\n");
  return `mailto:${site.contact.customerService}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function EnquiryForm({
  defaultTopic = "General question",
  vessel,
  submitLabel = "Send enquiry",
  messagePlaceholder = "Boat name, make and length, and what you'd like us to do — dates help too.",
}: Props) {
  const [state, action, pending] = useActionState<EnquiryState, FormData>(submitEnquiry, {
    status: "idle",
  });
  const id = useId();
  const statusRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const values = "values" in state ? state.values : {};
  const errors = state.status === "invalid" ? state.errors : {};

  useEffect(() => {
    if (state.status === "invalid") {
      formRef.current?.querySelector<HTMLElement>("[aria-invalid='true']")?.focus();
    } else if (state.status !== "idle") {
      statusRef.current?.focus();
    }
  }, [state]);

  if (state.status === "sent") {
    return (
      <div
        ref={statusRef}
        tabIndex={-1}
        role="status"
        className="border-l-2 border-teal bg-white p-8 outline-none"
      >
        <p className="type-eyebrow text-teal-ink">Enquiry sent</p>
        <p className="type-h3 mt-3">Thank you, {state.name.split(" ")[0]}.</p>
        <p className="mt-3 max-w-md">
          Your message is with the yard office. We reply during office hours,{" "}
          {site.officeHours.days.toLowerCase()}, {site.officeHours.hours}.
        </p>
      </div>
    );
  }

  const field = (name: string) => ({
    id: `${id}-${name}`,
    name,
    "aria-invalid": errors[name as keyof typeof errors] ? (true as const) : undefined,
    "aria-describedby": errors[name as keyof typeof errors] ? `${id}-${name}-error` : undefined,
  });

  const errorText = (name: keyof typeof errors) =>
    errors[name] ? (
      <p id={`${id}-${name}-error`} className="field-error">
        {errors[name]}
      </p>
    ) : null;

  return (
    <form ref={formRef} action={action} noValidate className="relative grid gap-6" aria-busy={pending}>
      {(state.status === "not-configured" || state.status === "failed") && (
        <div
          ref={statusRef}
          tabIndex={-1}
          role="alert"
          className="border-l-2 border-brass bg-white p-6 text-[0.975rem] outline-none"
        >
          <p className="font-heading font-semibold text-navy">
            {state.status === "not-configured"
              ? "Online enquiries aren't connected yet — your message has not been sent."
              : "We couldn't send your message just now."}
          </p>
          <p className="mt-2">
            Nothing you typed has been lost. Please{" "}
            <a className="text-link" href={mailtoFrom(state.values)}>
              send it by email
            </a>{" "}
            (we&apos;ve filled it in for you) or call the office on{" "}
            <a className="text-link whitespace-nowrap" href={site.contact.phoneHref}>
              {site.contact.phone}
            </a>
            .
          </p>
        </div>
      )}

      {/* Honeypot: hidden from people and assistive tech, attractive to bots. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>
          Leave this field empty
          <input type="text" name="company_website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      {vessel && <input type="hidden" name="vessel" value={vessel} />}

      <div className="grid gap-6 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-name`} className="field-label">
            Your name
          </label>
          <input
            {...field("name")}
            className="field-input"
            autoComplete="name"
            defaultValue={values.name}
            required
          />
          {errorText("name")}
        </div>
        <div>
          <label htmlFor={`${id}-email`} className="field-label">
            Email
          </label>
          <input
            {...field("email")}
            type="email"
            className="field-input"
            autoComplete="email"
            inputMode="email"
            defaultValue={values.email}
            required
          />
          {errorText("email")}
        </div>
        <div>
          <label htmlFor={`${id}-phone`} className="field-label">
            Phone <span className="font-normal text-muted">(optional)</span>
          </label>
          <input
            {...field("phone")}
            type="tel"
            className="field-input"
            autoComplete="tel"
            defaultValue={values.phone}
          />
          {errorText("phone")}
        </div>
        <div>
          <label htmlFor={`${id}-topic`} className="field-label">
            Enquiry about
          </label>
          <select
            {...field("topic")}
            className="field-input"
            defaultValue={values.topic || defaultTopic}
          >
            {enquiryTopics.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          {errorText("topic")}
        </div>
      </div>

      <div>
        <label htmlFor={`${id}-message`} className="field-label">
          Message
        </label>
        <textarea
          {...field("message")}
          className="field-input"
          rows={5}
          placeholder={messagePlaceholder}
          defaultValue={values.message}
          required
        />
        {errorText("message")}
      </div>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted">
          We use your details only to reply to this enquiry.
        </p>
        <button type="submit" className="btn btn-primary" disabled={pending}>
          <span>{pending ? "Sending…" : submitLabel}</span>
          {!pending && <Arrow />}
        </button>
      </div>
    </form>
  );
}
