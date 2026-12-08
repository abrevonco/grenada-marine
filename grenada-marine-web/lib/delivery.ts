import "server-only";

/**
 * Outbound delivery for enquiries and bookings.
 *
 * The repository has no backend, database or email provider, so submissions
 * are forwarded as JSON to a webhook configured by the business (for example
 * a Zapier/Make scenario, a form service or their own API):
 *
 *   SUBMISSIONS_WEBHOOK_URL     required to enable delivery
 *   SUBMISSIONS_WEBHOOK_SECRET  optional, sent as `X-Grenada-Marine-Signature`
 *
 * Without the URL the site reports honestly that online submission is not
 * connected — it never pretends a message was sent. See
 * docs/BOOKING_AND_SIGNING.md for the payload contract.
 */

export type DeliveryKind = "enquiry" | "vessel-enquiry" | "booking";

export type DeliveryResult =
  | { status: "delivered" }
  | { status: "not-configured" }
  | { status: "failed"; message: string };

async function hmac(secret: string, body: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body));
  return Buffer.from(sig).toString("hex");
}

export function deliveryConfigured(): boolean {
  return Boolean(process.env.SUBMISSIONS_WEBHOOK_URL);
}

export async function deliver(
  kind: DeliveryKind,
  payload: Record<string, unknown>,
): Promise<DeliveryResult> {
  const url = process.env.SUBMISSIONS_WEBHOOK_URL;
  if (!url) return { status: "not-configured" };

  const body = JSON.stringify({ kind, submittedAt: new Date().toISOString(), payload });
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const secret = process.env.SUBMISSIONS_WEBHOOK_SECRET;
  if (secret) headers["X-Grenada-Marine-Signature"] = await hmac(secret, body);

  try {
    const res = await fetch(url, {
      method: "POST",
      headers,
      body,
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return { status: "failed", message: `Webhook responded ${res.status}` };
    return { status: "delivered" };
  } catch (error) {
    return {
      status: "failed",
      message: error instanceof Error ? error.message : "Unknown delivery error",
    };
  }
}
