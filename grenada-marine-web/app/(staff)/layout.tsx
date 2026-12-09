import type { Metadata } from "next";
import { Suspense } from "react";
import { StaffShell } from "@/components/portal/StaffShell";

export const metadata: Metadata = {
  title: { default: "Staff portal", template: "%s | Grenada Marine staff" },
  robots: { index: false, follow: false },
};

/** Signed-in area: its own shell, no marketing header, footer or visitor chat. */
export default function StaffLayout({ children }: LayoutProps<"/">) {
  // The shell reads the URL on the client; pages whose path is only known at request time need a Suspense boundary above it.
  return (
    <Suspense fallback={null}>
      <StaffShell>{children}</StaffShell>
    </Suspense>
  );
}
