/**
 * Drop-in targets for checkout, login, and Terms & Conditions.
 * Real values belong in these environment variables:
 *
 * - NEXT_PUBLIC_SIMPLI_CHECK_CHECKOUT_URL → simpliCheckUrl
 * - NEXT_PUBLIC_SIMPLI_ARCHIVE_CHECKOUT_URL → archiveStandaloneUrl
 * - NEXT_PUBLIC_SIMPLI_ARCHIVE_ADDON_CHECKOUT_URL → archiveAddonUrl
 * - NEXT_PUBLIC_CHECKOUT_SUCCESS_URL → successUrl (defaults to /welcome)
 * - NEXT_PUBLIC_CHECKOUT_CANCEL_URL → cancelUrl
 * - NEXT_PUBLIC_LOGIN_URL → loginUrl (defaults to the live Simpli Check sign-in)
 * - NEXT_PUBLIC_TERMS_URL → termsUrl (defaults to /legal/terms)
 *
 * Simpli Check buy buttons open /check/order. Standalone Simpli Archive buy
 * buttons open /archive/order. The add-on is a contact link, not a checkout.
 */

function readPublic(name: string): string | undefined {
  const raw = process.env[name];
  if (typeof raw !== "string") return undefined;
  const value = raw.replace(/\r\n|\r|\n/g, "").trim();
  return value || undefined;
}

/** Sentinel used when a URL has not been supplied. Not a live destination. */
export const UNCONFIGURED_URL = "unconfigured";

/** Live Simpli Check customer sign-in. Checkout URLs stay unset until Stripe is live. */
export const SIMPLI_CHECK_SIGN_IN_URL = "https://app.simpliintelligent.com/sign-in";

/** Simpli Check buy buttons open this order form. */
export const CHECK_ORDER_PATH = "/check/order";

/** Standalone Simpli Archive buy buttons open this order form. */
export const ARCHIVE_ORDER_PATH = "/archive/order";

export const CHECKOUT = {
  simpliCheckUrl:
    readPublic("NEXT_PUBLIC_SIMPLI_CHECK_CHECKOUT_URL") ?? UNCONFIGURED_URL,
  archiveStandaloneUrl:
    readPublic("NEXT_PUBLIC_SIMPLI_ARCHIVE_CHECKOUT_URL") ?? UNCONFIGURED_URL,
  archiveAddonUrl:
    readPublic("NEXT_PUBLIC_SIMPLI_ARCHIVE_ADDON_CHECKOUT_URL") ?? UNCONFIGURED_URL,
  successUrl: readPublic("NEXT_PUBLIC_CHECKOUT_SUCCESS_URL") ?? "/welcome",
  cancelUrl: readPublic("NEXT_PUBLIC_CHECKOUT_CANCEL_URL") ?? UNCONFIGURED_URL,
  loginUrl: readPublic("NEXT_PUBLIC_LOGIN_URL") ?? SIMPLI_CHECK_SIGN_IN_URL,
  termsUrl: readPublic("NEXT_PUBLIC_TERMS_URL") ?? "/legal/terms",
} as const;

export function isConfiguredUrl(value: string): boolean {
  if (!value || value === UNCONFIGURED_URL) return false;
  return (
    value.startsWith("/") ||
    value.startsWith("https://") ||
    value.startsWith("http://")
  );
}

export function checkoutIsConnected(): boolean {
  return (
    isConfiguredUrl(CHECKOUT.simpliCheckUrl) &&
    isConfiguredUrl(CHECKOUT.archiveStandaloneUrl) &&
    isConfiguredUrl(CHECKOUT.archiveAddonUrl)
  );
}

/** Draft Archive copy stays off the production site. Preview and local builds still show it. */
export function showDraftCheckoutNote(): boolean {
  const archiveReady =
    isConfiguredUrl(CHECKOUT.archiveStandaloneUrl) && isConfiguredUrl(CHECKOUT.archiveAddonUrl);
  return process.env.VERCEL_ENV !== "production" && !archiveReady;
}
