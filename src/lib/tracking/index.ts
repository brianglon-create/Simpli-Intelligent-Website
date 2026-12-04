export { trackingConfig } from "@/lib/tracking/config";
export type { ConsentDefault, TrackingConfig } from "@/lib/tracking/config";
export { effectiveConsent, readGlobalPrivacyControl } from "@/lib/tracking/consent";
export type { EffectiveConsent, StoredConsent } from "@/lib/tracking/consent";
export { getConsentSnapshot } from "@/lib/tracking/consent-state";
export {
  campaignPayload,
  currentAttribution,
  operateCheckoutSource,
} from "@/lib/tracking/attribution";
export type { Attribution } from "@/lib/tracking/attribution";
export {
  GA4_EVENT_NAME,
  META_EVENT_NAME,
  TRACKING_EVENTS,
  pageCategory,
} from "@/lib/tracking/events";
export type { TrackingEventName } from "@/lib/tracking/events";
export { track, trackLead, trackPageEffects, trackingLog } from "@/lib/tracking/track";
export type { TrackingParams } from "@/lib/tracking/track";
