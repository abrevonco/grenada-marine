import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { Photo } from "@/components/media/Photo";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

/**
 * Sign-in surfaces (staff today, clients next): a photograph and brand on one
 * side, the form on the other. No marketing header or footer.
 */
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="grid min-h-dvh flex-1 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <aside className="on-dark relative hidden overflow-hidden bg-navy text-white lg:block">
        <div className="absolute inset-0">
          <Photo image="harbourApproach" sizes="55vw" className="h-full w-full" preload />
        </div>
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-navy-deep via-navy/55 to-navy/30" />
        <div className="relative flex h-full flex-col justify-between p-12">
          <Logo tone="light" />
          <div className="max-w-md">
            <p className="type-eyebrow text-brass">Grenada Marine portal</p>
            <p className="mt-4 font-heading text-3xl font-semibold leading-tight">
              Everything about the yard, in one place.
            </p>
            <p className="mt-4 text-[0.9375rem] text-white/75">
              Haul-outs, agreements and the assistant that answers visitors — managed by the team who run the yard.
            </p>
          </div>
        </div>
      </aside>

      <main id="main" className="flex flex-col px-6 py-8 sm:px-10">
        <div className="flex items-center justify-between lg:justify-end">
          <div className="lg:hidden">
            <Logo showTagline={false} />
          </div>
          <Link href="/" className="text-link text-sm">
            ← Back to website
          </Link>
        </div>
        <div className="flex flex-1 items-center">
          <div className="mx-auto w-full max-w-md py-12">{children}</div>
        </div>
        <p className="text-center text-xs text-muted">
          Grenada Marine · St. David&apos;s Harbour, Grenada
        </p>
      </main>
    </div>
  );
}
