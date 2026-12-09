import type { Metadata } from "next";
import { AdminApp } from "@/components/assistant-admin/AdminApp";

export const metadata: Metadata = {
  title: "Knowledge assistant",
};

/** Signed-in pages render on the client after the session check, so there is nothing to prerender. */
export const instant = false;

/*
 * Business-owner administration for the knowledge assistant: playground,
 * knowledge, documents, unanswered questions, settings and usage. The page is
 * a static shell; every action goes through the authenticated v1 API.
 */
export default function AssistantAdminPage() {
  return (
    <AdminApp />
  );
}
