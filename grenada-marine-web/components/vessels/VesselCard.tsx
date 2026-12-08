import Image from "next/image";
import Link from "next/link";
import type { Vessel } from "@/content/vessels";

export function formatPrice(v: Vessel): string {
  if (!v.priceUSD) return "Price on application";
  return v.priceUSD.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  });
}

export function VesselCard({ vessel }: { vessel: Vessel }) {
  const photo = vessel.photos[0];
  return (
    <article className="group relative flex flex-col">
      <div className="img-hover relative aspect-[4/3] overflow-hidden bg-sand">
        {photo && (
          <Image
            src={photo.src}
            alt={photo.alt}
            fill
            sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
            className="object-cover"
            style={{ objectPosition: photo.focus ?? "50% 50%" }}
          />
        )}
        {vessel.status === "under-offer" && (
          <span className="type-eyebrow absolute left-3 top-3 bg-navy px-2.5 py-1.5 !text-[0.625rem] text-white">
            Under offer
          </span>
        )}
      </div>
      <div className="mt-4 flex items-baseline justify-between gap-4">
        <h3 className="font-heading text-xl font-semibold text-navy">
          <Link href={`/boats-for-sale/${vessel.slug}`} className="after:absolute after:inset-0">
            {vessel.name}
          </Link>
        </h3>
        <p className="type-mono whitespace-nowrap text-navy">{formatPrice(vessel)}</p>
      </div>
      <p className="mt-1 text-[0.9375rem] text-muted">
        {[vessel.year, vessel.make, vessel.model].filter(Boolean).join(" ")}
      </p>
      <dl className="type-mono mt-3 flex gap-5 border-t hairline pt-3 text-xs text-graphite">
        <div className="flex gap-1.5">
          <dt className="text-muted">LOA</dt>
          <dd>{vessel.lengthFt} ft</dd>
        </div>
        <div className="flex gap-1.5">
          <dt className="text-muted">Type</dt>
          <dd>{vessel.type}</dd>
        </div>
        <div className="flex gap-1.5">
          <dt className="text-muted">Lying</dt>
          <dd>{vessel.location}</dd>
        </div>
      </dl>
    </article>
  );
}
