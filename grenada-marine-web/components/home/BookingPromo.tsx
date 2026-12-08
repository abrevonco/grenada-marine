import { ButtonLink } from "@/components/ui/Button";

const steps = [
  {
    n: "1",
    title: "Tell us about your boat",
    text: "Dimensions, construction, insurance and the work you have in mind — only the questions that apply to your booking.",
  },
  {
    n: "2",
    title: "Choose your dates",
    text: "Haul and launch dates, storage type and any services you'd like while she's out of the water.",
  },
  {
    n: "3",
    title: "Review and sign",
    text: "Read the yard's Terms and Conditions in your browser and sign them there. No printing or scanning.",
  },
];

export function BookingPromo() {
  return (
    <section aria-labelledby="booking-title" className="on-dark bg-teal-ink text-white">
      <div className="container-page grid gap-12 py-section lg:grid-cols-12 lg:gap-8">
        <div className="lg:col-span-5">
          <p className="type-eyebrow text-white/85">Reservations</p>
          <h2 id="booking-title" className="type-h2 mt-5 !text-white">
            Book next season&apos;s haul-out from wherever you are.
          </h2>
          <p className="mt-6 max-w-md text-white/80">
            The reservation form and the yard agreement are now a single online booking. It works
            just as well on a phone as on a laptop.
          </p>
          <div className="mt-10 flex flex-col gap-3 sm:flex-row">
            <ButtonLink href="/book" variant="light">
              Start a booking
            </ButtonLink>
            <ButtonLink href="/rates" variant="ghost-light" arrow={false}>
              Check the rates first
            </ButtonLink>
          </div>
        </div>

        <ol className="grid gap-px self-end bg-white/20 lg:col-span-6 lg:col-start-7">
          {steps.map((s) => (
            <li key={s.n} className="grid grid-cols-[3rem_1fr] gap-4 bg-teal-ink py-6">
              <span className="font-heading text-4xl font-medium leading-none text-brass">{s.n}</span>
              <div>
                <h3 className="font-heading text-xl font-semibold !text-white">{s.title}</h3>
                <p className="mt-1.5 text-[0.975rem] text-white/75">{s.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
