import { isConfiguredUrl } from "@/lib/checkout";

export function CheckoutLink({
  href,
  className,
  children,
  pendingHref = "#checkout-not-connected",
}: {
  href: string;
  className?: string;
  children: React.ReactNode;
  pendingHref?: string;
}) {
  const ready = isConfiguredUrl(href);
  return (
    <a
      href={ready ? href : pendingHref}
      className={className}
      data-checkout={ready ? "configured" : "placeholder"}
    >
      {children}
    </a>
  );
}
