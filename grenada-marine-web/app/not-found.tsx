import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { ButtonLink } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="flex-1">
    <section className="container-page grid min-h-[60vh] content-center gap-8 py-section">
      <p className="type-mono text-sm text-brass-ink">404 — off the chart</p>
      <h1 className="type-h1 max-w-3xl">We can&apos;t find that page.</h1>
      <p className="max-w-lg text-[1.0625rem]">
        It may have moved when we rebuilt the website. Try one of these instead, or call the yard
        office.
      </p>
      <div className="flex flex-col gap-3 sm:flex-row">
        <ButtonLink href="/">Back to the home page</ButtonLink>
        <ButtonLink href="/services" variant="secondary" arrow={false}>
          Marine services
        </ButtonLink>
      </div>
    </section>
      </main>
      <SiteFooter />
    </>
  );
}
