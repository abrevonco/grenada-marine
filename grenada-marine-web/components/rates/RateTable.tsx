import type { RateGroup, RateTable as RateTableData } from "@/content/rates";

function Table({ table, tone }: { table: RateTableData; tone: "light" | "white" }) {
  const cols = table.columns ?? [];
  const bg = tone === "white" ? "bg-white" : "bg-warm";
  return (
    <div className="overflow-x-auto">
      <table className={`w-full min-w-[20rem] border-collapse text-left text-[0.9375rem] ${bg}`}>
        {table.caption && (
          <caption className="type-eyebrow pb-3 text-left !text-[0.6875rem] text-muted">
            {table.caption}
          </caption>
        )}
        <thead className={cols.length ? "" : "sr-only"}>
          <tr className="border-b border-line-strong">
            <th scope="col" className="py-2.5 pr-4 font-heading text-sm font-semibold text-navy">
              Item
            </th>
            {cols.length ? (
              cols.map((c) => (
                <th
                  key={c}
                  scope="col"
                  className="py-2.5 pl-4 text-right font-heading text-sm font-semibold text-navy"
                >
                  {c}
                </th>
              ))
            ) : (
              <th scope="col" className="py-2.5 pl-4 text-right font-heading text-sm font-semibold text-navy">
                Rate (USD)
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, i) => (
            <tr key={`${row.item}-${i}`} className="border-b border-line align-top">
              <th scope="row" className="py-3 pr-4 font-normal">
                <span className="text-graphite">{row.item}</span>
                {row.note && <span className="block text-sm text-muted">{row.note}</span>}
                {row.verify && (
                  <span className="type-mono mt-1 block text-[0.6875rem] uppercase tracking-wider text-brass-ink">
                    Confirm with office
                  </span>
                )}
              </th>
              {Array.isArray(row.price) ? (
                row.price.map((p, j) => (
                  <td key={j} className="type-mono tabular whitespace-nowrap py-3 pl-4 text-right text-navy">
                    {p}
                  </td>
                ))
              ) : (
                <td
                  colSpan={Math.max(cols.length, 1)}
                  className="type-mono tabular py-3 pl-4 text-right text-navy"
                >
                  {row.price}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function RateGroupTables({
  group,
  tone = "light",
}: {
  group: RateGroup;
  tone?: "light" | "white";
}) {
  return (
    <div className="grid gap-10">
      {group.tables.map((t, i) => (
        <Table key={i} table={t} tone={tone} />
      ))}
      {group.footnotes && (
        <ul className="space-y-1.5 text-sm text-muted">
          {group.footnotes.map((f) => (
            <li key={f} className="flex gap-2">
              <span aria-hidden="true" className="text-brass-ink">
                *
              </span>
              {f}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
