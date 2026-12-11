import { EMAIL_ONLY_NAME, NOT_COLLECTED } from "@/lib/leads/form-kind";
import type { LeadInput, StoredLead } from "@/lib/leads/types";

function keptText(incoming: string, current: string, placeholder: string): string {
  const next = incoming.trim();
  if (!next || next === placeholder) return current;
  return next;
}

function keptOptional(incoming: string | null, current: string | null): string | null {
  if (incoming == null) return current;
  const next = incoming.trim();
  return next ? next : current;
}

/**
 * Fold a repeat submission onto the existing lead.
 * Keeps the same row: id, email, createdAt, status, product interest, and
 * founding spot stay put. Email-only placeholders do not wipe a name,
 * business, region, or software already stored.
 */
export function mergeRepeatSubmission(existing: StoredLead, input: LeadInput): StoredLead {
  return {
    ...existing,
    name: keptText(input.name, existing.name, EMAIL_ONLY_NAME),
    company: keptText(input.company, existing.company, NOT_COLLECTED),
    stateProvince: keptText(input.stateProvince, existing.stateProvince, NOT_COLLECTED),
    currentSoftware: keptText(input.currentSoftware, existing.currentSoftware, NOT_COLLECTED),
    reportCount: keptOptional(input.reportCount, existing.reportCount),
    narrativeLibrarySize: keptOptional(
      input.narrativeLibrarySize,
      existing.narrativeLibrarySize,
    ),
    source: keptOptional(input.source, existing.source),
    utmSource: keptOptional(input.utmSource, existing.utmSource),
    utmMedium: keptOptional(input.utmMedium, existing.utmMedium),
    utmCampaign: keptOptional(input.utmCampaign, existing.utmCampaign),
    utmContent: keptOptional(input.utmContent, existing.utmContent),
    utmTerm: keptOptional(input.utmTerm, existing.utmTerm),
    page: keptOptional(input.page, existing.page),
  };
}

/** Columns written on a repeat. Email, interest, and founding spot are omitted. */
export function repeatRowPatch(lead: StoredLead, submittedAt: Date = new Date()) {
  return {
    name: lead.name,
    company: lead.company,
    state_province: lead.stateProvince,
    current_software: lead.currentSoftware,
    report_count: lead.reportCount,
    narrative_library_size: lead.narrativeLibrarySize,
    source: lead.source,
    utm_source: lead.utmSource,
    utm_medium: lead.utmMedium,
    utm_campaign: lead.utmCampaign,
    utm_content: lead.utmContent,
    utm_term: lead.utmTerm,
    page: lead.page,
    updated_at: submittedAt.toISOString(),
  };
}
