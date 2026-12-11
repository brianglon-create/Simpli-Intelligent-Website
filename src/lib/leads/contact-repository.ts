import { getSupabaseAdmin } from "@/lib/leads/supabase-store";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ContactInput } from "@/lib/leads/contact-schema";
import {
  contactFullName,
  leadProductInterest,
  type ContactProduct,
} from "@/lib/leads/contact-products";
import { NOT_COLLECTED } from "@/lib/leads/form-kind";
import { STORED_PRODUCT_INTERESTS, type StoredInterest } from "@/lib/leads/types";

export class DuplicateContactEmail extends Error {
  readonly code = "duplicate_email" as const;

  constructor() {
    super("duplicate email");
    this.name = "DuplicateContactEmail";
  }
}

export type ContactLead = {
  id: string;
  email: string;
  name: string;
  company: string;
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
  consent: boolean;
  productInterest: StoredInterest;
  foundingSpot: number | null;
};

export type LeadInsert = {
  name: string;
  first_name: string;
  last_name: string;
  company: string;
  email: string;
  phone: string | null;
  state_province: string;
  current_software: string;
  product_interest: StoredInterest;
  consent: boolean;
  founding_spot: null;
  lead_status: "New";
  source: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
  utm_term: string | null;
  page: string | null;
};

/** Fields a repeat contact may change. Product interest and founding spot are absent on purpose. */
export type LeadPatch = {
  name: string;
  first_name: string;
  last_name: string;
  updated_at: string;
  phone?: string;
  company?: string;
  consent?: true;
};

export type InquiryInsert = {
  lead_id: string;
  form_kind: "contact";
  first_name: string;
  last_name: string;
  business_name: string | null;
  phone: string | null;
  message: string | null;
  product_interests: ContactProduct[];
  marketing_consent: boolean;
  page: string | null;
};

export type StoredInquiry = {
  id: string;
  createdAt: string;
};

export interface ContactRepository {
  findByEmail(email: string): Promise<ContactLead | null>;
  insertLead(row: LeadInsert): Promise<ContactLead>;
  updateLead(id: string, patch: LeadPatch): Promise<void>;
  insertInquiry(row: InquiryInsert): Promise<StoredInquiry>;
}

export function buildLeadInsert(input: ContactInput): LeadInsert {
  return {
    name: input.fullName,
    first_name: input.firstName,
    last_name: input.lastName,
    company: input.businessName ?? NOT_COLLECTED,
    email: input.email,
    phone: input.phone,
    state_province: NOT_COLLECTED,
    current_software: NOT_COLLECTED,
    product_interest: leadProductInterest(input.products),
    consent: input.marketingConsent,
    founding_spot: null,
    lead_status: "New",
    source: input.source,
    utm_source: input.utmSource,
    utm_medium: input.utmMedium,
    utm_campaign: input.utmCampaign,
    utm_content: input.utmContent,
    utm_term: input.utmTerm,
    page: input.page,
  };
}

export function buildLeadPatch(input: ContactInput): LeadPatch {
  const patch: LeadPatch = {
    name: contactFullName(input.firstName, input.lastName),
    first_name: input.firstName,
    last_name: input.lastName,
    updated_at: new Date().toISOString(),
  };
  if (input.phone) patch.phone = input.phone;
  if (input.businessName) patch.company = input.businessName;
  if (input.marketingConsent) patch.consent = true;
  return patch;
}

export function buildInquiryInsert(leadId: string, input: ContactInput): InquiryInsert {
  return {
    lead_id: leadId,
    form_kind: "contact",
    first_name: input.firstName,
    last_name: input.lastName,
    business_name: input.businessName,
    phone: input.phone,
    message: input.message,
    product_interests: input.products,
    marketing_consent: input.marketingConsent,
    page: input.page,
  };
}

export function createMemoryContactRepository(): ContactRepository & {
  leads(): ContactLead[];
  inquiries(): Array<InquiryInsert & StoredInquiry>;
  seed(lead: ContactLead): void;
} {
  const leads = new Map<string, ContactLead>();
  const inquiries: Array<InquiryInsert & StoredInquiry> = [];

  return {
    leads: () => [...leads.values()],
    inquiries: () => inquiries.map((row) => ({ ...row })),
    seed(lead) {
      leads.set(lead.email, lead);
    },
    async findByEmail(email) {
      return leads.get(email) ?? null;
    },
    async insertLead(row) {
      if (leads.has(row.email)) throw new DuplicateContactEmail();
      const lead: ContactLead = {
        id: crypto.randomUUID(),
        email: row.email,
        name: row.name,
        company: row.company,
        firstName: row.first_name,
        lastName: row.last_name,
        phone: row.phone,
        consent: row.consent,
        productInterest: row.product_interest,
        foundingSpot: row.founding_spot,
      };
      leads.set(row.email, lead);
      return lead;
    },
    async updateLead(id, patch) {
      const current = [...leads.values()].find((lead) => lead.id === id);
      if (!current) return;
      const next: ContactLead = {
        ...current,
        name: patch.name,
        firstName: patch.first_name,
        lastName: patch.last_name,
        phone: patch.phone ?? current.phone,
        company: patch.company ?? current.company,
        consent: patch.consent === true ? true : current.consent,
      };
      leads.set(current.email, next);
    },
    async insertInquiry(row) {
      const stored = { ...row, id: crypto.randomUUID(), createdAt: new Date().toISOString() };
      inquiries.push(stored);
      return { id: stored.id, createdAt: stored.createdAt };
    },
  };
}

const LEAD_COLUMNS =
  "id, email, name, company, first_name, last_name, phone, consent, product_interest, founding_spot";

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}

function mapLead(value: unknown): ContactLead {
  const row = asRecord(value);
  if (!row || typeof row.id !== "string" || typeof row.email !== "string") {
    throw new Error("incomplete lead");
  }
  const interest = row.product_interest;
  if (
    typeof interest !== "string" ||
    !(STORED_PRODUCT_INTERESTS as readonly string[]).includes(interest)
  ) {
    throw new Error("incomplete lead");
  }
  const spot = row.founding_spot;
  return {
    id: row.id,
    email: row.email.toLowerCase(),
    name: typeof row.name === "string" ? row.name : "",
    company: typeof row.company === "string" ? row.company : "",
    firstName: text(row.first_name),
    lastName: text(row.last_name),
    phone: text(row.phone),
    consent: row.consent === true,
    productInterest: interest as StoredInterest,
    foundingSpot: typeof spot === "number" ? spot : null,
  };
}

function duplicateOrThrow(error: { code?: string } | null): void {
  if (!error) return;
  if (error.code === "23505") throw new DuplicateContactEmail();
  throw error;
}

export function createSupabaseContactRepository(
  client?: SupabaseClient,
): ContactRepository {
  const supabase = client ?? getSupabaseAdmin();

  return {
    async findByEmail(email) {
      const { data, error } = await supabase
        .from("leads")
        .select(LEAD_COLUMNS)
        .eq("email", email)
        .maybeSingle();
      if (error) throw error;
      return data ? mapLead(data) : null;
    },
    async insertLead(row) {
      const { data, error } = await supabase
        .from("leads")
        .insert(row)
        .select(LEAD_COLUMNS)
        .single();
      duplicateOrThrow(error);
      return mapLead(data);
    },
    async updateLead(id, patch) {
      const { error } = await supabase.from("leads").update(patch).eq("id", id);
      if (error) throw error;
    },
    async insertInquiry(row) {
      const { data, error } = await supabase
        .from("lead_inquiries")
        .insert(row)
        .select("id, created_at")
        .single();
      if (error) throw error;
      const record = asRecord(data);
      if (!record || typeof record.id !== "string") throw new Error("incomplete inquiry");
      return {
        id: record.id,
        createdAt: typeof record.created_at === "string" ? record.created_at : new Date().toISOString(),
      };
    },
  };
}
