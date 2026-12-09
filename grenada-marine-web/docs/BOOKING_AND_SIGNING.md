# Online booking & document signing

This replaces the old "download the PDF reservation form, fill it in, upload it"
workflow with a single browser-based booking that also captures agreement to the
yard's Terms and Conditions.

## What is built (and what is not)

| Capability | Status |
|---|---|
| Multi-step booking (service → vessel → details → dates → requirements → review → agreement) | **Built** — `components/booking/*` |
| Conditional questions per service (haul/storage, haul for work, dockage, estimate) | **Built** — `lib/booking.ts` (`stepsFor`, `validateStep`, `advisories`) |
| Client + server validation (server re-validates everything) | **Built** — `app/actions/booking.ts` |
| Draft saved on the device (localStorage, never the signature) | **Built** |
| Agreement rendered as readable HTML, versioned | **Built** — `content/agreements.ts` (version `2024-01`) |
| Explicit consent (terms, accuracy declaration, electronic-signature consent) | **Built** |
| Drawn or typed signature | **Built** — `components/booking/SignaturePad.tsx` |
| Signing evidence: signer, email, method, consents, SHA-256 of agreement text (client + server, compared), server timestamp, client time zone, IP, user agent | **Built** — returned to the user and forwarded to the webhook |
| Copy for the customer | **Partial** — "Print or save as PDF" via a print stylesheet. No server-generated PDF. |
| Delivery to the yard office | **Built, needs configuration** — JSON webhook (below). Without it the UI says clearly that nothing was sent and offers email fallback. |
| Persistent storage of bookings / signed records | **Not built** — no database in this repo |
| Tamper-evident sealed PDF, certificate of completion, emailing the signed copy | **Not built** — requires an e-signature provider |
| Staff tracking of document status | **Interface prototype only** — paused: `app/(staff)/staff/_agreements` (underscore = not routed), sample data, not linked anywhere |

**The site never claims a document is legally signed, sealed or stored.** The
confirmation screen states that the record "is not an independently certified
e-signature" and that the office will countersign.

## Configuration

```
SUBMISSIONS_WEBHOOK_URL=https://…      # enables delivery of enquiries and bookings
SUBMISSIONS_WEBHOOK_SECRET=…           # optional; HMAC-SHA256 of the body in X-Grenada-Marine-Signature
```

Set these **before `next build`**: `/book` is prerendered, and the "Preview mode"
banner is decided at build time. The server action reads the variables at runtime.

Verified locally: a production build with a test receiver received the signed,
HMAC-authenticated payload for a dockage booking (typed signature, captain acting
for owner, client/server hashes matching).

## Webhook payload contract

```jsonc
POST {SUBMISSIONS_WEBHOOK_URL}
X-Grenada-Marine-Signature: <hex hmac-sha256(body, secret)>   // when secret set
{
  "kind": "booking" | "enquiry" | "vessel-enquiry",
  "submittedAt": "ISO-8601",
  "payload": {
    // kind = booking
    "reference": "GM-YYMMDD-XXXXXX",
    "booking": BookingDraft,                    // lib/booking.ts
    "signature": null | {
      "evidence": SigningEvidence,              // lib/booking.ts
      "signatureImage": "data:image/png;base64,…" | null
    }
    // kind = enquiry: { name, email, phone, topic, vessel, message }
  }
}
```

Respond `2xx` to acknowledge. Non-2xx or a 10 s timeout is reported to the
customer as a failure with an email/phone fallback — nothing is lost.

## Suggested data model (for the production backend)

```
customers(id, first_name, last_name, email, phone, country, address, created_at)
vessels(id, customer_id, name, hull_type, make, model, year, loa_ft, beam_ft, draft_ft,
        displacement_t, mast_height_ft, keel, rig, construction, registration, hull_id,
        insurer, policy_number)
bookings(id, reference UNIQUE, customer_id, vessel_id, service, storage_type, works[],
         work_description, haul_date, launch_date, arrival_date, nights, flexible,
         port_of_entry, extras jsonb, status, created_at)
agreement_versions(id, agreement_id, version, sha256, body_text, published_at)
signatures(id, booking_id, agreement_version_id, signer_name, signer_email, acting_for,
           method, image_blob_ref, consents jsonb, client_signed_at, server_received_at,
           timezone, ip, user_agent, hash_matches_client, provider_envelope_id NULL)
document_events(id, booking_id, type, actor, at, meta jsonb)
   -- created, viewed, signed, countersigned, pdf_generated, emailed, filed, expired
```

`document_events` drives the staff tracker (`app/(staff)/staff/_agreements`, paused).

## Provider integration (required before calling this "e-signing")

**Legal advice should confirm** how Grenadian law treats electronic signatures for
storage contracts that create liens and authorise card charges, and what evidence
the yard needs to retain. For a defensible record, integrate a
provider (e.g. Dropbox Sign, DocuSign, BoldSign, Adobe Acrobat Sign) that offers:

- Embedded signing (keep the in-site flow; the provider renders or receives the agreement)
- Signer email verification (one-time code) before signing
- Tamper-evident, sealed PDF + audit trail / certificate of completion
- Automatic emailing of the completed copy to both parties
- Webhooks for status changes → `document_events`
- Countersignature by the yard office

Suggested sequence: booking submitted → server creates provider envelope with the
`agreement_versions` text → customer signs in an embedded iframe → provider webhook
marks the booking `signed` → office countersigns → sealed PDF emailed and filed.

Card details are **not** collected online. Payment/card-on-file should use a PCI-
compliant processor (hosted fields or payment links) — never the booking form.

## Also still required

- Staff authentication and a real datastore before the paused agreements tracker (`_agreements`) is routed again.
- A privacy notice covering signing evidence (IP, user agent) and retention.
- Confirmation from the office that the 2024 Terms are current.
