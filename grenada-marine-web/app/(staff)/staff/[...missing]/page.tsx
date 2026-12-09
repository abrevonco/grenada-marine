import { notFound } from "next/navigation";

/*
 * Catches every unknown /staff/* URL so it renders the staff not-found page
 * inside the staff shell, rather than the marketing site's 404.
 */
export const instant = false;

export function generateStaticParams() {
  return [{ missing: ["__none__"] }];
}

export default function StaffCatchAll() {
  notFound();
}
