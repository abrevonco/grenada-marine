"use server";

import { createHash, randomBytes } from "node:crypto";
import { headers } from "next/headers";
import { canonicalAgreementText, termsAndConditions } from "@/content/agreements";
import {
  type BookingDraft,
  type BookingResult,
  type SignatureInput,
  type SigningEvidence,
  needsAgreement,
  validateAll,
} from "@/lib/booking";
import { deliver } from "@/lib/delivery";

const MAX_SIGNATURE_BYTES = 200_000;

function reference(now: Date): string {
  const ymd = now.toISOString().slice(2, 10).replace(/-/g, "");
  return `GM-${ymd}-${randomBytes(3).toString("hex").toUpperCase()}`;
}

/**
 * Receives a completed booking. Validates everything again on the server,
 * recomputes the agreement hash, records signing evidence and forwards the
 * package for the yard office. It does NOT produce a legally sealed
 * signature — see docs/BOOKING_AND_SIGNING.md for the provider integration
 * required before that claim can be made.
 */
export async function submitBooking(
  draft: BookingDraft,
  signature: SignatureInput | null,
): Promise<BookingResult> {
  const errors = validateAll(draft);

  if (needsAgreement(draft.service)) {
    if (!signature) {
      errors.signature = "Please review and sign the agreement.";
    } else {
      if (signature.agreementId !== termsAndConditions.id || signature.agreementVersion !== termsAndConditions.version)
        errors.signature = "The agreement has been updated. Please reload the page and review it again.";
      if (!signature.consents.readTerms || !signature.consents.accurate || !signature.consents.electronic)
        errors.consents = "All three confirmations are required.";
      if (signature.signerName.trim().length < 3) errors.signerName = "Type your full name.";
      if (signature.method === "drawn") {
        const img = signature.signatureImage ?? "";
        if (!img.startsWith("data:image/png;base64,") || img.length > MAX_SIGNATURE_BYTES)
          errors.signature = "Please draw your signature again.";
      }
    }
  }

  if (Object.keys(errors).length > 0) return { status: "invalid", errors };

  const now = new Date();
  const ref = reference(now);
  const h = await headers();

  let evidence: SigningEvidence | undefined;
  if (signature && needsAgreement(draft.service)) {
    const documentHash = createHash("sha256")
      .update(canonicalAgreementText(termsAndConditions), "utf8")
      .digest("hex");
    evidence = {
      agreementId: termsAndConditions.id,
      agreementVersion: termsAndConditions.version,
      documentHash,
      hashMatchesClient: documentHash === signature.clientDocumentHash,
      signerName: signature.signerName.trim(),
      signerEmail: draft.customer.email.trim(),
      method: signature.method,
      consents: signature.consents,
      serverReceivedAt: now.toISOString(),
      clientSignedAt: signature.clientSignedAt,
      timezone: signature.timezone,
      ipAddress: h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip"),
      userAgent: h.get("user-agent"),
    };
  }

  const result = await deliver("booking", {
    reference: ref,
    booking: draft,
    signature: evidence ? { evidence, signatureImage: signature?.signatureImage ?? null } : null,
  });

  if (result.status === "failed") console.error("[booking] delivery failed:", result.message);

  return {
    status: result.status,
    reference: ref,
    receivedAt: now.toISOString(),
    evidence,
  };
}
