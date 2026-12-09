import type { Metadata } from "next";
import { StaffShell } from "@/components/portal/StaffShell";

export const metadata: Metadata = {
  title: { default: "Staff portal", template: "%s | Grenada Marine staff" },
  robots: { index: false, follow: false },
};

/** Signed-in area: its own shell, no marketing header, footer or visitor chat. */
export default function StaffLayout({ children }: LayoutProps<"/">) {
  return <StaffShell>{children}</StaffShell>;
}
