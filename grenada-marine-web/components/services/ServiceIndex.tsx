"use client";

import Link from "next/link";
import { useState } from "react";
import { Photo } from "@/components/media/Photo";
import { Arrow } from "@/components/ui/Button";
import type { ImageKey } from "@/content/images";

export type ServiceIndexItem = {
  slug: string;
  index: string;
  name: string;
  summary: string;
  image?: ImageKey;
  items: string[];
};

/**
 * Editorial index of service categories. On large screens, hovering or
 * focusing a row swaps the preview panel; on small screens the list stands
 * on its own.
 */
export function ServiceIndex({ services }: { services: ServiceIndexItem[] }) {
  const [active, setActive] = useState(0);
  const current = services[active];

  return (
    <div className="grid gap-12 lg:grid-cols-12 lg:gap-10">
      <ol className="border-t hairline lg:col-span-7">
        {services.map((s, i) => {
          const isActive = i === active;
          return (
            <li key={s.slug} className="border-b hairline">
              <Link
                href={`/services/${s.slug}`}
                onMouseEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                className="group grid grid-cols-[2.5rem_1fr_auto] items-baseline gap-x-4 py-6 sm:grid-cols-[3.5rem_1fr_auto] sm:py-7"
              >
                <span
                  className={`type-mono text-sm transition-colors ${
                    isActive ? "text-brass-ink" : "text-muted"
                  }`}
                >
                  {s.index}
                </span>
                <span>
                  <span
                    className={`block font-heading text-[1.5rem] font-medium leading-tight tracking-tight transition-colors sm:text-[2rem] ${
                      isActive ? "text-navy" : "text-navy/70 lg:text-navy/55"
                    } group-hover:text-navy`}
                  >
                    {s.name}
                  </span>
                  <span className="mt-2 block max-w-lg text-[0.975rem] text-muted lg:hidden">
                    {s.summary}
                  </span>
                </span>
                <Arrow
                  className={`self-center text-navy transition-all duration-300 ${
                    isActive ? "lg:translate-x-0 lg:opacity-100" : "lg:-translate-x-2 lg:opacity-0"
                  }`}
                />
              </Link>
            </li>
          );
        })}
      </ol>

      <div aria-hidden="true" className="hidden lg:col-span-5 lg:block">
        <div className="sticky top-[calc(var(--header-height)+2rem)]">
          <div className="relative aspect-[4/5] overflow-hidden bg-navy">
            {services.map((s, i) => (
              <div
                key={s.slug}
                className={`absolute inset-0 transition-opacity duration-500 ${
                  i === active ? "opacity-100" : "opacity-0"
                }`}
              >
                {s.image ? (
                  <Photo image={s.image} alt="" sizes="40vw" className="h-full w-full" />
                ) : (
                  <div className="flex h-full flex-col justify-between p-8 text-white">
                    <span className="font-heading text-[9rem] font-medium leading-none tracking-tighter text-white/10">
                      {s.index}
                    </span>
                    <ul className="type-mono space-y-2 text-sm text-white/80">
                      {s.items.map((item) => (
                        <li key={item} className="flex gap-3">
                          <span className="text-brass">—</span>
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ))}
          </div>
          <p className="mt-5 max-w-md text-[1rem] text-graphite/85">{current.summary}</p>
        </div>
      </div>
    </div>
  );
}
