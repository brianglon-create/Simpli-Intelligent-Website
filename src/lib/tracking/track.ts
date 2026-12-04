import { trackingConfig } from "@/lib/tracking/config";
import { getConsentSnapshot } from "@/lib/tracking/consent-state";
import { dedupeWindow, resetDedupe, shouldSend } from "@/lib/tracking/dedupe";
import {
  checkoutView,
  contentView,
  GA4_EVENT_NAME,
  META_EVENT_NAME,
  pageCategory,
  safePath,
  type TrackingEventName,
} from "@/lib/tracking/events";
import { ensureProviders, sendGa4, sendMeta } from "@/lib/tracking/providers";
import { sanitizeParams, type SanitizedParams } from "@/lib/tracking/sanitize";

export type TrackingParams = SanitizedParams;

export type TrackingLogEntry = {
  event: TrackingEventName;
  params: SanitizedParams;
  metaEvent: string | null;
  ga4Event: string | null;
  status: "sent" | "duplicate" | "blocked";
  reason?: string;
  at: number;
};

const log: TrackingLogEntry[] = [];

function publish(entry: TrackingLogEntry): void {
  log.push(entry);
  if (typeof window !== "undefined" && trackingConfig().debug) {
    window.__SIMPLI_TRACKING_LOG__ = log;
    console.info("[simpli-tracking]", entry.status, entry.event, entry.metaEvent, entry.ga4Event, entry.params);
  }
}

export function trackingLog(): readonly TrackingLogEntry[] {
  return log;
}

export function resetTrackingForTests(): void {
  log.length = 0;
  resetDedupe();
  if (typeof window !== "undefined") delete window.__SIMPLI_TRACKING_LOG__;
}

/**
 * Provider-agnostic event. Safe to call from any Simpli marketing surface.
 * Does nothing observable to Meta or Google until consent has been evaluated
 * and that provider is both configured and allowed.
 */
export function track(event: TrackingEventName, params?: TrackingParams, now = Date.now()): void {
  const safe = sanitizeParams(params);
  const consent = getConsentSnapshot();
  const config = trackingConfig();
  if (!consent.ready) {
    publish({
      event,
      params: safe,
      metaEvent: null,
      ga4Event: null,
      status: "blocked",
      reason: "consent-not-evaluated",
      at: now,
    });
    return;
  }

  const metaOn = Boolean(consent.advertising && config.metaPixelId);
  const gaOn = Boolean(consent.analytics && config.ga4MeasurementId);
  if (!metaOn && !gaOn) {
    publish({
      event,
      params: safe,
      metaEvent: null,
      ga4Event: null,
      status: "blocked",
      reason: "providers-off",
      at: now,
    });
    return;
  }

  const key = `${event}:${safe.page_path ?? ""}:${safe.content_id ?? ""}`;
  if (!shouldSend(key, now, dedupeWindow(event))) {
    publish({
      event,
      params: safe,
      metaEvent: null,
      ga4Event: null,
      status: "duplicate",
      at: now,
    });
    return;
  }

  ensureProviders();
  const metaEvent = metaOn ? META_EVENT_NAME[event] : null;
  const ga4Event = gaOn ? GA4_EVENT_NAME[event] : null;
  if (metaEvent) sendMeta(metaEvent, safe);
  if (ga4Event) sendGa4(ga4Event, safe);
  publish({ event, params: safe, metaEvent, ga4Event, status: "sent", at: now });
}

/** Page view, and the product or checkout event that belongs on this path. */
export function trackPageEffects(pathname: string, now = Date.now()): void {
  const path = safePath(pathname);
  const category = pageCategory(path);
  track("page_view", { page_path: path, page_category: category }, now);
  const view = contentView(path);
  if (view) {
    track("view_content", { page_path: path, page_category: category, ...view }, now);
  }
  const checkout = checkoutView(path);
  if (checkout) {
    track("begin_checkout", { page_path: path, page_category: "order", ...checkout }, now);
  }
}

/** Call only after /api/lead returns a non-duplicate success. */
export function trackLead(page: string, now = Date.now()): void {
  const path = safePath(page.startsWith("/") ? page : `/${page}`);
  track(
    "lead",
    {
      page_path: path,
      page_category: pageCategory(path),
    },
    now,
  );
}
