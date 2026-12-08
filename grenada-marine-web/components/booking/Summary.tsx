import { type BookingDraft, type StepId, isHaul, serviceOptions } from "@/lib/booking";

type Row = [label: string, value: string | undefined];

const fmtDate = (iso: string) =>
  iso
    ? new Date(`${iso.length === 7 ? `${iso}-01` : iso}T12:00:00`).toLocaleDateString("en-GB", {
        day: iso.length === 7 ? undefined : "numeric",
        month: "long",
        year: "numeric",
      })
    : "";

export function summarySections(d: BookingDraft): { step: StepId; title: string; rows: Row[] }[] {
  const service = serviceOptions.find((s) => s.value === d.service)?.title ?? "";
  const haul = isHaul(d.service);
  const v = d.vessel;
  const c = d.customer;
  const x = d.extras;
  const unit = (n: string, u: string) => (n ? `${n} ${u}` : "");

  return [
    {
      step: "service",
      title: "Service",
      rows: [
        ["Service", service],
        ["Storage", d.storageType === "cradle" ? "Steel cradle" : d.storageType === "stands" ? "On stands" : ""],
        ["Work", d.works.join(", ")],
        ["Description", d.workDescription],
      ],
    },
    {
      step: "vessel",
      title: "Vessel",
      rows: [
        ["Name", v.name],
        ["Boat", [v.year, v.make, v.model].filter(Boolean).join(" ")],
        ["Hull", [v.hullType, v.construction, v.color].filter(Boolean).join(", ")],
        ["LOA / beam / draft", [unit(v.loaFt, "ft"), unit(v.beamFt, "ft"), unit(v.draftFt, "ft")].filter(Boolean).join(" / ")],
        ["Displacement", unit(v.displacementTons, "t")],
        ["Mast height", unit(v.mastHeightFt, "ft")],
        ["Keel / rig", [v.keelType, v.rigType].filter(Boolean).join(" / ")],
        ["Registration", v.registration],
        ["Hull ID", v.hullId],
        ["Insurance", [v.insurer, v.policyNumber].filter(Boolean).join(" — ")],
        ["Engine", [d.engine.make, d.engine.model, d.engine.year, d.engine.serial && `s/n ${d.engine.serial}`, d.engine.fuel].filter(Boolean).join(", ")],
      ],
    },
    {
      step: "customer",
      title: "Your details",
      rows: [
        ["Name", `${c.firstName} ${c.lastName}`.trim()],
        ["Email", c.email],
        ["Phone", c.phone],
        ["Country", c.country],
        ["Address", c.address],
        ["Role", c.role === "owner" ? "Owner" : c.role === "captain" ? `Captain / crew for ${c.ownerName}` : c.role === "agent" ? `Authorised agent for ${c.ownerName}` : ""],
        ["Returning client", c.returning === "yes" ? "Yes" : c.returning === "no" ? "No" : ""],
      ],
    },
    {
      step: "dates",
      title: "Dates",
      rows: [
        ["Haul-out", haul ? fmtDate(d.dates.haulDate) : ""],
        ["Launch", haul ? fmtDate(d.dates.launchDate) : ""],
        [d.service === "estimate" ? "Preferred timing" : "Arrival", haul ? "" : fmtDate(d.dates.arrivalDate)],
        ["Nights", d.service === "dockage" ? d.dates.nights : ""],
        ["Flexible", d.dates.flexible ? "Yes" : ""],
        ["Port of entry", d.dates.portOfEntry],
      ],
    },
    {
      step: "extras",
      title: "Requirements",
      rows: [
        ["Access", x.keys === "key" ? "Key left with office" : x.keys === "combination" ? "Combination left with office" : ""],
        ["Firearms on board", x.firearms === "yes" ? "Yes" : x.firearms === "no" ? "No" : ""],
        ["Liveaboard", x.liveaboard ? `${x.liveaboardPeople} ${x.liveaboardPeople === "1" ? "person" : "people"}` : ""],
        ["Shore power", x.liveaboard && x.power !== "none" ? (x.power === "regular" ? "Regular" : "Heavy load") : ""],
        ["Dinghy", x.dinghy],
        ["Outboard", x.outboard],
        ["Comments", x.comments],
        ["Heard about us", x.heardFrom],
      ],
    },
  ];
}

export function Summary({
  draft,
  onEdit,
}: {
  draft: BookingDraft;
  onEdit?: (step: StepId) => void;
}) {
  return (
    <div className="grid gap-10">
      {summarySections(draft).map((section) => {
        const rows = section.rows.filter(([, v]) => Boolean(v && v.trim()));
        if (rows.length === 0) return null;
        return (
          <section key={section.step} aria-label={section.title} className="break-inside-avoid">
            <div className="flex items-baseline justify-between border-b border-line-strong pb-2">
              <h3 className="type-eyebrow text-navy">{section.title}</h3>
              {onEdit && (
                <button
                  type="button"
                  onClick={() => onEdit(section.step)}
                  className="text-link no-print text-sm"
                  aria-label={`Edit ${section.title.toLowerCase()}`}
                >
                  Edit
                </button>
              )}
            </div>
            <dl className="divide-y divide-line">
              {rows.map(([label, value]) => (
                <div key={label} className="grid gap-1 py-3 sm:grid-cols-[12rem_1fr] sm:gap-6">
                  <dt className="text-sm text-muted">{label}</dt>
                  <dd className="whitespace-pre-line text-[0.9375rem] text-graphite">{value}</dd>
                </div>
              ))}
            </dl>
          </section>
        );
      })}
    </div>
  );
}
