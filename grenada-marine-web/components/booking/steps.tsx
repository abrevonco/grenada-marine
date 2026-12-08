"use client";

import Link from "next/link";
import {
  type BookingDraft,
  type Errors,
  constructionTypes,
  heardFromOptions,
  hullTypes,
  isHaul,
  serviceOptions,
  workCategories,
} from "@/lib/booking";
import {
  Advisory,
  CheckboxGroup,
  ChoiceGroup,
  FieldGroup,
  SelectField,
  StepHeading,
  TextArea,
  TextField,
} from "./fields";

type Section = "vessel" | "engine" | "customer" | "dates" | "extras";

export type StepProps = {
  draft: BookingDraft;
  errors: Errors;
  advisories: string[];
  set: (patch: Partial<BookingDraft>) => void;
  patch: <S extends Section>(section: S, values: Partial<BookingDraft[S]>) => void;
};

export function ServiceStep({ draft, errors, set }: StepProps) {
  return (
    <>
      <StepHeading
        title="What would you like to book?"
        lede="We'll only ask the questions that apply to your booking."
      />
      <div className="grid gap-10">
        <ChoiceGroup
          name="service"
          legend="Service"
          value={draft.service}
          choices={serviceOptions}
          error={errors.service}
          onChange={(service) => set({ service })}
        />

        {draft.service === "haul-storage" && (
          <ChoiceGroup
            name="storageType"
            legend="How should she be stored?"
            value={draft.storageType}
            error={errors.storageType}
            onChange={(storageType) => set({ storageType })}
            choices={[
              { value: "stands", title: "On stands", text: "Chocked on stands and strapped to ground anchors." },
              {
                value: "cradle",
                title: "In a steel cradle",
                text: "Minimum four months, 40 ft minimum charge; US$500 non-refundable cradle deposit.",
              },
            ]}
          />
        )}

        {draft.service && draft.service !== "dockage" && (
          <CheckboxGroup
            name="works"
            legend={draft.service === "haul-storage" ? "Any work while she's ashore?" : "What work is needed?"}
            hint={draft.service === "haul-storage" ? "Optional — leave blank for storage only." : undefined}
            values={draft.works}
            options={workCategories}
            error={errors.works}
            onChange={(works) => set({ works })}
          />
        )}

        {draft.works.length > 0 && (
          <TextArea
            name="workDescription"
            label="Describe the work"
            optional
            rows={4}
            value={draft.workDescription}
            onChange={(workDescription) => set({ workDescription })}
            placeholder="e.g. Antifoul and polish topsides; service the Yanmar 3JH; replace the forestay."
          />
        )}
      </div>
    </>
  );
}

export function VesselStep({ draft, errors, advisories, patch }: StepProps) {
  const v = draft.vessel;
  const haul = isHaul(draft.service);
  const up = (values: Partial<BookingDraft["vessel"]>) => patch("vessel", values);
  return (
    <>
      <StepHeading title="Tell us about your boat." lede="Dimensions help us plan the lift and the space ashore." />
      <div className="grid gap-10">
        <div className="grid gap-6 sm:grid-cols-2">
          <TextField name="vessel.name" label="Boat name" value={v.name} error={errors["vessel.name"]} onChange={(name) => up({ name })} />
          <SelectField name="vessel.hullType" label="Hull type" value={v.hullType} options={hullTypes} error={errors["vessel.hullType"]} onChange={(hullType) => up({ hullType })} />
          <TextField name="vessel.make" label="Builder / make" value={v.make} error={errors["vessel.make"]} onChange={(make) => up({ make })} />
          <TextField name="vessel.model" label="Model" optional value={v.model} onChange={(model) => up({ model })} />
          <TextField name="vessel.year" label="Year built" optional inputMode="numeric" value={v.year} error={errors["vessel.year"]} onChange={(year) => up({ year })} />
          <TextField name="vessel.color" label="Hull colour" optional value={v.color} onChange={(color) => up({ color })} />
        </div>

        <FieldGroup title="Dimensions">
          <TextField
            name="vessel.loaFt"
            label="Length overall"
            suffix="ft"
            inputMode="decimal"
            value={v.loaFt}
            error={errors["vessel.loaFt"]}
            hint="Include bowsprit, davits and other non-removable appendages."
            onChange={(loaFt) => up({ loaFt })}
          />
          <TextField name="vessel.beamFt" label="Beam" suffix="ft" inputMode="decimal" optional={!haul} value={v.beamFt} error={errors["vessel.beamFt"]} onChange={(beamFt) => up({ beamFt })} />
          <TextField name="vessel.draftFt" label="Draft" suffix="ft" inputMode="decimal" optional value={v.draftFt} onChange={(draftFt) => up({ draftFt })} />
          {haul && (
            <>
              <TextField name="vessel.displacementTons" label="Displacement" suffix="t" inputMode="decimal" optional value={v.displacementTons} onChange={(displacementTons) => up({ displacementTons })} />
              <TextField name="vessel.mastHeightFt" label="Mast height" suffix="ft" inputMode="decimal" optional value={v.mastHeightFt} onChange={(mastHeightFt) => up({ mastHeightFt })} />
              <TextField name="vessel.keelType" label="Keel type" optional placeholder="Fin, long keel, centreboard…" value={v.keelType} onChange={(keelType) => up({ keelType })} />
              <TextField name="vessel.rigType" label="Rig type" optional placeholder="Sloop, cutter, ketch…" value={v.rigType} onChange={(rigType) => up({ rigType })} />
              <SelectField name="vessel.construction" label="Construction" optional value={v.construction} options={constructionTypes} onChange={(construction) => up({ construction })} />
            </>
          )}
        </FieldGroup>

        {advisories.length > 0 && (
          <div className="grid gap-3" aria-live="polite">
            {advisories.map((a) => (
              <Advisory key={a}>{a}</Advisory>
            ))}
          </div>
        )}

        <FieldGroup title="Registration & insurance">
          <TextField name="vessel.registration" label="Port of registration & number" optional value={v.registration} onChange={(registration) => up({ registration })} />
          <TextField name="vessel.hullId" label="Hull ID number" optional value={v.hullId} onChange={(hullId) => up({ hullId })} />
          <TextField
            name="vessel.insurer"
            label="Insurance company"
            optional={!haul}
            value={v.insurer}
            error={errors["vessel.insurer"]}
            hint={haul ? "Hull and liability cover is required while the boat is ashore." : undefined}
            onChange={(insurer) => up({ insurer })}
          />
          <TextField name="vessel.policyNumber" label="Policy number" optional={!haul} value={v.policyNumber} error={errors["vessel.policyNumber"]} onChange={(policyNumber) => up({ policyNumber })} />
        </FieldGroup>

        {(haul || draft.service === "estimate") && (
          <details className="group border-t hairline pt-8">
            <summary className="flex cursor-pointer list-none items-center justify-between font-heading font-semibold text-navy">
              Engine details <span className="font-normal text-muted">(optional)</span>
              <span aria-hidden="true" className="type-mono text-lg text-muted group-open:rotate-45">+</span>
            </summary>
            <div className="mt-6 grid gap-6 sm:grid-cols-2">
              <TextField name="engine.make" label="Manufacturer" optional value={draft.engine.make} onChange={(make) => patch("engine", { make })} />
              <TextField name="engine.model" label="Model" optional value={draft.engine.model} onChange={(model) => patch("engine", { model })} />
              <TextField name="engine.year" label="Year" optional inputMode="numeric" value={draft.engine.year} onChange={(year) => patch("engine", { year })} />
              <TextField name="engine.serial" label="Serial number" optional value={draft.engine.serial} onChange={(serial) => patch("engine", { serial })} />
              <TextField name="engine.fuel" label="Fuel" optional placeholder="Diesel, gasoline…" value={draft.engine.fuel} onChange={(fuel) => patch("engine", { fuel })} />
            </div>
          </details>
        )}
      </div>
    </>
  );
}

export function CustomerStep({ draft, errors, patch }: StepProps) {
  const c = draft.customer;
  const up = (values: Partial<BookingDraft["customer"]>) => patch("customer", values);
  return (
    <>
      <StepHeading title="Your details." lede="So we can confirm the booking and reach you about the boat." />
      <div className="grid gap-10">
        <div className="grid gap-6 sm:grid-cols-2">
          <TextField name="customer.firstName" label="First name" autoComplete="given-name" value={c.firstName} error={errors["customer.firstName"]} onChange={(firstName) => up({ firstName })} />
          <TextField name="customer.lastName" label="Family name" autoComplete="family-name" value={c.lastName} error={errors["customer.lastName"]} onChange={(lastName) => up({ lastName })} />
          <TextField name="customer.email" label="Email" type="email" inputMode="email" autoComplete="email" value={c.email} error={errors["customer.email"]} onChange={(email) => up({ email })} />
          <TextField name="customer.phone" label="Mobile phone" type="tel" autoComplete="tel" placeholder="+1 473 …" value={c.phone} error={errors["customer.phone"]} onChange={(phone) => up({ phone })} />
          <TextField name="customer.country" label="Country" autoComplete="country-name" value={c.country} error={errors["customer.country"]} onChange={(country) => up({ country })} />
          <TextField name="customer.address" label="Billing address" optional autoComplete="street-address" value={c.address} onChange={(address) => up({ address })} />
        </div>

        <ChoiceGroup
          name="customer.role"
          legend="Your relationship to the boat"
          value={c.role}
          error={errors["customer.role"]}
          columns={3}
          onChange={(role) => up({ role })}
          choices={[
            { value: "owner", title: "Owner" },
            { value: "captain", title: "Captain / crew" },
            { value: "agent", title: "Authorised agent" },
          ]}
        />

        {c.role && c.role !== "owner" && (
          <TextField
            name="customer.ownerName"
            label="Owner's name"
            value={c.ownerName}
            error={errors["customer.ownerName"]}
            hint="You'll sign the agreement as the owner's authorised agent."
            onChange={(ownerName) => up({ ownerName })}
          />
        )}

        <ChoiceGroup
          name="customer.returning"
          legend="Have you been to Grenada Marine before?"
          value={c.returning}
          columns={2}
          onChange={(returning) => up({ returning })}
          choices={[
            { value: "yes", title: "Yes, returning client" },
            { value: "no", title: "No, first time" },
          ]}
        />
      </div>
    </>
  );
}

export function DatesStep({ draft, errors, advisories, patch }: StepProps) {
  const t = draft.dates;
  const up = (values: Partial<BookingDraft["dates"]>) => patch("dates", values);
  const haul = isHaul(draft.service);
  return (
    <>
      <StepHeading
        title="When are you planning to come?"
        lede={
          haul
            ? "Please give us at least 30 days' notice. Hauls and launches run Monday to Friday."
            : "Approximate dates are fine — the office will confirm availability."
        }
      />
      <div className="grid gap-10">
        <div className="grid gap-6 sm:grid-cols-2">
          {haul && (
            <>
              <TextField name="dates.haulDate" label="Haul-out date" type="date" value={t.haulDate} error={errors["dates.haulDate"]} onChange={(haulDate) => up({ haulDate })} />
              <TextField
                name="dates.launchDate"
                label={draft.service === "haul-work" ? "Target launch date" : "Launch date"}
                type="date"
                optional={draft.service === "haul-storage"}
                hint={draft.service === "haul-storage" ? "If you know it — you can confirm later." : undefined}
                value={t.launchDate}
                error={errors["dates.launchDate"]}
                onChange={(launchDate) => up({ launchDate })}
              />
            </>
          )}
          {draft.service === "dockage" && (
            <>
              <TextField name="dates.arrivalDate" label="Arrival date" type="date" value={t.arrivalDate} error={errors["dates.arrivalDate"]} onChange={(arrivalDate) => up({ arrivalDate })} />
              <TextField name="dates.nights" label="Number of nights" inputMode="numeric" value={t.nights} error={errors["dates.nights"]} onChange={(nights) => up({ nights })} />
            </>
          )}
          {draft.service === "estimate" && (
            <TextField
              name="dates.arrivalDate"
              label="When would you like the work done?"
              type="month"
              optional
              value={t.arrivalDate}
              onChange={(arrivalDate) => up({ arrivalDate })}
            />
          )}
          <TextField name="dates.portOfEntry" label="Port of entry into Grenada" optional value={t.portOfEntry} onChange={(portOfEntry) => up({ portOfEntry })} />
        </div>

        <label className="choice max-w-xl">
          <input type="checkbox" checked={t.flexible} onChange={(e) => up({ flexible: e.target.checked })} />
          <span>
            <span className="block font-heading font-semibold text-navy">My dates are flexible</span>
            <span className="mt-1 block text-sm text-muted">Helps us fit you into the schedule.</span>
          </span>
        </label>

        {advisories.length > 0 && (
          <div className="grid gap-3" aria-live="polite">
            {advisories.map((a) => (
              <Advisory key={a}>{a}</Advisory>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

export function ExtrasStep({ draft, errors, patch }: StepProps) {
  const x = draft.extras;
  const up = (values: Partial<BookingDraft["extras"]>) => patch("extras", values);
  const haul = isHaul(draft.service);
  return (
    <>
      <StepHeading title="Anything else we should know?" />
      <div className="grid gap-10">
        {haul && (
          <>
            <ChoiceGroup
              name="extras.keys"
              legend="For security, every boat in the yard leaves access with the office"
              hint="Used only in an emergency or natural disaster, or to carry out work on your list."
              value={x.keys}
              error={errors["extras.keys"]}
              onChange={(keys) => up({ keys })}
              choices={[
                { value: "key", title: "I'll leave a key" },
                { value: "combination", title: "I'll leave a combination" },
              ]}
            />
            <ChoiceGroup
              name="extras.firearms"
              legend="Are you carrying firearms on board?"
              value={x.firearms}
              error={errors["extras.firearms"]}
              onChange={(firearms) => up({ firearms })}
              choices={[
                { value: "no", title: "No" },
                { value: "yes", title: "Yes" },
              ]}
            />
          </>
        )}

        {draft.service !== "estimate" && (
          <div className="grid gap-6">
            <label className="choice max-w-xl">
              <input type="checkbox" checked={x.liveaboard} onChange={(e) => up({ liveaboard: e.target.checked })} />
              <span>
                <span className="block font-heading font-semibold text-navy">We&apos;ll be living aboard</span>
                <span className="mt-1 block text-sm text-muted">A daily liveaboard rate applies per person.</span>
              </span>
            </label>
            {x.liveaboard && (
              <div className="grid gap-6 sm:grid-cols-2">
                <TextField name="extras.liveaboardPeople" label="How many people?" inputMode="numeric" value={x.liveaboardPeople} error={errors["extras.liveaboardPeople"]} onChange={(liveaboardPeople) => up({ liveaboardPeople })} />
                <SelectField
                  name="extras.power"
                  label="Shore power"
                  value={x.power === "none" ? "" : x.power === "regular" ? "Regular (under 5 kWh/day)" : "Heavy load (air-con or dehumidifier)"}
                  options={["Regular (under 5 kWh/day)", "Heavy load (air-con or dehumidifier)"] as const}
                  placeholder="Not needed"
                  optional
                  onChange={(v) => up({ power: v === "" ? "none" : v.startsWith("Regular") ? "regular" : "heavy" })}
                />
              </div>
            )}
          </div>
        )}

        {haul && (
          <FieldGroup title="Dinghy & outboard">
            <TextField name="extras.dinghy" label="Dinghy name, type & registration" optional value={x.dinghy} onChange={(dinghy) => up({ dinghy })} />
            <TextField name="extras.outboard" label="Outboard make, HP & serial" optional value={x.outboard} onChange={(outboard) => up({ outboard })} />
            <p className="text-sm text-muted sm:col-span-2">
              Dinghies and outboards must be labelled with the boat&apos;s name.
            </p>
          </FieldGroup>
        )}

        <TextArea name="extras.comments" label="Comments or questions" optional value={x.comments} onChange={(comments) => up({ comments })} />

        <SelectField
          name="extras.heardFrom"
          label="How did you hear about us?"
          optional
          value={x.heardFrom as (typeof heardFromOptions)[number] | ""}
          options={heardFromOptions}
          onChange={(heardFrom) => up({ heardFrom })}
        />

        <p className="text-sm text-muted">
          Check the <Link href="/rates" className="text-link" target="_blank">published rates</Link> for storage, utilities and labour.
        </p>
      </div>
    </>
  );
}
