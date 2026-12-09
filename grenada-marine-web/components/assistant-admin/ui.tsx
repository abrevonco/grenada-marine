import type { ReactNode } from "react";

export function Panel({ title, intro, actions, children }: { title: string; intro?: ReactNode; actions?: ReactNode; children: ReactNode }) {
  return (
    <section>
      <div className="flex flex-col justify-between gap-4 border-b border-line pb-5 md:flex-row md:items-end">
        <div>
          <h2 className="type-h3">{title}</h2>
          {intro && <p className="mt-2 max-w-2xl text-[0.9375rem] text-muted">{intro}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
      <div className="mt-6">{children}</div>
    </section>
  );
}

export function Notice({ tone = "info", children }: { tone?: "info" | "error" | "success"; children: ReactNode }) {
  const styles = {
    info: "border-line-strong bg-white text-graphite",
    error: "border-[#a32d1f] bg-white text-[#a32d1f]",
    success: "border-teal bg-mist text-teal-ink",
  }[tone];
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`border-l-2 px-4 py-3 text-[0.9375rem] ${styles}`}>
      {children}
    </div>
  );
}

const badgeStyles: Record<string, string> = {
  published: "bg-mist text-teal-ink",
  draft: "bg-sand text-graphite",
  archived: "bg-white text-muted border border-line-strong",
  indexed: "bg-mist text-teal-ink",
  pending: "bg-[#fbf4e6] text-brass-ink",
  failed: "bg-[#fbe9e6] text-[#a32d1f]",
  ready: "bg-mist text-teal-ink",
  processing: "bg-[#fbf4e6] text-brass-ink",
  open: "bg-[#fbf4e6] text-brass-ink",
  resolved: "bg-mist text-teal-ink",
  dismissed: "bg-white text-muted border border-line-strong",
  high: "bg-mist text-teal-ink",
  medium: "bg-[#fbf4e6] text-brass-ink",
  none: "bg-[#fbe9e6] text-[#a32d1f]",
};

export function Badge({ value, label }: { value: string; label?: string }) {
  return (
    <span className={`inline-block px-2 py-0.5 font-mono text-[0.6875rem] tracking-wide uppercase ${badgeStyles[value] ?? "bg-sand text-graphite"}`}>
      {label ?? value}
    </span>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="field-hint block">{hint}</span>}
    </label>
  );
}

export const smallBtn = "btn !min-h-0 !px-3 !py-2 !text-sm";
