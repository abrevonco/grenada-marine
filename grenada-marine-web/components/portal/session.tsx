"use client";

import type { AdminSessionResponse } from "@abrevon/chatbot-contracts";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { adminApi, ApiError } from "@/components/assistant-admin/api";

/*
 * Browser-side view of the portal session. The session itself is an HttpOnly
 * cookie scoped to the API (see the v1 handler), so pages learn who is signed
 * in by asking the API, not by reading a cookie.
 */

type State =
  | { status: "loading" }
  | { status: "anonymous" }
  | { status: "unavailable"; message: string }
  | { status: "authenticated"; session: AdminSessionResponse };

type SessionApi = {
  state: State;
  signIn: (apiKey: string) => Promise<AdminSessionResponse>;
  signOut: () => Promise<void>;
};

const SessionContext = createContext<SessionApi | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    let live = true;
    adminApi<AdminSessionResponse>("/admin/session")
      .then((session) => live && setState({ status: "authenticated", session }))
      .catch((e: ApiError) => {
        if (!live) return;
        setState(e.status === 503 ? { status: "unavailable", message: e.message } : { status: "anonymous" });
      });
    return () => {
      live = false;
    };
  }, []);

  const signIn = useCallback(async (apiKey: string) => {
    const session = await adminApi<AdminSessionResponse>("/admin/session", { method: "POST", json: { apiKey } });
    setState({ status: "authenticated", session });
    return session;
  }, []);

  const signOut = useCallback(async () => {
    await adminApi("/admin/session", { method: "DELETE" }).catch(() => undefined);
    setState({ status: "anonymous" });
  }, []);

  const value = useMemo(() => ({ state, signIn, signOut }), [state, signIn, signOut]);
  return <SessionContext value={value}>{children}</SessionContext>;
}

export function useSession(): SessionApi {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession must be used inside <SessionProvider>");
  return ctx;
}

/** The signed-in session; only call below a gate that has checked `status`. */
export function useAuthenticatedSession(): AdminSessionResponse {
  const { state } = useSession();
  if (state.status !== "authenticated") throw new Error("No signed-in session");
  return state.session;
}

/** Only follow same-site, path-only redirects after sign-in. */
export function safeNext(next: string | null | undefined, fallback = "/staff/assistant"): string {
  return next && next.startsWith("/") && !next.startsWith("//") && !next.includes("\\") ? next : fallback;
}
