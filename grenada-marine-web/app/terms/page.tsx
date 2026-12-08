import type { Metadata } from "next";
import { AgreementDocument } from "@/components/agreements/AgreementDocument";
import { ButtonLink, Eyebrow } from "@/components/ui/Button";
import { termsAndConditions as terms } from "@/content/agreements";

export const metadata: Metadata = {
  title: "Terms and Conditions",
  description:
    "The Grenada Marine boatyard Terms and Conditions covering hauling and launching, services, accounts, storage, liability and yard safety.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <div className="container-page grid gap-12 pb-section pt-12 lg:grid-cols-12 lg:gap-8 lg:pt-20">
      <aside className="lg:col-span-4">
        <div className="lg:sticky lg:top-[calc(var(--header-height)+2rem)]">
          <Eyebrow>Yard agreement</Eyebrow>
          <h1 className="type-h1 mt-6">{terms.title}</h1>
          <p className="mt-6 text-[1.0625rem]">
            Every boat in the yard needs a signed copy of these terms. You can now read and sign
            them online as part of your booking.
          </p>
          <dl className="type-mono mt-8 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-xs text-muted">
            <dt>Version</dt>
            <dd className="text-navy">{terms.version}</dd>
            <dt>Published</dt>
            <dd className="text-navy">{terms.effective}</dd>
          </dl>
          <div className="mt-10 flex flex-col gap-3">
            <ButtonLink href="/book">Book and sign online</ButtonLink>
            <a href="/documents/grenada-marine-terms-of-service.pdf" className="text-link text-sm" download>
              Download the PDF (195 KB)
            </a>
          </div>
        </div>
      </aside>
      <article className="max-w-3xl lg:col-span-7 lg:col-start-6">
        <AgreementDocument agreement={terms} />
      </article>
    </div>
  );
}
