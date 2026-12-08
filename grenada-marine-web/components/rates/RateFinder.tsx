"use client";

import { useId, useState } from "react";
import { rateCalc } from "@/content/rates";

type Hull = "mono" | "multi";

const usd = (n: number) =>
  n.toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2 });

function storageRate(length: number, hull: Hull, period: "short" | "long") {
  const band = rateCalc.storagePerFtDay[period].find((b) => length <= b.maxFt);
  return band ? band[hull] : null;
}

/**
 * Applies the published per-foot rates to a boat's chargeable length. It
 * deliberately stops short of totalling a stay: the office confirms how
 * long-stay rates, chocking and services combine for a given booking.
 */
export function RateFinder() {
  const id = useId();
  const [lengthInput, setLengthInput] = useState("42");
  const [hull, setHull] = useState<Hull>("mono");

  const length = Number(lengthInput);
  const valid = Number.isFinite(length) && length >= 10 && length <= 200;
  const haulBand = valid ? rateCalc.haulLaunch.find((b) => length <= b.maxFt) : undefined;

  const rows: { label: string; value: string; note?: string }[] = valid
    ? [
        {
          label: "Haul & launch",
          value: haulBand ? usd(haulBand.perFt * length) : "Contact the office",
          note: haulBand ? `${usd(haulBand.perFt)} / ft` : "Over 64 ft",
        },
        {
          label: "Pressure wash",
          value: usd(rateCalc.pressureWashPerFt * length),
          note: `${usd(rateCalc.pressureWashPerFt)} / ft`,
        },
        {
          label: "Chocking",
          value: usd(rateCalc.chockingPerFt[hull] * length),
          note: `${usd(rateCalc.chockingPerFt[hull])} / ft`,
        },
        {
          label: "Storage, first 120 days",
          value: `${usd((storageRate(length, hull, "short") ?? 0) * length)} / day`,
          note: `${usd(storageRate(length, hull, "short") ?? 0)} / ft / day`,
        },
        {
          label: "Storage, 121 days +",
          value: `${usd((storageRate(length, hull, "long") ?? 0) * length)} / day`,
          note: `${usd(storageRate(length, hull, "long") ?? 0)} / ft / day`,
        },
        {
          label: "Haul reservation deposit",
          value: usd(rateCalc.deposit[hull]),
          note: "Non-refundable",
        },
      ]
    : [];

  return (
    <div className="grid gap-10 bg-white p-6 sm:p-10 lg:grid-cols-12 lg:gap-12">
      <div className="lg:col-span-5">
        <h3 className="type-h3">Rate finder</h3>
        <p className="mt-3 text-[0.975rem] text-muted">
          Enter your chargeable length — overall, including bowsprit, davits and other
          non-removable appendages — to see which published rates apply.
        </p>

        <div className="mt-8 grid gap-6">
          <div>
            <label htmlFor={`${id}-loa`} className="field-label">
              Chargeable length (ft)
            </label>
            <input
              id={`${id}-loa`}
              type="number"
              inputMode="decimal"
              min={10}
              max={200}
              step={0.5}
              value={lengthInput}
              onChange={(e) => setLengthInput(e.target.value)}
              className="field-input type-mono max-w-[12rem] text-lg"
              aria-describedby={`${id}-loa-hint`}
              aria-invalid={!valid || undefined}
            />
            <p id={`${id}-loa-hint`} className={valid ? "field-hint" : "field-error"}>
              {valid ? "The yard measures every boat on hauling." : "Enter a length between 10 and 200 ft."}
            </p>
          </div>

          <fieldset>
            <legend className="field-label">Hull</legend>
            <div className="grid grid-cols-2 gap-3">
              {(
                [
                  ["mono", "Monohull"],
                  ["multi", "Multihull"],
                ] as const
              ).map(([value, label]) => (
                <label key={value} className="choice">
                  <input
                    type="radio"
                    name={`${id}-hull`}
                    value={value}
                    checked={hull === value}
                    onChange={() => setHull(value)}
                  />
                  <span className="font-heading font-semibold text-navy">{label}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <p className="text-sm text-muted">
            Maximum beam for the Travelift is {rateCalc.maxBeamFt} ft.
          </p>
        </div>
      </div>

      <div className="lg:col-span-7" aria-live="polite">
        {valid ? (
          <dl className="divide-y divide-line border-y border-line-strong">
            {rows.map((r) => (
              <div key={r.label} className="grid grid-cols-[1fr_auto] items-baseline gap-x-6 gap-y-1 py-4">
                <dt className="font-heading font-semibold text-navy">{r.label}</dt>
                <dd className="type-mono tabular text-right text-lg text-navy">{r.value}</dd>
                {r.note && (
                  <dd className="type-mono col-span-2 text-xs text-muted">{r.note}</dd>
                )}
              </div>
            ))}
          </dl>
        ) : (
          <p className="border-y border-line-strong py-8 text-muted">
            Enter a valid length to see the applicable rates.
          </p>
        )}
        <p className="mt-5 text-sm text-muted">
          Based on the published 2025 rates, in US dollars. Not a quotation: utilities, cradle
          charges, labour and materials are extra, and the office confirms the final figures
          when you book.
        </p>
      </div>
    </div>
  );
}
