import { ContactForm } from "@/components/forms/ContactForm";
import { SiteFrame } from "@/components/SiteFrame";
import { parseProductQuery } from "@/lib/leads/contact-products";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: "Contact us | Simpli Intelligent",
  description:
    "Questions about Simpli Check, Simpli Archive, or a product that is coming soon? Send a note.",
  path: "/contact",
});

export default async function ContactPage({
  searchParams,
}: {
  searchParams: Promise<{ product?: string | string[] }>;
}) {
  const query = await searchParams;
  const initialProducts = parseProductQuery(query.product);

  return (
    <SiteFrame>
      <section className="border-t border-border/70">
        <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
          <h1 className="font-display text-4xl font-semibold tracking-tight text-navy sm:text-5xl">
            Contact us
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted">
            Questions about Simpli Check, Simpli Archive, or a product that is coming soon? Send a
            note. This form does not buy a product.
          </p>
          <div className="mt-8">
            <ContactForm initialProducts={initialProducts} />
          </div>
        </div>
      </section>
    </SiteFrame>
  );
}
