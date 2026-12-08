import Link from "next/link";
import { Photo } from "@/components/media/Photo";
import { Arrow } from "@/components/ui/Button";

const capabilities = [
  {
    index: "01",
    title: "Haul & launch",
    text: "A 70-ton Marine Travelift with 31 ft of beam. Every boat is pressure-washed, moved to her spot, chocked on stands or in a cradle, and strapped to anchors in the ground.",
    href: "/services/haul-out-and-launching",
    cta: "Haul-out & launching",
  },
  {
    index: "02",
    title: "Store ashore",
    text: "Room for around 250 yachts, laid out by boat type, with one-piece steel cradles and tie-downs throughout. Caretaking and battery checks while you're away.",
    href: "/services/storage-and-hurricane-season",
    cta: "Storage & hurricane season",
  },
  {
    index: "03",
    title: "Repair & refit",
    text: "Mechanical, electrical, glass, paint, rigging, metal and wood — from a simple bottom job to a complete refit, scheduled and managed from haul to launch.",
    href: "/services",
    cta: "All marine services",
  },
];

export function Capabilities() {
  return (
    <section aria-labelledby="capabilities-title" className="on-dark mt-section bg-navy text-white">
      <div className="relative">
        <Photo
          image="storageSquall"
          reveal
          sizes="100vw"
          className="aspect-[4/3] w-full sm:aspect-[21/9] lg:aspect-[3/1]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent from-40% to-navy"
        />
        <div className="container-page absolute inset-x-0 bottom-0 pb-4 sm:pb-10">
          <h2 id="capabilities-title" className="type-h1 max-w-4xl !text-white">
            Haul. Store. Repair.
          </h2>
        </div>
      </div>

      <div className="container-page pb-section pt-10 sm:pt-14">
        <p className="type-lede max-w-2xl text-white/75">
          Three jobs the yard does every working day — whether your boat is in for a week or
          staying through the season.
        </p>

        <ol className="mt-14 grid gap-px bg-white/12 sm:mt-20 md:grid-cols-3">
          {capabilities.map((c) => (
            <li key={c.index} className="flex flex-col bg-navy pb-2 pt-8 md:px-8 md:first:pl-0 md:last:pr-0">
              <span className="type-mono text-sm text-brass">{c.index}</span>
              <h3 className="type-h3 mt-5 !text-white">{c.title}</h3>
              <p className="mt-4 flex-1 text-white/72 text-[1rem]">{c.text}</p>
              <Link
                href={c.href}
                className="group mt-8 inline-flex items-center gap-3 self-start font-heading text-[0.9375rem] font-semibold text-white"
              >
                <span className="link-underline">{c.cta}</span>
                <Arrow className="transition-transform group-hover:translate-x-1" />
              </Link>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
