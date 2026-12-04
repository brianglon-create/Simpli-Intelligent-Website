import { afterEach, describe, expect, it } from "vitest";
import { effectiveConsent, parseStoredConsent, type StoredConsent } from "@/lib/tracking/consent";
import { resetConsentSnapshot, setConsentSnapshot } from "@/lib/tracking/consent-state";
import { dedupeWindow, resetDedupe, shouldSend } from "@/lib/tracking/dedupe";
import { checkoutView, contentView, pageCategory } from "@/lib/tracking/events";
import { ensureProviders, resetProvidersForTests } from "@/lib/tracking/providers";
import { sanitizeParams } from "@/lib/tracking/sanitize";
import { resetTrackingForTests, track, trackLead, trackPageEffects, trackingLog } from "@/lib/tracking/track";

const stored = (analytics: boolean, advertising: boolean): StoredConsent => ({
  v: 1,
  analytics,
  advertising,
  dismissed: true,
  updatedAt: 1,
});

describe("consent defaults and Global Privacy Control", () => {
  it("allows both tags when the default is opt-out and nothing is stored", () => {
    const effect = effectiveConsent(null, false, "opt-out");
    expect(effect.analytics).toBe(true);
    expect(effect.advertising).toBe(true);
    expect(effect.saleSharingOptOut).toBe(false);
    expect(effect.dismissed).toBe(false);
  });

  it("keeps tags off when the default is opt-in", () => {
    const effect = effectiveConsent(null, false, "opt-in");
    expect(effect.analytics).toBe(false);
    expect(effect.advertising).toBe(false);
    expect(effect.saleSharingOptOut).toBe(true);
  });

  it("treats Global Privacy Control as an advertising and sale/sharing opt-out", () => {
    const effect = effectiveConsent(stored(true, true), true, "opt-out");
    expect(effect.analytics).toBe(true);
    expect(effect.advertising).toBe(false);
    expect(effect.saleSharingOptOut).toBe(true);
  });

  it("keeps a stored analytics opt-out", () => {
    const effect = effectiveConsent(stored(false, true), false, "opt-out");
    expect(effect.analytics).toBe(false);
    expect(effect.advertising).toBe(true);
  });

  it("rejects a stored record that is not version 1", () => {
    expect(parseStoredConsent('{"v":2,"analytics":true,"advertising":true}')).toBeNull();
    expect(parseStoredConsent("not-json")).toBeNull();
  });
});

describe("duplicate events", () => {
  afterEach(() => {
    resetDedupe();
  });

  it("drops a repeat inside the window and allows a later one", () => {
    expect(shouldSend("page_view:/check:", 1_000, 1000)).toBe(true);
    expect(shouldSend("page_view:/check:", 1_500, 1000)).toBe(false);
    expect(shouldSend("page_view:/check:", 2_000, 1000)).toBe(true);
  });

  it("keeps different pages and the lead window independent", () => {
    expect(dedupeWindow("lead")).toBe(2000);
    expect(dedupeWindow("page_view")).toBe(1000);
    expect(shouldSend("page_view:/check:", 0, 1000)).toBe(true);
    expect(shouldSend("page_view:/archive:", 10, 1000)).toBe(true);
    expect(shouldSend("lead:/horizon:", 20, 2000)).toBe(true);
  });
});

describe("page events", () => {
  it("maps product pages, order pages, and legal pages", () => {
    expect(pageCategory("/")).toBe("home");
    expect(pageCategory("/check")).toBe("check");
    expect(contentView("/check")?.content_name).toBe("Simpli Check");
    expect(contentView("/archive")?.content_name).toBe("Simpli Archive");
    expect(contentView("/horizon")?.content_name).toBe("Horizon migration");
    expect(contentView("/check/order")).toBeNull();
    expect(checkoutView("/check/order")?.content_id).toBe("simpli_check");
    expect(checkoutView("/archive/order")?.content_name).toBe("Simpli Archive");
    expect(pageCategory("/legal/privacy")).toBe("legal");
    expect(contentView("/legal/privacy")).toBeNull();
    expect(checkoutView("/legal/privacy")).toBeNull();
  });
});

describe("tracking gate", () => {
  const envKeys = [
    "NEXT_PUBLIC_META_PIXEL_ID",
    "NEXT_PUBLIC_GA4_MEASUREMENT_ID",
    "NEXT_PUBLIC_META_PIXEL_ENABLED",
    "NEXT_PUBLIC_GA4_ENABLED",
    "NEXT_PUBLIC_CONSENT_DEFAULT",
  ] as const;
  const saved = Object.fromEntries(envKeys.map((key) => [key, process.env[key]]));

  afterEach(() => {
    for (const key of envKeys) {
      const value = saved[key];
      if (value == null) delete process.env[key];
      else process.env[key] = value;
    }
    resetConsentSnapshot();
    resetTrackingForTests();
    resetProvidersForTests();
  });

  function allow(analytics: boolean, advertising: boolean) {
    setConsentSnapshot({
      ready: true,
      analytics,
      advertising,
      gpc: !advertising,
      saleSharingOptOut: !advertising,
    });
  }

  it("loads nothing before consent is evaluated and nothing when ids are unset", () => {
    setConsentSnapshot({
      ready: false,
      analytics: true,
      advertising: true,
      gpc: false,
      saleSharingOptOut: false,
    });
    process.env.NEXT_PUBLIC_META_PIXEL_ID = "123456789012345";
    process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID = "G-TEST1234";
    ensureProviders();
    expect(document.querySelector('script[data-simpli-tracking="meta"]')).toBeNull();
    expect(document.querySelector('script[data-simpli-tracking="ga4"]')).toBeNull();

    allow(true, true);
    delete process.env.NEXT_PUBLIC_META_PIXEL_ID;
    delete process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID;
    ensureProviders();
    expect(document.querySelectorAll('script[data-simpli-tracking]')).toHaveLength(0);
    track("page_view", { page_path: "/", page_category: "home" }, 10);
    expect(trackingLog()[0]).toMatchObject({ status: "blocked", reason: "providers-off" });
  });

  it("loads a provider only when that provider is allowed", () => {
    process.env.NEXT_PUBLIC_META_PIXEL_ID = "123456789012345";
    process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID = "G-TEST1234";
    allow(true, false);
    ensureProviders();
    expect(document.querySelector('script[data-simpli-tracking="meta"]')).toBeNull();
    expect(document.querySelector('script[data-simpli-tracking="ga4"]')?.getAttribute("src")).toContain(
      "G-TEST1234",
    );
    const config = window.dataLayer?.find((entry) => {
      const args = entry as unknown as { 0?: string; 2?: { send_page_view?: boolean } };
      return args[0] === "config";
    }) as unknown as { 2?: { send_page_view?: boolean } } | undefined;
    expect(config?.[2]?.send_page_view).toBe(false);

    allow(false, true);
    ensureProviders();
    expect(document.querySelector('script[data-simpli-tracking="ga4"]')).toBeNull();
    expect(document.querySelector('script[data-simpli-tracking="meta"]')).not.toBeNull();
    expect(window.fbq?.disablePushState).toBe(true);
    const queued = window.fbq?.queue ?? [];
    expect(queued[0]).toEqual(["set", "autoConfig", false, "123456789012345"]);
    expect(queued[1]).toEqual(["init", "123456789012345"]);
  });

  it("sends each event once and never forwards personal fields", () => {
    process.env.NEXT_PUBLIC_META_PIXEL_ID = "123456789012345";
    process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID = "G-TEST1234";
    allow(true, true);
    trackPageEffects("/check?utm_source=facebook&email=ada@example.com", 100);
    trackPageEffects("/check", 150);
    trackLead("/horizon", 300);
    trackLead("/horizon", 400);
    trackPageEffects("/check/order", 500);
    trackPageEffects("/legal/privacy", 600);

    const sent = trackingLog().filter((entry) => entry.status === "sent");
    expect(sent.map((entry) => `${entry.event}:${entry.params.page_path}`)).toEqual([
      "page_view:/check",
      "view_content:/check",
      "lead:/horizon",
      "page_view:/check/order",
      "begin_checkout:/check/order",
      "page_view:/legal/privacy",
    ]);
    expect(trackingLog().some((entry) => entry.status === "duplicate")).toBe(true);
    expect(sent.find((entry) => entry.event === "view_content")?.metaEvent).toBe("ViewContent");
    expect(sent.find((entry) => entry.event === "view_content")?.ga4Event).toBe("view_item");
    expect(sent.find((entry) => entry.event === "lead")?.metaEvent).toBe("Lead");
    expect(sent.find((entry) => entry.event === "lead")?.ga4Event).toBe("generate_lead");
    expect(sent.find((entry) => entry.event === "begin_checkout")?.metaEvent).toBe("InitiateCheckout");
    expect(sent.find((entry) => entry.event === "begin_checkout")?.ga4Event).toBe("begin_checkout");
    expect(sent.find((entry) => entry.params.page_path === "/legal/privacy")?.event).toBe("page_view");

    const blob = JSON.stringify(window.fbq?.queue ?? []);
    expect(blob).not.toMatch(/ada@example|utm_source|email|phone|address/i);
    expect(sanitizeParams({ email: "ada@example.com", page_path: "/check", content_name: "Ada Inspector" })).toEqual({
      page_path: "/check",
    });
  });

  it("turns a provider off without removing the other", () => {
    process.env.NEXT_PUBLIC_META_PIXEL_ID = "123456789012345";
    process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID = "G-TEST1234";
    process.env.NEXT_PUBLIC_META_PIXEL_ENABLED = "false";
    allow(true, true);
    ensureProviders();
    expect(document.querySelector('script[data-simpli-tracking="meta"]')).toBeNull();
    expect(document.querySelector('script[data-simpli-tracking="ga4"]')).not.toBeNull();
  });
});
