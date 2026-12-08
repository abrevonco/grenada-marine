export const enquiryTopics = [
  "Haul-out & storage",
  "Repairs or refit",
  "Dockage & moorings",
  "Boats for sale",
  "General question",
] as const;

export type EnquiryTopic = (typeof enquiryTopics)[number];

export type EnquiryField = "name" | "email" | "phone" | "topic" | "message";

export type EnquiryState =
  | { status: "idle" }
  | { status: "invalid"; errors: Partial<Record<EnquiryField, string>>; values: Record<string, string> }
  | { status: "sent"; name: string }
  | { status: "not-configured"; values: Record<string, string> }
  | { status: "failed"; values: Record<string, string> };
