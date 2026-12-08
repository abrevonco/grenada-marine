"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Logo } from "@/components/brand/Logo";
import { Arrow } from "@/components/ui/Button";
import { primaryNav, site } from "@/content/site";

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Lock page scroll, move focus into the panel and close on Escape.
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panelRef.current?.querySelector<HTMLElement>("a")?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        toggleRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const close = () => setOpen(false);

  return (
    <header
      data-site-header
      // No backdrop-filter while the menu is open: it would become the
      // containing block for the fixed-position menu panel and clip it.
      className={`sticky top-0 z-50 transition-[background-color,box-shadow] duration-300 ${
        open
          ? "bg-warm shadow-[0_1px_0_var(--color-line)]"
          : scrolled
            ? "bg-warm/95 shadow-[0_1px_0_var(--color-line)] backdrop-blur-sm"
            : "bg-warm"
      }`}
    >
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:bg-navy focus:px-4 focus:py-2 focus:text-white"
      >
        Skip to content
      </a>

      <div className="container-page flex h-header items-center justify-between gap-6">
        <Logo />

        <nav aria-label="Primary" className="hidden lg:block">
          <ul className="flex items-center gap-1 xl:gap-2">
            {primaryNav.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`relative block px-2.5 py-2 font-heading text-[0.9375rem] font-medium transition-colors xl:px-3 ${
                      active ? "text-navy" : "text-graphite/80 hover:text-navy"
                    }`}
                  >
                    {item.label}
                    <span
                      aria-hidden="true"
                      className={`absolute inset-x-2.5 -bottom-0.5 h-px origin-left bg-brass transition-transform duration-300 xl:inset-x-3 ${
                        active ? "scale-x-100" : "scale-x-0"
                      }`}
                    />
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="flex items-center gap-3">
          <Link href="/book" className="btn btn-primary hidden !min-h-11 !px-5 sm:inline-flex">
            <span>Book a haul-out</span>
            <Arrow />
          </Link>

          <button
            ref={toggleRef}
            type="button"
            className="relative -mr-2 flex h-11 w-11 items-center justify-center lg:hidden"
            aria-expanded={open}
            aria-controls="mobile-menu"
            onClick={() => setOpen((v) => !v)}
          >
            <span className="sr-only">{open ? "Close menu" : "Open menu"}</span>
            <span aria-hidden="true" className="relative block h-3 w-6">
              <span
                className={`absolute left-0 top-0 h-px w-6 bg-navy transition-transform duration-300 ${
                  open ? "translate-y-1.5 rotate-45" : ""
                }`}
              />
              <span
                className={`absolute bottom-0 left-0 h-px w-6 bg-navy transition-transform duration-300 ${
                  open ? "-translate-y-1.5 -rotate-45" : ""
                }`}
              />
            </span>
          </button>
        </div>
      </div>

      <div
        id="mobile-menu"
        ref={panelRef}
        hidden={!open}
        className="on-dark fixed inset-x-0 bottom-0 top-header overflow-y-auto bg-navy text-white lg:hidden"
      >
        <nav aria-label="Mobile" className="container-page flex min-h-full flex-col py-8">
          <ul className="border-t border-white/15">
            {[{ href: "/", label: "Home" }, ...primaryNav].map((item, i) => (
              <li key={item.href} className="border-b border-white/15">
                <Link
                  href={item.href}
                  onClick={close}
                  aria-current={pathname === item.href ? "page" : undefined}
                  className="flex items-baseline gap-4 py-4 font-heading text-[1.75rem] font-medium tracking-tight"
                >
                  <span className="type-mono w-6 text-xs text-brass">
                    {String(i).padStart(2, "0")}
                  </span>
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>

          <Link href="/book" onClick={close} className="btn btn-light mt-8 w-full">
            <span>Book a haul-out</span>
            <Arrow />
          </Link>

          <div className="mt-auto grid gap-1 pt-10 text-sm text-white/70">
            <a href={site.contact.phoneHref} className="type-mono text-white">
              {site.contact.phone}
            </a>
            <a href={`mailto:${site.contact.customerService}`}>{site.contact.customerService}</a>
            <p className="type-mono mt-3 text-xs text-white/65">{site.coordinates.display}</p>
          </div>
        </nav>
      </div>
    </header>
  );
}
