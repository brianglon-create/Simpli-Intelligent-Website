/**
 * Marketing tag configuration.
 *
 * Consent default (single switch): NEXT_PUBLIC_CONSENT_DEFAULT
 * - unset or "opt-out" (chosen default): analytics and advertising tags may
 *   load after the consent state is read, unless the visitor opts out or
 *   Global Privacy Control is on (GPC blocks advertising only).
 * - "opt-in": tags stay off until the visitor allows them. GPC still forces
 *   advertising off.
 *
 * A provider is fully off when its id is missing, invalid, or its enable
 * flag is "false", "0", or "off". Nothing for that provider is injected.
 */

export type ConsentDefault = "opt-out" | "opt-in";

const META_PIXEL_ID = /^\d{5,20}$/;
const GA4_MEASUREMENT_ID = /^G-[A-Z0-9]{4,24}$/i;

function clean(raw: string | undefined): string | undefined {
  if (typeof raw !== "string") return undefined;
  const value = raw.replace(/\r\n|\r|\n/g, "").trim();
  return value || undefined;
}

function flagEnabled(raw: string | undefined): boolean {
  const value = clean(raw)?.toLowerCase();
  if (value == null) return true;
  return value !== "false" && value !== "0" && value !== "off";
}

export type TrackingConfig = {
  metaPixelId: string | undefined;
  ga4MeasurementId: string | undefined;
  consentDefault: ConsentDefault;
  debug: boolean;
};

export function trackingConfig(): TrackingConfig {
  // Static property access so Next inlines these public values into the browser bundle.
  const metaRaw = clean(process.env.NEXT_PUBLIC_META_PIXEL_ID);
  const gaRaw = clean(process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID);
  const metaPixelId = metaRaw && META_PIXEL_ID.test(metaRaw) ? metaRaw : undefined;
  const ga4MeasurementId = gaRaw && GA4_MEASUREMENT_ID.test(gaRaw) ? gaRaw.toUpperCase() : undefined;
  const consentRaw = clean(process.env.NEXT_PUBLIC_CONSENT_DEFAULT)?.toLowerCase();
  const consentDefault: ConsentDefault = consentRaw === "opt-in" ? "opt-in" : "opt-out";
  return {
    metaPixelId: flagEnabled(process.env.NEXT_PUBLIC_META_PIXEL_ENABLED) ? metaPixelId : undefined,
    ga4MeasurementId: flagEnabled(process.env.NEXT_PUBLIC_GA4_ENABLED) ? ga4MeasurementId : undefined,
    consentDefault,
    debug: clean(process.env.NEXT_PUBLIC_TRACKING_DEBUG) === "true" || process.env.NODE_ENV === "development",
  };
}
