/**
 * Small, dependency-free validators shared by client forms and server
 * actions. The server always re-validates; client checks are for feedback.
 */

export type FieldErrors<K extends string = string> = Partial<Record<K, string>>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE = /^[+()\d\s.-]{7,24}$/;

export function isEmail(value: string): boolean {
  return EMAIL.test(value.trim());
}

export function isPhone(value: string): boolean {
  return PHONE.test(value.trim());
}

export function required(value: string | undefined | null): boolean {
  return typeof value === "string" && value.trim().length > 0;
}

/** Parses a positive decimal (feet, tons). Returns null when invalid/blank. */
export function toPositiveNumber(value: string | undefined): number | null {
  if (!value) return null;
  const n = Number(value.replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function str(form: FormData, key: string, max = 2000): string {
  const v = form.get(key);
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

/** Rejects submissions whose honeypot field was filled in by a bot. */
export function isBot(form: FormData): boolean {
  return str(form, "company_website").length > 0;
}
