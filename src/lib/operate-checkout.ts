import { z } from "zod";
import { isUsStateCode } from "@/lib/us-states";

function readPublic(name: string): string | undefined {
  const raw = process.env[name];
  if (typeof raw !== "string") return undefined;
  const value = raw.replace(/\r\n|\r|\n/g, "").trim();
  return value || undefined;
}

/** Browser POST target. Override for a non-production Operate host. */
export const OPERATE_CHECKOUT_URL =
  readPublic("NEXT_PUBLIC_OPERATE_CHECKOUT_URL") ??
  "https://simpli-operate.vercel.app/api/public/checkout";

/** Cloudflare Turnstile site key. Public by design. */
export const TURNSTILE_SITE_KEY =
  readPublic("NEXT_PUBLIC_TURNSTILE_SITE_KEY") ?? "0x4AAAAAAGPYQ66NVrsqup_f";

/** Display only. The server sets the charged amount. */
export const CHECK_SEAT_PRICE_USD = 49;

export const CHECK_SEAT_MIN = 1;
export const CHECK_SEAT_MAX = 4;

export type CheckOrderContact = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
};

export type CheckOrderAddress = {
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: "US";
};

export type OrderProduct = "simpli_check" | "simpli_archive";

export type CheckOrderBody = {
  product: OrderProduct;
  seats: number;
  turnstileToken: string;
  contact: CheckOrderContact;
  companyName: string;
  billingAddress: CheckOrderAddress;
  source?: Record<string, string>;
};

/** Mirrors Operate `checkoutBodySchema`. A built order must parse with this. */
export const checkoutBodySchema = z.object({
  product: z.string().trim().min(1),
  seats: z.number().int(),
  turnstileToken: z.string().trim().min(1),
  contact: z.object({
    firstName: z.string().trim().min(1).max(80),
    lastName: z.string().trim().min(1).max(80),
    email: z.string().trim().email().max(200),
    phone: z
      .string()
      .trim()
      .min(7)
      .max(40)
      .refine((value) => value.replace(/\D/g, "").length >= 10, "Enter a phone number with at least 10 digits."),
  }),
  companyName: z.string().trim().min(1).max(160),
  billingAddress: z.object({
    line1: z.string().trim().min(1).max(120),
    line2: z.string().trim().max(120).optional(),
    city: z.string().trim().min(1).max(80),
    state: z
      .string()
      .trim()
      .toUpperCase()
      .refine(isUsStateCode, "Use a two-letter US state."),
    postalCode: z.string().trim().regex(/^\d{5}(?:-\d{4})?$/, "Use a US ZIP code."),
    country: z.literal("US"),
  }),
  source: z.record(z.string().max(40), z.string().max(200)).optional(),
  leadRef: z.string().trim().max(120).optional(),
});

export type CheckOrderInput = {
  product: OrderProduct;
  seats: number;
  turnstileToken: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  companyName: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  zip: string;
};

export type OrderFailureKind =
  | "network"
  | "unavailable"
  | "invalid"
  | "incomplete"
  | "product_unavailable"
  | "turnstile_failed"
  | "origin_not_allowed"
  | "already_subscribed"
  | "order_pending"
  | "idempotency_conflict"
  | "rate_limited"
  | "seats_out_of_range";

export type OrderResult =
  | { ok: true; orderUrl: string }
  | {
      ok: false;
      kind: OrderFailureKind;
      detail?: string;
      fields?: Record<string, string>;
    };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function phoneDigits(value: string): string {
  return value.replace(/\D/g, "");
}

export function checkOrderTotalUsd(seats: number): number {
  return CHECK_SEAT_PRICE_USD * seats;
}

const CHECKOUT_SOURCE_KEYS = new Set([
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "fbclid",
  "gclid",
]);

function checkoutSource(source?: Record<string, string>): Record<string, string> {
  const next: Record<string, string> = {};
  if (source) {
    for (const [key, value] of Object.entries(source)) {
      if (!CHECKOUT_SOURCE_KEYS.has(key)) continue;
      const trimmed = value.trim().slice(0, 200);
      if (!trimmed) continue;
      next[key] = trimmed;
    }
  }
  if (!next.utm_source) next.utm_source = "site";
  return next;
}

export function validateCheckOrder(
  input: CheckOrderInput,
  source?: Record<string, string>,
): { ok: true; body: CheckOrderBody } | { ok: false; fields: Record<string, string> } {
  const fields: Record<string, string> = {};
  const firstName = input.firstName.trim();
  const lastName = input.lastName.trim();
  const email = input.email.trim();
  const phone = phoneDigits(input.phone);
  const companyName = input.companyName.trim();
  const line1 = input.line1.trim();
  const line2 = input.line2.trim();
  const city = input.city.trim();
  const state = input.state.trim().toUpperCase();
  const zip = input.zip.trim();
  const turnstileToken = input.turnstileToken.trim();

  if (input.product === "simpli_archive") {
    if (input.seats !== 1) fields.seats = "Simpli Archive is ordered for one account.";
  } else if (!Number.isInteger(input.seats) || input.seats < CHECK_SEAT_MIN || input.seats > CHECK_SEAT_MAX) {
    fields.seats = "Choose 1 to 4 inspectors.";
  }
  if (!firstName) fields.firstName = "Enter a first name.";
  if (!lastName) fields.lastName = "Enter a last name.";
  if (!EMAIL.test(email)) fields.email = "Enter an email address.";
  if (phone.length < 10) fields.phone = "Enter a phone number with at least 10 digits.";
  if (!companyName) fields.companyName = "Enter the company name.";
  if (!line1) fields.line1 = "Enter the street address.";
  if (!city) fields.city = "Enter the city.";
  if (!isUsStateCode(state)) fields.state = "Choose a state.";
  if (!/^\d{5}(?:-\d{4})?$/.test(zip)) fields.zip = "Enter a 5-digit ZIP code.";
  if (!turnstileToken) fields.turnstileToken = "Complete the security check.";

  if (Object.keys(fields).length > 0) return { ok: false, fields };

  const billingAddress: CheckOrderAddress = {
    line1,
    city,
    state,
    postalCode: zip,
    country: "US",
  };
  if (line2) billingAddress.line2 = line2;

  return {
    ok: true,
    body: {
      product: input.product,
      seats: input.seats,
      turnstileToken,
      contact: { firstName, lastName, email, phone },
      companyName,
      billingAddress,
      source: checkoutSource(source),
    },
  };
}

const DEFAULT_ORDER_ORIGIN = "https://simpli-operate.vercel.app";

export function allowedOrderOrigins(): string[] {
  const extra = readPublic("NEXT_PUBLIC_OPERATE_ORDER_ORIGINS") ?? "";
  const origins = [DEFAULT_ORDER_ORIGIN];
  for (const part of extra.split(",")) {
    const origin = part.trim();
    if (origin) origins.push(origin);
  }
  return origins;
}

export function orderUrlIsAllowed(orderUrl: string): boolean {
  try {
    return allowedOrderOrigins().includes(new URL(orderUrl).origin);
  } catch {
    return false;
  }
}

/** Buyer, company, seats, and address. Turnstile and source are not part of Operate's idempotency payload. */
export function orderAttemptPayload(body: CheckOrderBody): string {
  return JSON.stringify({
    product: body.product,
    seats: body.seats,
    contact: body.contact,
    companyName: body.companyName,
    billingAddress: body.billingAddress,
  });
}

export function idempotencyAttempt(
  previous: { key: string; payload: string } | null,
  body: CheckOrderBody,
): { key: string; payload: string } {
  const payload = orderAttemptPayload(body);
  if (previous && previous.payload === payload) return previous;
  return { key: crypto.randomUUID(), payload };
}

const FORM_FIELD_IDS: Record<string, string> = {
  "contact.firstName": "firstName",
  "contact.lastName": "lastName",
  "contact.email": "email",
  "contact.phone": "phone",
  companyName: "companyName",
  "billingAddress.line1": "line1",
  "billingAddress.line2": "line2",
  "billingAddress.city": "city",
  "billingAddress.state": "state",
  "billingAddress.postalCode": "zip",
  postalCode: "zip",
  turnstileToken: "turnstileToken",
  seats: "seats",
};

function mapFieldKey(key: string): string {
  return FORM_FIELD_IDS[key] ?? key;
}

function fieldsFrom(source: unknown): Record<string, string> | undefined {
  if (!source || typeof source !== "object") return undefined;
  const fields: Record<string, string> = {};
  for (const [key, value] of Object.entries(source)) {
    const text = typeof value === "string" ? value : Array.isArray(value) && typeof value[0] === "string" ? value[0] : "";
    const trimmed = text.trim().slice(0, 180);
    if (trimmed) fields[mapFieldKey(key)] = trimmed;
  }
  return Object.keys(fields).length ? fields : undefined;
}

function envelopeOf(parsed: unknown): { code?: string; message?: string; fields?: Record<string, string> } | null {
  if (!parsed || typeof parsed !== "object") return null;
  const error = (parsed as { error?: unknown }).error;
  if (!error || typeof error !== "object") return null;
  const record = error as { code?: unknown; message?: unknown; fields?: unknown };
  return {
    code: typeof record.code === "string" ? record.code : undefined,
    message: typeof record.message === "string" ? record.message.trim().slice(0, 280) : undefined,
    fields: fieldsFrom(record.fields),
  };
}

export async function submitCheckOrder(body: CheckOrderBody, idempotencyKey: string): Promise<OrderResult> {
  let response: Response;
  try {
    response = await fetch(OPERATE_CHECKOUT_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify(body),
    });
  } catch {
    return { ok: false, kind: "network" };
  }

  let parsed: unknown = null;
  try {
    parsed = await response.json();
  } catch {
    parsed = null;
  }

  if (response.status === 201) {
    const orderUrl =
      parsed && typeof parsed === "object" && typeof (parsed as { orderUrl?: unknown }).orderUrl === "string"
        ? (parsed as { orderUrl: string }).orderUrl
        : "";
    if (orderUrlIsAllowed(orderUrl)) return { ok: true, orderUrl };
    return { ok: false, kind: "incomplete" };
  }

  const envelope = envelopeOf(parsed);
  const fields = envelope?.fields;
  switch (envelope?.code) {
    case "turnstile_failed":
      return { ok: false, kind: "turnstile_failed" };
    case "origin_not_allowed":
      return { ok: false, kind: "origin_not_allowed" };
    case "already_subscribed":
      return { ok: false, kind: "already_subscribed" };
    case "order_pending":
      return { ok: false, kind: "order_pending" };
    case "seats_out_of_range":
      return { ok: false, kind: "seats_out_of_range" };
    case "idempotency_conflict":
      return { ok: false, kind: "idempotency_conflict" };
    case "rate_limited":
      return { ok: false, kind: "rate_limited" };
    case "product_unavailable":
      return { ok: false, kind: "product_unavailable" };
    case "validation_failed":
      return { ok: false, kind: "invalid", fields };
    case "checkout_unavailable":
    case "internal_error":
      return { ok: false, kind: "unavailable" };
    default:
      if (response.status >= 500) return { ok: false, kind: "unavailable" };
      return { ok: false, kind: "invalid", fields };
  }
}
