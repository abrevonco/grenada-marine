"use client";

import type { InputHTMLAttributes, ReactNode } from "react";

const fieldId = (name: string) => `bk-${name.replace(/\./g, "-")}`;

type TextFieldProps = {
  name: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  hint?: ReactNode;
  optional?: boolean;
  className?: string;
  suffix?: string;
} & Pick<
  InputHTMLAttributes<HTMLInputElement>,
  "type" | "inputMode" | "autoComplete" | "min" | "max" | "step" | "placeholder"
>;

export function TextField({
  name,
  label,
  value,
  onChange,
  error,
  hint,
  optional,
  className = "",
  suffix,
  ...input
}: TextFieldProps) {
  const id = fieldId(name);
  const describedBy = [hint ? `${id}-hint` : null, error ? `${id}-error` : null]
    .filter(Boolean)
    .join(" ");
  return (
    <div className={className}>
      <label htmlFor={id} className="field-label">
        {label}
        {optional && <span className="ml-1.5 font-normal text-muted">(optional)</span>}
      </label>
      <div className="relative">
        <input
          id={id}
          name={name}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          aria-required={!optional || undefined}
          className={`field-input ${suffix ? "pr-12" : ""}`}
          {...input}
        />
        {suffix && (
          <span
            aria-hidden="true"
            className="type-mono pointer-events-none absolute inset-y-0 right-4 flex items-center text-sm text-muted"
          >
            {suffix}
          </span>
        )}
      </div>
      {hint && (
        <p id={`${id}-hint`} className="field-hint">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="field-error">
          {error}
        </p>
      )}
    </div>
  );
}

export function TextArea({
  name,
  label,
  value,
  onChange,
  optional,
  placeholder,
  rows = 4,
}: {
  name: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  optional?: boolean;
  placeholder?: string;
  rows?: number;
}) {
  const id = fieldId(name);
  return (
    <div>
      <label htmlFor={id} className="field-label">
        {label}
        {optional && <span className="ml-1.5 font-normal text-muted">(optional)</span>}
      </label>
      <textarea
        id={id}
        name={name}
        rows={rows}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="field-input"
      />
    </div>
  );
}

export function SelectField<T extends string>({
  name,
  label,
  value,
  options,
  onChange,
  error,
  optional,
  placeholder = "Choose…",
}: {
  name: string;
  label: string;
  value: T | "";
  options: readonly T[];
  onChange: (value: T | "") => void;
  error?: string;
  optional?: boolean;
  placeholder?: string;
}) {
  const id = fieldId(name);
  return (
    <div>
      <label htmlFor={id} className="field-label">
        {label}
        {optional && <span className="ml-1.5 font-normal text-muted">(optional)</span>}
      </label>
      <select
        id={id}
        name={name}
        value={value}
        onChange={(e) => onChange(e.target.value as T | "")}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className="field-input"
      >
        <option value="">{placeholder}</option>
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
      {error && (
        <p id={`${id}-error`} className="field-error">
          {error}
        </p>
      )}
    </div>
  );
}

export type Choice<T extends string> = { value: T; title: string; text?: string };

export function ChoiceGroup<T extends string>({
  name,
  legend,
  value,
  choices,
  onChange,
  error,
  columns = 2,
  hint,
}: {
  name: string;
  legend: string;
  value: T | "";
  choices: readonly Choice<T>[];
  onChange: (value: T) => void;
  error?: string;
  columns?: 1 | 2 | 3 | 4;
  hint?: string;
}) {
  const id = fieldId(name);
  const cols = { 1: "", 2: "sm:grid-cols-2", 3: "sm:grid-cols-3", 4: "sm:grid-cols-2 lg:grid-cols-4" }[columns];
  return (
    <fieldset aria-describedby={error ? `${id}-error` : undefined} aria-invalid={error ? true : undefined}>
      <legend className="field-label">{legend}</legend>
      {hint && <p className="field-hint -mt-1 mb-3">{hint}</p>}
      <div id={id} className={`grid gap-3 ${cols}`}>
        {choices.map((c) => (
          <label key={c.value} className="choice">
            <input
              type="radio"
              name={name}
              value={c.value}
              checked={value === c.value}
              onChange={() => onChange(c.value)}
            />
            <span>
              <span className="block font-heading font-semibold text-navy">{c.title}</span>
              {c.text && <span className="mt-1 block text-sm text-muted">{c.text}</span>}
            </span>
          </label>
        ))}
      </div>
      {error && (
        <p id={`${id}-error`} className="field-error">
          {error}
        </p>
      )}
    </fieldset>
  );
}

export function CheckboxGroup<T extends string>({
  name,
  legend,
  values,
  options,
  onChange,
  error,
  hint,
}: {
  name: string;
  legend: string;
  values: T[];
  options: readonly T[];
  onChange: (values: T[]) => void;
  error?: string;
  hint?: string;
}) {
  const id = fieldId(name);
  return (
    <fieldset aria-describedby={error ? `${id}-error` : undefined}>
      <legend className="field-label">{legend}</legend>
      {hint && <p className="field-hint -mt-1 mb-3">{hint}</p>}
      <div id={id} className="grid gap-3 sm:grid-cols-2">
        {options.map((o) => (
          <label key={o} className="choice !py-3.5">
            <input
              type="checkbox"
              name={name}
              value={o}
              checked={values.includes(o)}
              onChange={(e) =>
                onChange(e.target.checked ? [...values, o] : values.filter((v) => v !== o))
              }
            />
            <span className="font-medium text-navy">{o}</span>
          </label>
        ))}
      </div>
      {error && (
        <p id={`${id}-error`} className="field-error">
          {error}
        </p>
      )}
    </fieldset>
  );
}

export function Advisory({ children }: { children: ReactNode }) {
  return (
    <p className="flex gap-3 border-l-2 border-brass bg-white px-4 py-3 text-[0.9375rem]">
      <span aria-hidden="true" className="type-mono text-brass-ink">
        !
      </span>
      <span>{children}</span>
    </p>
  );
}

export function StepHeading({ title, lede }: { title: string; lede?: string }) {
  return (
    <div className="mb-10">
      <h2 className="type-h2 outline-none" tabIndex={-1} data-step-heading>
        {title}
      </h2>
      {lede && <p className="mt-3 max-w-xl text-[1.0625rem] text-muted">{lede}</p>}
    </div>
  );
}

export function FieldGroup({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <div className="border-t hairline pt-8">
      {title && <h3 className="type-eyebrow mb-6 text-muted">{title}</h3>}
      <div className="grid gap-6 sm:grid-cols-2">{children}</div>
    </div>
  );
}
