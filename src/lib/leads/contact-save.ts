import { hasSupabase } from "@/lib/env";
import { logLeadEvent } from "@/lib/leads/log";
import { parseContact, type ContactInput } from "@/lib/leads/contact-schema";
import {
  buildInquiryInsert,
  buildLeadInsert,
  buildLeadPatch,
  createSupabaseContactRepository,
  DuplicateContactEmail,
  type ContactLead,
  type ContactRepository,
} from "@/lib/leads/contact-repository";
import {
  contactNotification,
  contactReceipt,
  sendEmail,
  type NotifyResult,
  type OutboundEmail,
} from "@/lib/leads/notify";
import { SITE } from "@/lib/site";

export type ContactSend = (message: OutboundEmail) => Promise<NotifyResult>;

export type ContactOutcome =
  | { status: 200; body: { ok: true; duplicate: boolean; notified: boolean } }
  | { status: 400; body: { ok: false; error: "validation"; fields: Record<string, string> } }
  | {
      status: 503;
      body: { ok: false; error: "storage_unconfigured"; message: string };
    };

const SLOT = Symbol.for("simpli.contactOverrides");

type Overrides = {
  repo: ContactRepository | null;
  send: ContactSend | null;
};

function overrides(): Overrides {
  const host = globalThis as typeof globalThis & { [SLOT]?: Overrides };
  host[SLOT] ??= { repo: null, send: null };
  return host[SLOT];
}

export function setContactRepositoryForTests(repo: ContactRepository | null): void {
  overrides().repo = repo;
}

export function setContactSenderForTests(send: ContactSend | null): void {
  overrides().send = send;
}

function storageMessage(): string {
  return `We couldn't save that. Email ${SITE.contactEmail} and we'll add you manually.`;
}

function failureCode(error: unknown): string {
  if (error && typeof error === "object" && "code" in error) {
    const code = (error as { code?: unknown }).code;
    if (typeof code === "string" && /^[A-Za-z0-9_]{1,32}$/.test(code)) return code;
  }
  return "exception";
}

function resolveRepository(repo?: ContactRepository): ContactRepository | null {
  if (repo) return repo;
  if (overrides().repo) return overrides().repo;
  if (!hasSupabase()) return null;
  return createSupabaseContactRepository();
}

async function loadLead(repo: ContactRepository, email: string): Promise<ContactLead | null> {
  return repo.findByEmail(email);
}

async function saveLead(
  repo: ContactRepository,
  input: ContactInput,
): Promise<{ lead: ContactLead; repeat: boolean }> {
  const existing = await loadLead(repo, input.email);
  if (!existing) {
    try {
      const lead = await repo.insertLead(buildLeadInsert(input));
      return { lead, repeat: false };
    } catch (error) {
      if (!(error instanceof DuplicateContactEmail)) throw error;
      const raced = await loadLead(repo, input.email);
      if (!raced) throw error;
      await repo.updateLead(raced.id, buildLeadPatch(input));
      const lead = await loadLead(repo, input.email);
      if (!lead) throw error;
      return { lead, repeat: true };
    }
  }

  await repo.updateLead(existing.id, buildLeadPatch(input));
  const lead = await loadLead(repo, input.email);
  return { lead: lead ?? { ...existing, ...applied(existing, input) }, repeat: true };
}

function applied(existing: ContactLead, input: ContactInput): ContactLead {
  const patch = buildLeadPatch(input);
  return {
    ...existing,
    name: patch.name,
    firstName: patch.first_name,
    lastName: patch.last_name,
    phone: patch.phone ?? existing.phone,
    company: patch.company ?? existing.company,
    consent: patch.consent === true ? true : existing.consent,
  };
}

export async function submitContact(
  raw: unknown,
  deps?: { repo?: ContactRepository; send?: ContactSend },
): Promise<ContactOutcome> {
  const parsed = parseContact(raw);
  if (!parsed.ok) {
    return { status: 400, body: { ok: false, error: "validation", fields: parsed.fields } };
  }

  if (parsed.honeypot) {
    logLeadEvent("lead.honeypot", { page: "/contact" });
    return { status: 200, body: { ok: true, duplicate: false, notified: false } };
  }

  const input = parsed.contact;
  const repo = resolveRepository(deps?.repo);
  if (!repo) {
    logLeadEvent("lead.save_failed", { page: input.page, code: "unconfigured" });
    return {
      status: 503,
      body: { ok: false, error: "storage_unconfigured", message: storageMessage() },
    };
  }

  let saved: { lead: ContactLead; repeat: boolean };
  let submittedAt = new Date();
  try {
    saved = await saveLead(repo, input);
    const inquiry = await repo.insertInquiry(buildInquiryInsert(saved.lead.id, input));
    submittedAt = new Date(inquiry.createdAt);
  } catch (error) {
    logLeadEvent("lead.save_failed", { page: input.page, code: failureCode(error) });
    return {
      status: 503,
      body: { ok: false, error: "storage_unconfigured", message: storageMessage() },
    };
  }

  logLeadEvent(saved.repeat ? "lead.repeat" : "lead.new", { page: input.page });

  const send = deps?.send ?? overrides().send ?? sendEmail;
  const [team] = await Promise.all([
    send(
      contactNotification({
        firstName: input.firstName,
        lastName: input.lastName,
        businessName: input.businessName,
        email: input.email,
        phone: input.phone,
        products: input.products,
        message: input.message,
        page: input.page,
        submittedAt,
        repeat: saved.repeat,
        optedIn: input.marketingConsent,
        consentOnFile: saved.lead.consent,
      }),
    ),
    send(contactReceipt({ to: input.email, firstName: input.firstName })),
  ]);

  return {
    status: 200,
    body: { ok: true, duplicate: saved.repeat, notified: team.sent },
  };
}
