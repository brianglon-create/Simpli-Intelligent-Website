import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/contact/route";
import {
  setContactRepositoryForTests,
  setContactSenderForTests,
} from "@/lib/leads/contact-save";
import { createMemoryContactRepository } from "@/lib/leads/contact-repository";
import { resetRateLimitForTests } from "@/lib/leads/rate-limit";
import type { OutboundEmail } from "@/lib/leads/notify";

const valid = {
  firstName: "Ada",
  lastName: "Lovelace",
  email: "ada@example.com",
  message: "Hello",
  page: "/contact",
};

function post(body: unknown, headers: Record<string, string> = {}) {
  return POST(
    new Request("http://localhost:3000/api/contact", {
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

describe("POST /api/contact", () => {
  afterEach(() => {
    setContactRepositoryForTests(null);
    setContactSenderForTests(null);
    resetRateLimitForTests();
  });

  it("rejects a cross-origin post without logging the form", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    setContactRepositoryForTests(createMemoryContactRepository());
    const response = await post(valid, { origin: "https://evil.example" });
    expect(response.status).toBe(403);
    const text = warn.mock.calls.flat().join(" ");
    expect(text).toContain('{"event":"lead.origin_rejected"');
    expect(text).not.toContain("ada@example.com");
    expect(text).not.toContain("Ada");
    warn.mockRestore();
  });

  it("saves a same-origin inquiry and returns no founding spot", async () => {
    const repo = createMemoryContactRepository();
    const messages: OutboundEmail[] = [];
    setContactRepositoryForTests(repo);
    setContactSenderForTests(async (message) => {
      messages.push(message);
      return { sent: true };
    });
    const response = await post(valid);
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toEqual({ ok: true, duplicate: false, notified: true });
    expect(body.foundingSpot).toBeUndefined();
    expect(repo.leads()[0]?.foundingSpot).toBeNull();
    expect(messages.map((message) => message.purpose).sort()).toEqual(["confirmation", "notify"]);
  });

  it("returns field errors without storing a row", async () => {
    const repo = createMemoryContactRepository();
    setContactRepositoryForTests(repo);
    const response = await post({ email: "not-an-email" });
    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.fields.firstName).toBeTruthy();
    expect(body.fields.email).toBeTruthy();
    expect(repo.leads()).toHaveLength(0);
  });

  it("logs a rate limit without the message", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    setContactRepositoryForTests(createMemoryContactRepository());
    setContactSenderForTests(async () => ({ sent: false }));
    for (let index = 0; index < 8; index += 1) {
      const response = await post({ ...valid, email: `rate${index}@example.com` });
      expect(response.status).toBe(200);
    }
    const blocked = await post({ ...valid, email: "blocked@example.com", message: "secret question" });
    expect(blocked.status).toBe(429);
    const text = warn.mock.calls.flat().join(" ");
    expect(text).toContain('{"event":"lead.rate_limited"');
    expect(text).not.toContain("secret question");
    expect(text).not.toContain("blocked@example.com");
    warn.mockRestore();
  });
});
