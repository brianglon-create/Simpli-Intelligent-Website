import { logLeadEvent } from "@/lib/leads/log";
import { submitContact } from "@/lib/leads/contact-save";
import { clientAddress, rateLimit } from "@/lib/leads/rate-limit";
import { SITE } from "@/lib/site";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

function failureCode(error: unknown): string {
  if (error && typeof error === "object" && "code" in error) {
    const code = (error as { code?: unknown }).code;
    if (typeof code === "string" && /^[A-Za-z0-9_]{1,32}$/.test(code)) return code;
  }
  return "exception";
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) {
    logLeadEvent("lead.origin_rejected", { page: "/contact" });
    return Response.json({ ok: false, error: "origin" }, { status: 403 });
  }

  if (!rateLimit(clientAddress(request))) {
    logLeadEvent("lead.rate_limited", { page: "/contact" });
    return Response.json(
      {
        ok: false,
        error: "rate_limit",
        message: `Please wait a few minutes and try again, or email ${SITE.contactEmail}.`,
      },
      { status: 429 },
    );
  }

  const length = Number(request.headers.get("content-length") ?? "0");
  if (length > 20_000) {
    return Response.json({ ok: false, error: "payload" }, { status: 413 });
  }

  let json: unknown;
  try {
    const text = await request.text();
    if (text.length > 20_000) {
      return Response.json({ ok: false, error: "payload" }, { status: 413 });
    }
    json = JSON.parse(text);
  } catch {
    return Response.json(
      { ok: false, error: "validation", fields: { form: "Check the form and try again." } },
      { status: 400 },
    );
  }

  try {
    const outcome = await submitContact(json);
    return Response.json(outcome.body, {
      status: outcome.status,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    logLeadEvent("lead.save_failed", { page: "/contact", code: failureCode(error) });
    return Response.json(
      {
        ok: false,
        error: "server",
        message: `We couldn't save that. Email ${SITE.contactEmail} and we'll add you manually.`,
      },
      { status: 500 },
    );
  }
}
