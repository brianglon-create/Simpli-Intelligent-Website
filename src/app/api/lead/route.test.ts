import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/lead/route";
import { createMemoryStore } from "@/lib/leads/memory-store";
import { resetRateLimitForTests } from "@/lib/leads/rate-limit";
import { setLeadStoreForTests } from "@/lib/leads/store";

const valid = {
  name: "Jane Doe",
  company: "North Example Inspections",
  email: "jane@example.com",
  stateProvince: "Ontario",
  software: "horizon",
  interest: "archive",
  consent: true,
  page: "/horizon",
  utmCampaign: "dec15",
};

function post(body: unknown, headers: Record<string, string> = {}) {
  return POST(
    new Request("http://localhost:3000/api/lead", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: "http://localhost:3000",
        host: "localhost:3000",
        ...headers,
      },
      body: JSON.stringify(body),
    }),
  );
}

describe("POST /api/lead", () => {
  afterEach(() => {
    setLeadStoreForTests(null);
    resetRateLimitForTests();
  });

  it("rejects a cross-origin post", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    setLeadStoreForTests(createMemoryStore());
    const response = await post(valid, { origin: "https://evil.example" });
    expect(response.status).toBe(403);
    const text = warn.mock.calls.flat().join(" ");
    expect(text).toContain('{"event":"lead.origin_rejected"}');
    expect(text).not.toContain("evil.example");
    expect(text).not.toContain("jane@example.com");
    expect(text).not.toContain("Jane");
    warn.mockRestore();
  });

  it("logs a rate limit without the form", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    setLeadStoreForTests(createMemoryStore());
    for (let index = 0; index < 8; index += 1) {
      const response = await post({ ...valid, email: `rate${index}@example.com` });
      expect(response.status).toBe(200);
    }
    const blocked = await post({ ...valid, email: "blocked@example.com" });
    expect(blocked.status).toBe(429);
    const text = warn.mock.calls.flat().join(" ");
    expect(text).toContain('{"event":"lead.rate_limited"}');
    expect(text).not.toContain("blocked@example.com");
    expect(text).not.toContain("rate0@example.com");
    expect(text).not.toContain("Jane");
    warn.mockRestore();
  });

  it("saves a same-origin signup", async () => {
    const store = createMemoryStore();
    setLeadStoreForTests(store);
    const response = await post(valid);
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.ok).toBe(true);
    expect(body.interest).toBe("archive");
    expect(body.foundingSpot).toBeNull();
  });

  it("does not return a founding spot number to the browser", async () => {
    setLeadStoreForTests(createMemoryStore());
    const response = await post({ ...valid, interest: "check" });
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.foundingPrice).toBe(49);
    expect(body.foundingSpot).toBeNull();
  });

  it("returns field errors for an incomplete signup", async () => {
    setLeadStoreForTests(createMemoryStore());
    const response = await post({ ...valid, email: "not-an-email", consent: false });
    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.fields.email).toBeTruthy();
    expect(body.fields.consent).toBeTruthy();
  });
});
