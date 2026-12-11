export type LeadLogEvent =
  | "lead.new"
  | "lead.repeat"
  | "lead.honeypot"
  | "lead.rate_limited"
  | "lead.origin_rejected"
  | "lead.email_failed"
  | "lead.repeat_update_failed"
  | "lead.save_failed";

const PURPOSES = new Set(["notify", "confirmation", "threshold"]);

export type LeadLogFields = {
  page?: string | null;
  purpose?: string | null;
  reason?: string | null;
  status?: number | null;
  code?: string | null;
};

/**
 * One JSON line for a lead event. Page is included only when it is a short
 * site path. Names, emails, phone numbers, messages, and other form fields
 * are never written.
 */
export function logLeadEvent(event: LeadLogEvent, fields: LeadLogFields = {}): void {
  const record: Record<string, string | number> = { event };
  const page = safePage(fields.page);
  if (page) record.page = page;
  if (fields.purpose && PURPOSES.has(fields.purpose)) record.purpose = fields.purpose;
  if (fields.reason && /^[a-z0-9_]{1,32}$/.test(fields.reason)) record.reason = fields.reason;
  if (
    typeof fields.status === "number" &&
    Number.isInteger(fields.status) &&
    fields.status >= 100 &&
    fields.status <= 599
  ) {
    record.status = fields.status;
  }
  if (fields.code && /^[A-Za-z0-9_]{1,32}$/.test(fields.code)) record.code = fields.code;

  const line = JSON.stringify(record);
  if (
    event === "lead.email_failed" ||
    event === "lead.repeat_update_failed" ||
    event === "lead.save_failed"
  ) {
    console.error(line);
    return;
  }
  if (
    event === "lead.honeypot" ||
    event === "lead.rate_limited" ||
    event === "lead.origin_rejected"
  ) {
    console.warn(line);
    return;
  }
  console.info(line);
}

function safePage(value: string | null | undefined): string | undefined {
  if (typeof value !== "string") return undefined;
  const page = value.trim();
  if (!page || page.length > 80) return undefined;
  if (!/^\/[A-Za-z0-9/_-]*$/.test(page)) return undefined;
  return page;
}
