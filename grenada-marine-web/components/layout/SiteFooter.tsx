import Link from "next/link";
import { LogoMark } from "@/components/brand/Logo";
import { Arrow } from "@/components/ui/Button";
import { services } from "@/content/services";
import { primaryNav, site } from "@/content/site";

export function SiteFooter() {
  return (
    <footer data-site-footer className="on-dark bg-navy-deep text-white/75">
      {/* Enquiry band */}
      <div className="container-page grid gap-10 border-b border-white/12 py-16 md:py-24 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-7">
          <p className="type-eyebrow text-brass">Yard office</p>
          <p className="type-h2 mt-5 !text-white">
            Questions about your boat? Talk to the people who will work on her.
          </p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row lg:col-span-5 lg:justify-end">
          <Link href="/plan-your-visit#enquire" className="btn btn-light">
            <span>Send an enquiry</span>
            <Arrow />
          </Link>
          <a href={site.contact.phoneHref} className="btn btn-ghost-light">
            <span className="type-mono">{site.contact.phone}</span>
          </a>
        </div>
      </div>

      <div className="container-page grid gap-12 py-16 sm:grid-cols-2 lg:grid-cols-12 lg:gap-8">
        <div className="sm:col-span-2 lg:col-span-4">
          <div className="flex items-center gap-3 text-white">
            <LogoMark className="h-12 text-brass" />
            <div>
              <p className="font-heading text-lg font-bold uppercase tracking-[0.08em]">
                Grenada Marine
              </p>
              <p className="type-eyebrow mt-1 !text-[0.625rem] text-white/65">
                {site.tagline}
              </p>
            </div>
          </div>
          <p className="mt-6 max-w-sm text-[0.9375rem] leading-relaxed">
            A family-owned boatyard on ten acres of beachfront at St. David&apos;s Harbour.
            Hauling, storing and repairing yachts since 1999.
          </p>
          <p className="type-mono mt-6 text-xs tracking-wider text-brass">
            {site.coordinates.display}
          </p>
        </div>

        <div className="lg:col-span-3">
          <h2 className="type-eyebrow !text-white/65">Visit & contact</h2>
          <address className="mt-5 space-y-4 text-[0.9375rem] not-italic">
            <p>
              {site.address.street}
              <br />
              {site.address.locality}, {site.address.country}
            </p>
            <p>
              <a href={site.contact.phoneHref} className="link-underline type-mono text-white">
                {site.contact.phone}
              </a>
              <br />
              <a href={`mailto:${site.contact.customerService}`} className="link-underline break-all">
                {site.contact.customerService}
              </a>
              <br />
              <a href={`mailto:${site.contact.info}`} className="link-underline">
                {site.contact.info}
              </a>
            </p>
            <p className="text-sm text-white/60">
              Office: {site.officeHours.days}, {site.officeHours.hours}
              <br />
              {site.officeHours.note}
            </p>
          </address>
        </div>

        <div className="lg:col-span-3">
          <h2 className="type-eyebrow !text-white/65">Services</h2>
          <ul className="mt-5 space-y-2.5 text-[0.9375rem]">
            {services.map((s) => (
              <li key={s.slug}>
                <Link href={`/services/${s.slug}`} className="link-underline hover:text-white">
                  {s.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="lg:col-span-2">
          <h2 className="type-eyebrow !text-white/65">Grenada Marine</h2>
          <ul className="mt-5 space-y-2.5 text-[0.9375rem]">
            {primaryNav
              .filter((n) => n.href !== "/services")
              .map((n) => (
                <li key={n.href}>
                  <Link href={n.href} className="link-underline hover:text-white">
                    {n.label}
                  </Link>
                </li>
              ))}
            <li>
              <Link href="/terms" className="link-underline hover:text-white">
                Terms & Conditions
              </Link>
            </li>
          </ul>
          <ul className="mt-8 flex gap-5 text-[0.9375rem]">
            <li>
              <a href={site.social.facebook} className="link-underline text-white" rel="me noopener" target="_blank">
                Facebook
              </a>
            </li>
            <li>
              <a href={site.social.instagram} className="link-underline text-white" rel="me noopener" target="_blank">
                Instagram
              </a>
            </li>
          </ul>
        </div>
      </div>

      <div className="container-page flex flex-col gap-3 border-t border-white/12 py-8 text-xs text-white/65 md:flex-row md:justify-between">
        <p>© {site.legalName}.</p>
        <p>Photography: Grenada Marine. Haul-out photograph © Samira Sab— (credit to be confirmed).</p>
      </div>
    </footer>
  );
}
