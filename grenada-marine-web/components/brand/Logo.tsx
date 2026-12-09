import Link from "next/link";

/**
 * Brand lock-up. The mark is the official Grenada Marine symbol
 * (public/brand/logo-mark.png) rendered through a CSS mask so it can take
 * the surrounding text colour. The wordmark is set in the site typeface
 * pending a vector version of the official logotype (see docs/ASSETS.md).
 */
export function LogoMark({ className = "" }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block aspect-[957/1529] bg-current ${className}`}
      style={{
        maskImage: "url(/brand/logo-mark.png)",
        WebkitMaskImage: "url(/brand/logo-mark.png)",
        maskSize: "contain",
        WebkitMaskSize: "contain",
        maskRepeat: "no-repeat",
        WebkitMaskRepeat: "no-repeat",
        maskPosition: "center",
        WebkitMaskPosition: "center",
      }}
    />
  );
}

export function Logo({
  tone = "dark",
  showTagline = true,
  href = "/",
}: {
  tone?: "dark" | "light";
  showTagline?: boolean;
  href?: string;
}) {
  const color = tone === "dark" ? "text-navy" : "text-white";
  return (
    <Link
      href={href}
      className={`group inline-flex items-center gap-3 ${color}`}
    >
      <LogoMark className="h-10 text-teal transition-colors group-hover:text-brass" />
      <span className="flex flex-col leading-none">
        <span className="font-heading text-[1.0625rem] font-bold uppercase tracking-[0.08em]">
          Grenada Marine
        </span>
        {showTagline && (
          <span
            className={`type-eyebrow mt-1.5 !text-[0.625rem] !tracking-[0.18em] ${
              tone === "dark" ? "text-muted" : "text-white/60"
            }`}
          >
            Boatyard · Marina · Restaurant
          </span>
        )}
      </span>
    </Link>
  );
}
