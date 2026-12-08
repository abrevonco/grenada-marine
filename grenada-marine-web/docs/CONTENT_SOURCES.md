# Content sources & gaps

Every factual statement on the site traces to one of these sources. Nothing was
invented: no testimonials, certifications, awards, staff bios, guarantees, prices
or inventory.

## Sources

| # | Source | Used for |
|---|---|---|
| S1 | grenadamarine.com (WordPress, read Dec 2026) — Home, Services, Boats For Sale, Contact, Terms pages | Services list, equipment (70 t Travelift, 60 t stacker, 25 t Hostar, cradles, tie-downs, ~250 yachts, storage by type), amenities, 100 m dock, ~80 employees, family-owned, ten acres, "almost 20 years", coordinates, contacts, social links, yard process (haul → wash → chock → strap down), Laura's bar & beach, transport to St. George's / Grand Anse, manufacturer logo strip |
| S2 | "Grenada Marine / 12N Yard Services Rates — Effective January 1st, 2025" (`public/documents/`) | All rates, deposits, payment terms, max beam 31 ft, office hours, customs hours, on-site Island Water World, Turbulence Sail Loft, diesel |
| S3 | "Grenada Marine — Terms and Conditions" PDF (`public/documents/`) | Agreement text (verbatim), 30 days' notice, legal name "South Coast Holdings trading as Grenada Marine", mobile number, P.O. Box |
| S4 | "Boat Information & Reservation Form" PDF (on grenadamarine.com) | Booking fields: vessel, engine, generator, dinghy, keys/combination, firearms, works categories, "how did you hear" options, accuracy declaration |
| S5 | All At Sea, "Profile: Jason Fletcher, Grenada Marine" — allatsea.net (c. 2012–13) | Founder background, founded 1998 with George Radix, Stefan Fletcher, Patrick Brathwaite; first haul July 1999; insurers' hurricane exclusion zone; Hurricane Ivan 2004 (32 of 200 toppled, 25 rebuilt); project examples (Brazapi 50 transoms, Spronk catamarans, Awlgrip on Swans, Hinckleys, Catanas, Outremers, Sunseeker 64); dealerships incl. Volvo Penta, Raymarine, Yanmar, Mastervolt; both founder quotes |
| S6 | Noonsite, St. David's & Grenada Marine listings | Harbour sheltered by reefs and a peninsula on either side; ~45 minutes by road from St. George's |

## Content gaps — please supply or confirm

1. **Rates for 2026/2027.** Only the 2025 sheet is published. The Rates page says
   so and asks visitors to confirm. Replace `content/rates.ts` when issued.
2. **Battery-check rows** on the rate sheet were ambiguous in the PDF layout
   (`verify: true`, shown as "Confirm with office").
3. **Office hours conflict:** site header says Mon–Fri 8–4; rate sheet says
   Mon–Fri 8–5 with 12–1 lunch. The site shows the rate-sheet version.
4. **Testimonials:** none authorised. The homepage section is intentionally omitted.
   Public comments under the All At Sea article were *not* used.
5. **Boats for sale:** the current site lists no vessels. `content/vessels.ts` is
   empty; the pages show an honest empty state and an enquiry form.
6. **People:** no staff names or roles beyond the founder (S5). "Jason and Laura"
   is the caption implied by the official image file; Laura's role is not stated.
7. **History since ~2013** (equipment changes, dock, milestones).
8. **Manufacturer relationships:** S1 shows 13 logos without a label; S5 names four
   dealerships. The site uses the neutral "Manufacturers we work with". Confirm
   which are dealerships / authorised service.
9. **Approach & arrival:** VHF channel, depths, and pilotage notes were not
   published, so none are given — visitors are asked to call ahead.
10. **Certifications, insurance partners, awards:** none published; none shown.
11. **Terms version:** the January 2024 Terms PDF is presented as version `2024-01`.
