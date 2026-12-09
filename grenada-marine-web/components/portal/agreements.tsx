import { formatDay, formatTime, statusMeta, type AgreementEvent, type AgreementStatus } from "@/lib/sample-agreements";

export function StatusBadge({ status }: { status: AgreementStatus }) {
  return (
    <span className={`inline-block whitespace-nowrap px-2.5 py-1 text-xs font-semibold ${statusMeta[status].badge}`}>
      {statusMeta[status].label}
    </span>
  );
}

const dot: Record<AgreementEvent["kind"], string> = {
  created: "bg-sand border-line-strong",
  sent: "bg-white border-line-strong",
  reminder: "bg-white border-line-strong",
  viewed: "bg-white border-teal",
  signed: "bg-teal border-teal",
  countersigned: "bg-navy border-navy",
  emailed: "bg-white border-line-strong",
  filed: "bg-navy border-navy",
  expired: "bg-white border-brass",
};

/** What happened, in order: one line each, with who did it and when. */
export function Timeline({ events }: { events: AgreementEvent[] }) {
  return (
    <ol className="relative">
      {events.map((e, i) => {
        const day = formatDay(e.at);
        const showDay = i === 0 || formatDay(events[i - 1].at) !== day;
        return (
          <li key={`${e.at}-${e.kind}`} className="relative pb-6 pl-8 last:pb-0">
            {i < events.length - 1 && <span aria-hidden="true" className="absolute bottom-0 left-[0.4375rem] top-3 w-px bg-line-strong" />}
            <span aria-hidden="true" className={`absolute left-0 top-1.5 h-3.5 w-3.5 rounded-full border-2 ${dot[e.kind]}`} />
            {showDay && <p className="type-eyebrow mb-1 !text-[0.6875rem] text-muted">{day}</p>}
            <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6">
              <p className="font-heading font-semibold text-navy">{e.title}</p>
              <p className="type-mono flex-none text-xs text-muted">
                {formatTime(e.at)} · {e.actor}
              </p>
            </div>
            {e.detail && <p className="mt-0.5 text-sm text-muted">{e.detail}</p>}
          </li>
        );
      })}
    </ol>
  );
}
