import { OrderForm } from "@/components/check/CheckOrderForm";
import { SiteFrame } from "@/components/SiteFrame";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: "Order Simpli Archive | Simpli Intelligent",
  description: "Start a Simpli Archive order. $29 for the first month, then $9.99 per month.",
  path: "/archive/order",
  index: false,
});

export default function ArchiveOrderPage() {
  return (
    <SiteFrame>
      <article className="mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-16">
        <p className="font-display text-xs font-semibold tracking-[0.18em] text-archive-ink">
          SIMPLI ARCHIVE
        </p>
        <h1 className="font-display mt-3 text-4xl font-semibold tracking-tight text-navy sm:text-5xl">
          Order Simpli Archive
        </h1>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-muted">
          $29 for the first month, then $9.99 per month. The next step is the Simpli Archive agreement.
        </p>
        <div className="mt-10">
          <OrderForm product="simpli_archive" />
        </div>
      </article>
    </SiteFrame>
  );
}
