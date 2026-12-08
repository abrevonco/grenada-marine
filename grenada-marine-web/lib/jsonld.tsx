import { site } from "@/content/site";

type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Renders schema.org structured data. Content is our own static data. */
export function JsonLd({ data }: { data: { [key: string]: JsonValue } }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}

export const organizationJsonLd = {
  "@context": "https://schema.org",
  "@type": "LocalBusiness",
  "@id": `${site.url}/#business`,
  name: site.name,
  legalName: "South Coast Holdings",
  description: site.description,
  url: site.url,
  telephone: site.contact.phone,
  email: site.contact.info,
  foundingDate: "1998",
  image: `${site.url}/images/yard/yard-aerial.webp`,
  address: {
    "@type": "PostalAddress",
    streetAddress: site.address.street,
    addressLocality: "St. David's",
    addressCountry: "GD",
  },
  geo: {
    "@type": "GeoCoordinates",
    latitude: site.coordinates.lat,
    longitude: site.coordinates.lng,
  },
  openingHours: [...site.officeHours.schema],
  sameAs: [site.social.facebook, site.social.instagram],
} satisfies { [key: string]: JsonValue };
