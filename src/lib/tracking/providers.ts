import { trackingConfig } from "@/lib/tracking/config";
import { getConsentSnapshot } from "@/lib/tracking/consent-state";
import type { SanitizedParams } from "@/lib/tracking/sanitize";

type Fbq = ((...args: unknown[]) => void) & {
  queue: unknown[][];
  disablePushState?: boolean;
  loaded?: boolean;
  version?: string;
  callMethod?: (...args: unknown[]) => void;
  push: Fbq;
};

declare global {
  interface Window {
    fbq?: Fbq;
    _fbq?: Fbq;
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    __SIMPLI_TRACKING_LOG__?: unknown[];
  }
}

const META_SRC = "https://connect.facebook.net/en_US/fbevents.js";

function clearCookie(name: string): void {
  if (typeof document === "undefined") return;
  const secure = typeof location !== "undefined" && location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${name}=; Path=/; Max-Age=0; SameSite=Lax${secure}`;
}

function clearCookies(match: (name: string) => boolean): void {
  if (typeof document === "undefined" || !document.cookie) return;
  for (const part of document.cookie.split("; ")) {
    const name = part.split("=")[0];
    if (name && match(name)) clearCookie(name);
  }
}

function removeScripts(kind: "meta" | "ga4"): void {
  if (typeof document === "undefined") return;
  document.querySelectorAll(`script[data-simpli-tracking="${kind}"]`).forEach((node) => node.remove());
}

export function installMeta(pixelId: string): void {
  if (typeof document === "undefined" || typeof window === "undefined") return;
  if (document.querySelector('script[data-simpli-tracking="meta"]')) return;
  const fbq = function metaPixel(...args: unknown[]) {
    const fn = metaPixel as Fbq;
    if (fn.callMethod) fn.callMethod(...args);
    else fn.queue.push(args);
  } as Fbq;
  fbq.queue = [];
  fbq.loaded = true;
  fbq.version = "2.0";
  fbq.push = fbq;
  fbq.disablePushState = true;
  window.fbq = fbq;
  window._fbq = fbq;
  // autoConfig false before init turns off automatic events and automatic config.
  // init is called with the pixel id only: no user data, so no advanced matching.
  fbq("set", "autoConfig", false, pixelId);
  fbq("init", pixelId);
  const script = document.createElement("script");
  script.async = true;
  script.src = META_SRC;
  script.dataset.simpliTracking = "meta";
  document.head.appendChild(script);
}

export function removeMeta(): void {
  const fbq = typeof window !== "undefined" ? window.fbq : undefined;
  if (typeof fbq === "function") {
    try {
      fbq("consent", "revoke");
    } catch {
      /* the stub may not implement consent until fbevents.js arrives */
    }
  }
  removeScripts("meta");
  if (typeof window !== "undefined") {
    delete window.fbq;
    delete window._fbq;
  }
  clearCookies((name) => name === "_fbp" || name === "_fbc");
}

export function installGa4(measurementId: string): void {
  if (typeof document === "undefined" || typeof window === "undefined") return;
  if (document.querySelector('script[data-simpli-tracking="ga4"]')) return;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() {
    // gtag.js reads `arguments`, not a rest array.
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer?.push(arguments);
  };
  window.gtag("js", new Date());
  window.gtag("consent", "default", {
    analytics_storage: "granted",
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
  });
  window.gtag("config", measurementId, {
    send_page_view: false,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });
  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
  script.dataset.simpliTracking = "ga4";
  document.head.appendChild(script);
}

export function removeGa4(): void {
  if (typeof window !== "undefined" && typeof window.gtag === "function") {
    window.gtag("consent", "update", {
      analytics_storage: "denied",
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
    });
  }
  removeScripts("ga4");
  if (typeof window !== "undefined") {
    delete window.gtag;
    delete window.dataLayer;
  }
  clearCookies((name) => name === "_gid" || name === "_gat" || name.startsWith("_ga"));
}

/** Injects or removes provider scripts to match the consent snapshot. No-ops until consent is ready. */
export function ensureProviders(): void {
  const consent = getConsentSnapshot();
  const config = trackingConfig();
  if (!consent.ready) {
    removeMeta();
    removeGa4();
    return;
  }
  if (consent.advertising && config.metaPixelId) installMeta(config.metaPixelId);
  else removeMeta();
  if (consent.analytics && config.ga4MeasurementId) installGa4(config.ga4MeasurementId);
  else removeGa4();
}

export function sendMeta(event: string, params: SanitizedParams): void {
  const fbq = typeof window !== "undefined" ? window.fbq : undefined;
  if (typeof fbq !== "function") return;
  const payload: Record<string, unknown> = {};
  if (params.page_path) payload.page_path = params.page_path;
  if (params.page_category) payload.page_category = params.page_category;
  if (params.content_name) payload.content_name = params.content_name;
  if (params.content_category) payload.content_category = params.content_category;
  if (params.content_id) {
    payload.content_ids = [params.content_id];
    payload.content_type = "product";
  }
  fbq("track", event, payload);
}

export function sendGa4(event: string, params: SanitizedParams): void {
  const gtag = typeof window !== "undefined" ? window.gtag : undefined;
  if (typeof gtag !== "function") return;
  if (event === "view_item" || event === "begin_checkout") {
    gtag("event", event, {
      items: [
        {
          item_id: params.content_id,
          item_name: params.content_name,
          item_category: params.content_category,
        },
      ],
    });
    return;
  }
  gtag("event", event, {
    page_path: params.page_path,
    page_category: params.page_category,
  });
}

export function resetProvidersForTests(): void {
  removeMeta();
  removeGa4();
}
