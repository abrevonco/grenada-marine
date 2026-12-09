/*
 * PROTOTYPE DATA — interface design for the staff agreements tracker.
 * There is no datastore in this repository yet, so these are clearly labelled
 * sample records. Replace `agreements` with a query against the bookings store
 * (see docs/BOOKING_AND_SIGNING.md) and keep the shapes: the UI reads only these.
 */

export type AgreementStatus = "awaiting-signature" | "signed" | "countersigned" | "filed" | "expired";

export type AgreementEvent = {
  /** ISO timestamp. */
  at: string;
  kind: "created" | "sent" | "reminder" | "viewed" | "signed" | "countersigned" | "emailed" | "filed" | "expired";
  actor: "Client" | "Yard office" | "System";
  title: string;
  detail?: string;
};

export type Agreement = {
  ref: string;
  status: AgreementStatus;
  vessel: { name: string; description: string };
  client: { name: string; onBehalfOf?: string; email: string; phone: string };
  service: string;
  dates: string;
  events: AgreementEvent[];
  signature?: { method: "Drawn" | "Typed"; evidence: string };
};

export const statusMeta: Record<AgreementStatus, { label: string; badge: string; next: { title: string; body: string; action: string } }> = {
  "awaiting-signature": {
    label: "Awaiting signature",
    badge: "bg-[#fbf4e6] text-brass-ink",
    next: {
      title: "Waiting for the client to sign",
      body: "The signing link has been sent. If it has gone quiet, send a reminder.",
      action: "Resend signing link",
    },
  },
  signed: {
    label: "Needs countersignature",
    badge: "bg-mist text-teal-ink",
    next: {
      title: "Ready for the yard office to countersign",
      body: "The client has signed. Review the agreement and countersign to confirm the booking.",
      action: "Countersign",
    },
  },
  countersigned: {
    label: "Countersigned",
    badge: "bg-navy text-white",
    next: {
      title: "Send the signed copy and file it",
      body: "Both parties have signed. Make sure the client has their copy, then mark it as filed.",
      action: "Mark as filed",
    },
  },
  filed: {
    label: "Filed",
    badge: "bg-sand text-graphite",
    next: { title: "Nothing to do", body: "This agreement is complete and filed.", action: "Download evidence" },
  },
  expired: {
    label: "Link expired",
    badge: "bg-white text-muted border border-line-strong",
    next: {
      title: "The signing link expired unused",
      body: "The client never signed. Send a new link if the booking is still wanted.",
      action: "Send a new link",
    },
  },
};

/** Statuses that need someone at the yard office to act. */
export const needsAction = (s: AgreementStatus) => s === "signed" || s === "expired";

export const agreements: Agreement[] = [
  {
    ref: "GM-SAMPLE-0001",
    status: "signed",
    vessel: { name: "Sample Vessel A", description: "42 ft monohull" },
    client: { name: "Sample Client A", email: "client.a@example.com", phone: "+1 000 000 0001" },
    service: "Haul-out & storage",
    dates: "Haul 14 Jan – launch 30 Apr",
    signature: { method: "Drawn", evidence: "Hash verified" },
    events: [
      { at: "2026-12-02T09:14:00-04:00", kind: "created", actor: "Client", title: "Booking submitted", detail: "Online booking form" },
      { at: "2026-12-02T09:14:30-04:00", kind: "sent", actor: "System", title: "Signing link sent", detail: "To client.a@example.com" },
      { at: "2026-12-02T18:40:00-04:00", kind: "viewed", actor: "Client", title: "Opened the agreement" },
      { at: "2026-12-02T18:52:00-04:00", kind: "signed", actor: "Client", title: "Signed the agreement", detail: "Drawn signature · document hash verified" },
      { at: "2026-12-02T18:52:10-04:00", kind: "emailed", actor: "System", title: "Confirmation email queued" },
    ],
  },
  {
    ref: "GM-SAMPLE-0002",
    status: "countersigned",
    vessel: { name: "Sample Vessel B", description: "46 ft catamaran" },
    client: { name: "Sample Agent B", onBehalfOf: "Sample Owner", email: "agent.b@example.com", phone: "+1 000 000 0002" },
    service: "Haul-out for work",
    dates: "Haul 3 Feb – launch 10 Mar",
    signature: { method: "Typed", evidence: "Hash verified" },
    events: [
      { at: "2026-11-24T10:02:00-04:00", kind: "created", actor: "Client", title: "Booking submitted", detail: "Online booking form" },
      { at: "2026-11-24T10:02:30-04:00", kind: "sent", actor: "System", title: "Signing link sent" },
      { at: "2026-11-24T14:21:00-04:00", kind: "signed", actor: "Client", title: "Signed the agreement", detail: "Typed signature, on behalf of Sample Owner" },
      { at: "2026-11-25T08:45:00-04:00", kind: "countersigned", actor: "Yard office", title: "Countersigned", detail: "By the yard office" },
      { at: "2026-11-25T08:45:20-04:00", kind: "emailed", actor: "System", title: "Signed PDF sent to client" },
    ],
  },
  {
    ref: "GM-SAMPLE-0003",
    status: "awaiting-signature",
    vessel: { name: "Sample Vessel C", description: "38 ft monohull" },
    client: { name: "Sample Client C", email: "client.c@example.com", phone: "+1 000 000 0003" },
    service: "Dockage",
    dates: "From 1 Feb, 3 months",
    events: [
      { at: "2026-12-08T11:30:00-04:00", kind: "created", actor: "Yard office", title: "Booking created by the office" },
      { at: "2026-12-08T11:31:00-04:00", kind: "sent", actor: "System", title: "Signing link sent", detail: "To client.c@example.com" },
    ],
  },
  {
    ref: "GM-SAMPLE-0004",
    status: "expired",
    vessel: { name: "Sample Vessel D", description: "34 ft sloop" },
    client: { name: "Sample Client D", email: "client.d@example.com", phone: "+1 000 000 0004" },
    service: "Haul-out & storage",
    dates: "Haul 20 Nov",
    events: [
      { at: "2026-10-28T15:05:00-04:00", kind: "created", actor: "Client", title: "Booking submitted", detail: "Online booking form" },
      { at: "2026-10-28T15:05:30-04:00", kind: "sent", actor: "System", title: "Signing link sent" },
      { at: "2026-11-02T09:00:00-04:00", kind: "reminder", actor: "System", title: "Reminder sent" },
      { at: "2026-11-11T09:00:00-04:00", kind: "expired", actor: "System", title: "Signing link expired", detail: "Not signed within 14 days" },
    ],
  },
  {
    ref: "GM-SAMPLE-0005",
    status: "filed",
    vessel: { name: "Sample Vessel E", description: "52 ft monohull" },
    client: { name: "Sample Client E", email: "client.e@example.com", phone: "+1 000 000 0005" },
    service: "Haul-out for work",
    dates: "Haul 5 Oct – launch 18 Oct",
    signature: { method: "Drawn", evidence: "Hash verified" },
    events: [
      { at: "2026-09-20T13:10:00-04:00", kind: "created", actor: "Client", title: "Booking submitted", detail: "Online booking form" },
      { at: "2026-09-21T09:30:00-04:00", kind: "signed", actor: "Client", title: "Signed the agreement", detail: "Drawn signature · document hash verified" },
      { at: "2026-09-21T16:00:00-04:00", kind: "countersigned", actor: "Yard office", title: "Countersigned" },
      { at: "2026-09-21T16:00:20-04:00", kind: "emailed", actor: "System", title: "Signed PDF sent to client" },
      { at: "2026-10-19T10:15:00-04:00", kind: "filed", actor: "Yard office", title: "Marked as filed", detail: "Work completed and launched" },
    ],
  },
];

export const getAgreement = (ref: string) => agreements.find((a) => a.ref === ref);

const dateFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "America/Grenada" });
const timeFmt = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "America/Grenada" });

export const formatDay = (iso: string) => dateFmt.format(new Date(iso));
export const formatTime = (iso: string) => timeFmt.format(new Date(iso));
export const lastEvent = (a: Agreement) => a.events[a.events.length - 1];
