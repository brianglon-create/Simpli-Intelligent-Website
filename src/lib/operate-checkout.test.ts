import { afterEach, describe, expect, it, vi } from "vitest";
import {
  OPERATE_CHECKOUT_URL,
  checkoutBodySchema,
  idempotencyAttempt,
  submitCheckOrder,
  validateCheckOrder,
  type CheckOrderBody,
} from "@/lib/operate-checkout";

const valid = {
  product: "simpli_check" as const,
  seats: 2,
  turnstileToken: "token",
  firstName: "Ada",
  lastName: "Inspector",
  email: "ada@example.com",
  phone: "(574) 555-1212",
  companyName: "Test Company",
  line1: "123 Main",
  line2: "",
  city: "South Bend",
  state: "in",
  zip: "46628",
};

function bodyOf(): CheckOrderBody {
  const result = validateCheckOrder(valid);
  if (!result.ok) throw new Error("expected a valid order");
  return result.body;
}

describe("validateCheckOrder", () => {
  it("builds the Operate body without a price", () => {
    const result = validateCheckOrder(valid);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.body).toEqual({
      product: "simpli_check",
      seats: 2,
      turnstileToken: "token",
      contact: {
        firstName: "Ada",
        lastName: "Inspector",
        email: "ada@example.com",
        phone: "5745551212",
      },
      companyName: "Test Company",
      billingAddress: {
        line1: "123 Main",
        city: "South Bend",
        state: "IN",
        postalCode: "46628",
        country: "US",
      },
      source: { utm_source: "site" },
    });
    expect(checkoutBodySchema.safeParse(result.body).success).toBe(true);
    expect(result.body).not.toHaveProperty("price");
    expect(JSON.stringify(result.body)).not.toMatch(/price|amount|total/i);
  });

  it("passes campaign fields through source and falls back to site", () => {
    const attributed = validateCheckOrder(valid, {
      utm_source: "facebook",
      utm_medium: "cpc",
      utm_campaign: "dec",
      utm_term: "inspect",
      utm_content: "ad",
      fbclid: "click-1",
      gclid: "click-2",
      email: "ada@example.com",
    });
    expect(attributed.ok).toBe(true);
    if (!attributed.ok) return;
    expect(attributed.body.source).toEqual({
      utm_source: "facebook",
      utm_medium: "cpc",
      utm_campaign: "dec",
      utm_term: "inspect",
      utm_content: "ad",
      fbclid: "click-1",
      gclid: "click-2",
    });
    expect(checkoutBodySchema.safeParse(attributed.body).success).toBe(true);

    const fallback = validateCheckOrder(valid, { utm_medium: "email" });
    expect(fallback.ok).toBe(true);
    if (!fallback.ok) return;
    expect(fallback.body.source).toEqual({ utm_source: "site", utm_medium: "email" });
  });

  it("keeps an optional address line when it is filled in", () => {
    const result = validateCheckOrder({ ...valid, line2: "Suite 4" });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.body.billingAddress.line2).toBe("Suite 4");
  });

  it("builds a Simpli Archive order with one seat and no price", () => {
    const result = validateCheckOrder({ ...valid, product: "simpli_archive", seats: 1 });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.body.product).toBe("simpli_archive");
    expect(result.body.seats).toBe(1);
    expect(result.body).not.toHaveProperty("price");
    expect(result.body.billingAddress.country).toBe("US");
    expect(result.body.billingAddress.postalCode).toBe("46628");
  });

  it("accepts a ZIP+4 and sends it as postalCode", () => {
    const result = validateCheckOrder({ ...valid, zip: "46628-1234" });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.body.billingAddress.postalCode).toBe("46628-1234");
    expect(result.body.billingAddress).not.toHaveProperty("zip");
  });

  it("rejects a short phone, a long zip, and a state that is not two letters", () => {
    const result = validateCheckOrder({
      ...valid,
      phone: "555-1212",
      zip: "4662",
      state: "Indiana",
      seats: 5,
      turnstileToken: "",
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.fields.phone).toMatch(/10 digits/);
    expect(result.fields.zip).toMatch(/5-digit/);
    expect(result.fields.state).toMatch(/state/i);
    expect(result.fields.seats).toMatch(/1 to 4/);
    expect(result.fields.turnstileToken).toMatch(/security check/i);
  });
});

describe("idempotencyAttempt", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("reuses the key for the same payload and mints a new one when it changes", () => {
    const keys = ["key-1", "key-2"];
    vi.stubGlobal("crypto", { randomUUID: () => keys.shift() });
    const body = bodyOf();
    const first = idempotencyAttempt(null, body);
    const retry = idempotencyAttempt(first, { ...body, turnstileToken: "next-token" });
    const changed = idempotencyAttempt(retry, { ...body, seats: 3 });
    expect(first.key).toBe("key-1");
    expect(retry).toEqual(first);
    expect(changed.key).toBe("key-2");
    expect(changed.payload).not.toBe(first.payload);
  });
});

describe("submitCheckOrder", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    delete process.env.NEXT_PUBLIC_OPERATE_ORDER_ORIGINS;
  });

  function respond(status: number, body: unknown) {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(JSON.stringify(body), {
          status,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    );
  }

  it("posts the allowed order and sends the caller's idempotency key", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({
          orderUrl: "https://simpli-operate.vercel.app/order/abc",
          orderId: "ord_1",
          status: "created",
        }),
        { status: 201, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    const body = bodyOf();
    const first = await submitCheckOrder(body, "key-1");
    const second = await submitCheckOrder(body, "key-1");
    expect(first).toEqual({ ok: true, orderUrl: "https://simpli-operate.vercel.app/order/abc" });
    expect(second.ok).toBe(true);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(OPERATE_CHECKOUT_URL);
    const headers = init.headers as Record<string, string>;
    expect(headers["Content-Type"]).toBe("application/json");
    expect(headers["Idempotency-Key"]).toBe("key-1");
    const secondHeaders = (fetchMock.mock.calls[1] as unknown as [string, RequestInit])[1].headers as Record<string, string>;
    expect(secondHeaders["Idempotency-Key"]).toBe("key-1");
    expect(JSON.parse(String(init.body)).source).toEqual({ utm_source: "site" });
  });

  it("refuses an order link on an unknown origin", async () => {
    respond(201, { orderUrl: "https://evil.example/phish", orderId: "ord_1", status: "created" });
    const result = await submitCheckOrder(bodyOf(), "key-1");
    expect(result).toEqual({ ok: false, kind: "incomplete" });
  });

  it("accepts an order link on an origin from the env allowlist", async () => {
    process.env.NEXT_PUBLIC_OPERATE_ORDER_ORIGINS = "https://operate.simpliintelligent.com";
    respond(201, {
      orderUrl: "https://operate.simpliintelligent.com/order/abc",
      orderId: "ord_1",
      status: "created",
    });
    const result = await submitCheckOrder(bodyOf(), "key-1");
    expect(result).toEqual({
      ok: true,
      orderUrl: "https://operate.simpliintelligent.com/order/abc",
    });
  });

  it("returns a network failure when the browser cannot reach checkout", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    }));
    const result = await submitCheckOrder(bodyOf(), "key-1");
    expect(result).toEqual({ ok: false, kind: "network" });
  });

  it("maps validation_failed fields from the error envelope", async () => {
    respond(422, {
      error: {
        code: "validation_failed",
        message: "Check the highlighted fields.",
        fields: {
          "contact.email": "Invalid email",
          "billingAddress.postalCode": "Use a US ZIP code.",
        },
      },
    });
    const result = await submitCheckOrder(bodyOf(), "key-1");
    expect(result).toEqual({
      ok: false,
      kind: "invalid",
      fields: {
        email: "Invalid email",
        zip: "Use a US ZIP code.",
      },
    });
  });

  it("maps seats_out_of_range and does not follow an order link", async () => {
    respond(422, {
      error: { code: "seats_out_of_range", message: "Seat count is outside 1–4.", fields: { seats: "Seat count is outside 1–4." } },
      orderUrl: "https://simpli-operate.vercel.app/order/ignored",
    });
    const result = await submitCheckOrder(bodyOf(), "key-1");
    expect(result).toEqual({ ok: false, kind: "seats_out_of_range" });
  });

  it("maps product_unavailable from the error envelope", async () => {
    respond(422, { error: { code: "product_unavailable", message: "Not sold." } });
    const result = await submitCheckOrder(bodyOf(), "key-1");
    expect(result).toEqual({ ok: false, kind: "product_unavailable" });
  });

  it.each([
    [403, "turnstile_failed"],
    [403, "origin_not_allowed"],
    [409, "already_subscribed"],
    [409, "order_pending"],
    [409, "idempotency_conflict"],
    [429, "rate_limited"],
  ] as const)("maps %s %s", async (status, code) => {
    respond(status, { error: { code, message: code } });
    const result = await submitCheckOrder(bodyOf(), "key-1");
    expect(result).toEqual({ ok: false, kind: code });
  });

  it("does not redirect when a 409 includes an order link", async () => {
    const orderUrl = "https://simpli-operate.vercel.app/order/should-not-use";
    respond(409, { error: { code: "already_subscribed", message: "Already subscribed." }, orderUrl });
    const subscribed = await submitCheckOrder(bodyOf(), "key-1");
    expect(subscribed).toEqual({ ok: false, kind: "already_subscribed" });
    respond(409, { error: { code: "order_pending", message: "Unpaid order." }, orderUrl });
    const pending = await submitCheckOrder(bodyOf(), "key-1");
    expect(pending).toEqual({ ok: false, kind: "order_pending" });
  });

  it("uses the same unavailable result for internal_error and checkout_unavailable", async () => {
    respond(503, { error: { code: "checkout_unavailable", message: "Storage is down." } });
    const unavailable = await submitCheckOrder(bodyOf(), "key-1");
    respond(500, { error: { code: "internal_error", message: "Save failed." }, orderUrl: "https://simpli-operate.vercel.app/order/nope" });
    const internal = await submitCheckOrder(bodyOf(), "key-1");
    expect(unavailable).toEqual({ ok: false, kind: "unavailable" });
    expect(internal).toEqual(unavailable);
  });
});
