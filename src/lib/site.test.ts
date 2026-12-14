import { describe, expect, it } from "vitest";
import { FOOTER_LINKS, NAV_LINKS, PRODUCTS, SITE } from "@/lib/site";

describe("site configuration", () => {
  it("keeps contact email in a single configurable constant", () => {
    expect(SITE.contactEmail).toBe("hello@simpliintelligent.com");
    expect(SITE.url).toBe("https://simpliintelligent.com");
    expect(SITE.brandLine).toBe(
      "Simpli Intelligent, a brand of Polaris Intelligence LLC",
    );
    expect(SITE.brandLine).not.toMatch(/\(R\)|®|™/);
  });

  it("defines the public product family without external app URLs", () => {
    expect(PRODUCTS.map((product) => product.name)).toEqual([
      "SIMPLI CHECK",
      "SIMPLI ARCHIVE",
      "SIMPLI OPERATE",
      "SIMPLI REACH",
    ]);
    for (const product of PRODUCTS) {
      expect(JSON.stringify(product)).not.toMatch(/vercel\.app/i);
      expect(product.name).not.toMatch(/inspect/i);
      expect(product.href.startsWith("/")).toBe(true);
    }
  });

  it("links the platform nav to product routes", () => {
    expect(NAV_LINKS.map((link) => link.href)).toEqual([
      "/check",
      "/archive",
      "/horizon",
      "/reach",
      "/check#pricing",
      "/contact",
    ]);
  });

  it("uses full product names in the footer and header", () => {
    const labels = FOOTER_LINKS.map((link) => link.label);
    expect(labels).toEqual(
      expect.arrayContaining(["Simpli Check", "Simpli Archive", "Simpli Operate", "Simpli Reach"]),
    );
    expect(labels).not.toContain("Operate");
    expect(labels).not.toContain("Reach");
    expect(NAV_LINKS).toContainEqual({ href: "/reach", label: "Simpli Reach" });
    expect(NAV_LINKS).toContainEqual({ href: "/horizon", label: "Horizon" });
  });
});
