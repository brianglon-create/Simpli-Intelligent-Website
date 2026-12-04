/**
 * Canonical event names. One internal name maps to each provider.
 *
 * | Internal        | Meta               | GA4             | When |
 * | page_view       | PageView           | page_view       | Every public page in the site frame, including legal pages. Once per navigation. |
 * | view_content    | ViewContent        | view_item       | Exact paths /check, /archive, and /horizon only. |
 * | lead            | Lead               | generate_lead   | After /api/lead returns ok and the signup is not a duplicate. |
 * | begin_checkout  | InitiateCheckout   | begin_checkout  | When /check/order or /archive/order is opened. Not on first keystroke and not on submit. |
 *
 * Legal pages get page_view only. API routes are not pages and are not tagged.
 * Nothing here runs on app.simpliintelligent.com or Operate.
 *
 * GA4 is configured with send_page_view false so the tag does not emit its own
 * page_view in addition to ours. In the GA4 property, turn off the enhanced
 * measurement page-view / history-change option or GA4 will count a second hit.
 * Meta automatic history page views are disabled with fbq.disablePushState.
 *
 * Params are page path, page category, and product labels only.
 */

export const TRACKING_EVENTS = {
  pageView: "page_view",
  viewContent: "view_content",
  lead: "lead",
  beginCheckout: "begin_checkout",
} as const;

export type TrackingEventName = (typeof TRACKING_EVENTS)[keyof typeof TRACKING_EVENTS];

export const META_EVENT_NAME: Record<TrackingEventName, string> = {
  page_view: "PageView",
  view_content: "ViewContent",
  lead: "Lead",
  begin_checkout: "InitiateCheckout",
};

export const GA4_EVENT_NAME: Record<TrackingEventName, string> = {
  page_view: "page_view",
  view_content: "view_item",
  lead: "generate_lead",
  begin_checkout: "begin_checkout",
};

export type PageCategory =
  | "home"
  | "check"
  | "archive"
  | "horizon"
  | "operate"
  | "reach"
  | "legal"
  | "order"
  | "other";

export type ContentView = {
  content_name: "Simpli Check" | "Simpli Archive" | "Horizon migration";
  content_category: "Inspection Software" | "Report History" | "Migration";
  content_id: "simpli_check" | "simpli_archive" | "horizon";
};

const PAGE_CATEGORIES = new Set<PageCategory>([
  "home",
  "check",
  "archive",
  "horizon",
  "operate",
  "reach",
  "legal",
  "order",
  "other",
]);

export function isPageCategory(value: string): value is PageCategory {
  return PAGE_CATEGORIES.has(value as PageCategory);
}

/** Pathname only. Query strings are dropped so campaign ids are not sent to ad tags. */
export function safePath(input: string): string {
  const path = input.split("?")[0]?.split("#")[0] ?? "/";
  if (!path.startsWith("/")) return "/";
  if (!/^\/[a-z0-9/_-]*$/i.test(path)) return "/";
  return path.slice(0, 80);
}

export function pageCategory(pathname: string): PageCategory {
  const path = safePath(pathname);
  if (path === "/") return "home";
  if (path === "/check/order" || path === "/archive/order") return "order";
  if (path === "/check" || path.startsWith("/check/")) return "check";
  if (path === "/archive" || path.startsWith("/archive/")) return "archive";
  if (path === "/horizon" || path.startsWith("/horizon/")) return "horizon";
  if (path.startsWith("/legal")) return "legal";
  if (path.startsWith("/operate")) return "operate";
  if (path.startsWith("/reach")) return "reach";
  return "other";
}

export function contentView(pathname: string): ContentView | null {
  const path = safePath(pathname);
  if (path === "/check") {
    return {
      content_name: "Simpli Check",
      content_category: "Inspection Software",
      content_id: "simpli_check",
    };
  }
  if (path === "/archive") {
    return {
      content_name: "Simpli Archive",
      content_category: "Report History",
      content_id: "simpli_archive",
    };
  }
  if (path === "/horizon") {
    return {
      content_name: "Horizon migration",
      content_category: "Migration",
      content_id: "horizon",
    };
  }
  return null;
}

/** Fired when the order page opens, not when the visitor starts typing. */
export function checkoutView(pathname: string): ContentView | null {
  const path = safePath(pathname);
  if (path === "/check/order") {
    return {
      content_name: "Simpli Check",
      content_category: "Inspection Software",
      content_id: "simpli_check",
    };
  }
  if (path === "/archive/order") {
    return {
      content_name: "Simpli Archive",
      content_category: "Report History",
      content_id: "simpli_archive",
    };
  }
  return null;
}
