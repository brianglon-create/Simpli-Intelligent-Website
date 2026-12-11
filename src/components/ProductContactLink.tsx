import { contactHref, type ContactProduct } from "@/lib/leads/contact-products";

export function ProductContactLink({
  product,
  className = "text-base font-semibold text-navy underline-offset-2 hover:underline",
}: {
  product: ContactProduct;
  className?: string;
}) {
  return (
    <a href={contactHref(product)} className={className}>
      Have questions? Contact us
    </a>
  );
}
