/**
 * Company history. Sources:
 *  - grenadamarine.com (About section on the homepage)
 *  - "Profile: Jason Fletcher, Grenada Marine", All At Sea Caribbean
 *    (https://www.allatsea.net/profile-jason-fletcher-grenada-marine/)
 *
 * CONTENT GAP: the All At Sea profile dates from around 2012–13. Events
 * since then (new equipment, the dock, staff milestones) should be supplied
 * by the business before this timeline is extended.
 */

export type Milestone = { year: string; title: string; text: string };

export const milestones: Milestone[] = [
  {
    year: "1998",
    title: "A boatyard in the bush",
    text: "Jason Fletcher, with George Radix, Stefan Fletcher and Patrick Brathwaite, starts building Grenada Marine on a ten-acre parcel in St. David's Harbour.",
  },
  {
    year: "1999",
    title: "The first haul",
    text: "In July, almost a year after work began, the yard hauls its first boat.",
  },
  {
    year: "2004",
    title: "Hurricane Ivan",
    text: "Ivan topples 32 of the 200 boats in storage. The team rebuilds 25 of them to the satisfaction of owners, insurers and, in some cases, manufacturers.",
  },
  {
    year: "Today",
    title: "Around 80 people",
    text: "A family-owned yard with storage for around 250 yachts — and many of the people who were here at the start.",
  },
];

export const founderQuote = {
  text: "One of our principles is that we stand behind our work; if a client is not happy we do what it takes to solve the problem and remedy the situation.",
  name: "Jason Fletcher",
  role: "Founder and Managing Director",
  source: "All At Sea",
} as const;
