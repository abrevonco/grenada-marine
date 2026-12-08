import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

type Variant = "primary" | "secondary" | "light" | "ghost-light";

export function Arrow({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 12"
      fill="none"
      className={`btn-arrow h-3 w-5 flex-none ${className}`}
    >
      <path d="M0 6h18M13 1l5 5-5 5" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

type ButtonLinkProps = Omit<ComponentProps<typeof Link>, "className"> & {
  variant?: Variant;
  children: ReactNode;
  className?: string;
  arrow?: boolean;
};

export function ButtonLink({
  variant = "primary",
  children,
  className = "",
  arrow = true,
  ...props
}: ButtonLinkProps) {
  return (
    <Link className={`btn btn-${variant} ${className}`} {...props}>
      <span>{children}</span>
      {arrow && <Arrow />}
    </Link>
  );
}

/** Plain anchor for tel:, mailto: and external destinations. */
export function ButtonAnchor({
  variant = "primary",
  children,
  className = "",
  arrow = false,
  ...props
}: Omit<ComponentProps<"a">, "className"> & {
  variant?: Variant;
  className?: string;
  arrow?: boolean;
}) {
  return (
    <a className={`btn btn-${variant} ${className}`} {...props}>
      <span>{children}</span>
      {arrow && <Arrow />}
    </a>
  );
}

export function Eyebrow({
  children,
  className = "",
  as: Tag = "p",
}: {
  children: ReactNode;
  className?: string;
  as?: "p" | "span" | "h2" | "div";
}) {
  return <Tag className={`type-eyebrow text-teal-ink ${className}`}>{children}</Tag>;
}
