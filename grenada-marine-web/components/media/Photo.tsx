import Image from "next/image";
import { images, type ImageKey, type SiteImage } from "@/content/images";

type PhotoProps = {
  /** Key into the central image registry, or an explicit image object. */
  image: ImageKey | SiteImage;
  /** Responsive `sizes` hint; required because every photo fills its frame. */
  sizes: string;
  className?: string;
  imgClassName?: string;
  preload?: boolean;
  /** Override the registry alt text (use "" only for purely decorative use). */
  alt?: string;
  reveal?: boolean;
  quality?: 75 | 85;
};

/**
 * A photograph that fills its (sized) container with `object-fit: cover`,
 * using the focal point from the image registry.
 */
export function Photo({
  image,
  sizes,
  className = "",
  imgClassName = "",
  preload = false,
  alt,
  reveal = false,
  quality = 75,
}: PhotoProps) {
  const img = typeof image === "string" ? images[image] : image;
  return (
    <div
      className={`relative overflow-hidden bg-sand ${reveal ? "reveal-image" : ""} ${className}`}
    >
      <Image
        src={img.src}
        alt={alt ?? img.alt}
        fill
        sizes={sizes}
        preload={preload}
        loading={preload ? "eager" : "lazy"}
        fetchPriority={preload ? "high" : undefined}
        quality={quality}
        className={`object-cover ${imgClassName}`}
        style={{ objectPosition: img.focus ?? "50% 50%" }}
      />
    </div>
  );
}

export function PhotoCredit({
  image,
  className = "",
}: {
  image: ImageKey;
  className?: string;
}) {
  const img: SiteImage = images[image];
  const credit = img.credit;
  if (!credit) return null;
  return (
    <span className={`type-mono text-[0.6875rem] tracking-wide ${className}`}>
      Photo {credit}
    </span>
  );
}
