/**
 * Facility information from grenadamarine.com (Services page) and the
 * "Other Services" panel of the 2025 rate sheet.
 */

export type Spec = { label: string; value: string; unit?: string };

export const liftingEquipment: Spec[] = [
  { label: "Marine Travelift", value: "70", unit: "tons" },
  { label: "Maximum beam", value: "31", unit: "ft" },
  { label: "Marine Travelift stacker", value: "60", unit: "tons" },
  { label: "Hostar stacker", value: "25", unit: "tons" },
];

export const yardFeatures: string[] = [
  "Storage for approximately 250 yachts",
  "Storage areas arranged by boat type",
  "One-piece steel cradles",
  "Tie-down anchors throughout the yard",
  "Ten acres of beachfront on St. David's Harbour",
];

export const waterfront: Spec[] = [
  { label: "Alongside dock with power and water", value: "100", unit: "m" },
];

export type OnSite = { name: string; kind: string; detail: string };

export const onSite: OnSite[] = [
  {
    name: "Laura's at Grenada Marine",
    kind: "Restaurant & bar",
    detail: "A beer, a snack or a proper meal, right on the beach.",
  },
  {
    name: "Island Water World",
    kind: "Chandlery",
    detail: "Parts and supplies without a trip into town.",
  },
  {
    name: "Turbulence Sail Loft",
    kind: "Sails & canvas",
    detail: "Sail repairs, canvas work and covers on site.",
  },
  {
    name: "Customs & Immigration",
    kind: "Clearance on site",
    detail: "Tuesdays and Thursdays, 8:00 am – 12:00 pm.",
  },
];

export const amenities: string[] = [
  "Diesel fuel",
  "Free Wi-Fi",
  "Showers and restrooms",
  "Laundry",
  "Transport to St. George's and Grand Anse",
  "A shallow, calm, white-sand beach — safe for children",
];
