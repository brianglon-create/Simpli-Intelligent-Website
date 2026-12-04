import { afterEach, describe, expect, it } from "vitest";
import {
  ATTRIBUTION_COOKIE,
  ATTRIBUTION_STORAGE_KEY,
  currentAttribution,
  operateCheckoutSource,
} from "@/lib/tracking/attribution";
import { resetConsentSnapshot } from "@/lib/tracking/consent-state";

function clearAttribution() {
  window.localStorage.removeItem(ATTRIBUTION_STORAGE_KEY);
  document.cookie = `${ATTRIBUTION_COOKIE}=; Path=/; Max-Age=0`;
}

describe("attribution passthrough", () => {
  afterEach(() => {
    clearAttribution();
    resetConsentSnapshot();
    window.history.pushState({}, "", "/");
  });

  it("keeps UTMs after the query string is gone and withholds click ids until advertising is allowed", () => {
    window.history.pushState(
      {},
      "",
      "/horizon?utm_source=facebook&utm_medium=cpc&utm_campaign=dec&utm_term=inspect&utm_content=ad&source=cahpi&fbclid=CLICK123&gclid=GCLID123",
    );

    const blocked = currentAttribution(false);
    expect(blocked.utmSource).toBe("facebook");
    expect(blocked.utmMedium).toBe("cpc");
    expect(blocked.utmCampaign).toBe("dec");
    expect(blocked.utmTerm).toBe("inspect");
    expect(blocked.utmContent).toBe("ad");
    expect(blocked.source).toBe("cahpi");
    expect(blocked.fbclid).toBeNull();
    expect(blocked.gclid).toBeNull();
    expect(operateCheckoutSource(blocked)).toEqual({
      utm_source: "facebook",
      utm_medium: "cpc",
      utm_campaign: "dec",
      utm_term: "inspect",
      utm_content: "ad",
    });

    window.history.pushState({}, "", "/check/order");
    const remembered = currentAttribution(false);
    expect(remembered.utmSource).toBe("facebook");
    expect(remembered.fbclid).toBeNull();
    expect(operateCheckoutSource(remembered).utm_source).toBe("facebook");

    window.history.pushState({}, "", "/check?fbclid=CLICK123&gclid=GCLID123");
    const allowed = currentAttribution(true);
    expect(allowed.fbclid).toBe("CLICK123");
    expect(allowed.gclid).toBe("GCLID123");
    expect(allowed.utmSource).toBe("facebook");
    expect(operateCheckoutSource(allowed).fbclid).toBe("CLICK123");
    expect(operateCheckoutSource(allowed).gclid).toBe("GCLID123");

    const revoked = currentAttribution(false);
    expect(revoked.fbclid).toBeNull();
    expect(revoked.gclid).toBeNull();
    expect(revoked.utmCampaign).toBe("dec");
    expect(operateCheckoutSource(revoked).fbclid).toBeUndefined();
  });

  it("falls back to utm_source site when no campaign is stored", () => {
    window.history.pushState({}, "", "/archive/order");
    expect(operateCheckoutSource(currentAttribution(false))).toEqual({ utm_source: "site" });
  });

  it("clips long values and does not put an email into the checkout source", () => {
    window.history.pushState({}, "", `/?utm_source=${"a".repeat(250)}&utm_medium=email`);
    const attr = currentAttribution(false);
    expect(attr.utmSource).toHaveLength(200);
    const source = operateCheckoutSource(attr);
    expect(source.utm_source).toHaveLength(200);
    expect(source.utm_medium).toBe("email");
    expect(JSON.stringify(source)).not.toMatch(/@/);
  });
});
