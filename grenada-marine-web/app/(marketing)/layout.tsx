import { AssistantWidget } from "@/components/assistant/AssistantWidget";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { site } from "@/content/site";
import { assistantWidgetEnabled } from "@/lib/chatbot/engine";
import { JsonLd, organizationJsonLd } from "@/lib/jsonld";

/** The public marketing site: header, footer and the visitor assistant. */
export default function MarketingLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <SiteHeader />
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter />
      {assistantWidgetEnabled() && (
        <AssistantWidget phone={site.contact.phone} phoneHref={site.contact.phoneHref} email={site.contact.info} />
      )}
      <JsonLd data={organizationJsonLd} />
    </>
  );
}
