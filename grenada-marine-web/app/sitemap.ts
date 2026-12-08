import type { MetadataRoute } from "next";
import { services } from "@/content/services";
import { site } from "@/content/site";
import { vessels } from "@/content/vessels";

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = ["", "/services", "/facilities", "/rates", "/boats-for-sale", "/about", "/plan-your-visit", "/book", "/terms"];
  return [
    ...pages.map((p) => ({
      url: `${site.url}${p}`,
      changeFrequency: "monthly" as const,
      priority: p === "" ? 1 : 0.8,
    })),
    ...services.map((s) => ({
      url: `${site.url}/services/${s.slug}`,
      changeFrequency: "yearly" as const,
      priority: 0.7,
    })),
    ...vessels
      .filter((v) => v.status !== "sold")
      .map((v) => ({
        url: `${site.url}/boats-for-sale/${v.slug}`,
        lastModified: v.listedOn,
        changeFrequency: "weekly" as const,
        priority: 0.6,
      })),
  ];
}
