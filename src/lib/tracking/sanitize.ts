import { isPageCategory, safePath, type PageCategory } from "@/lib/tracking/events";

/**
 * Params that may be sent to Meta or Google.
 * Anything else is dropped, including names, emails, phones, addresses, and form fields.
 */
export type SanitizedParams = {
  page_path?: string;
  page_category?: PageCategory;
  content_name?: "Simpli Check" | "Simpli Archive" | "Horizon migration";
  content_category?: "Inspection Software" | "Report History" | "Migration";
  content_id?: "simpli_check" | "simpli_archive" | "horizon";
};

const CONTENT_NAMES = new Set(["Simpli Check", "Simpli Archive", "Horizon migration"]);
const CONTENT_CATEGORIES = new Set(["Inspection Software", "Report History", "Migration"]);
const CONTENT_IDS = new Set(["simpli_check", "simpli_archive", "horizon"]);

const BLOCKED_VALUE = /@|\b\d{3}[-.\s]?\d{3}[-.\s]?\d{4}\b/i;

export function sanitizeParams(input: Record<string, unknown> | undefined): SanitizedParams {
  if (!input) return {};
  const out: SanitizedParams = {};
  if (typeof input.page_path === "string") out.page_path = safePath(input.page_path);
  if (typeof input.page_category === "string" && isPageCategory(input.page_category)) {
    out.page_category = input.page_category;
  }
  if (typeof input.content_name === "string" && CONTENT_NAMES.has(input.content_name) && !BLOCKED_VALUE.test(input.content_name)) {
    out.content_name = input.content_name as SanitizedParams["content_name"];
  }
  if (
    typeof input.content_category === "string" &&
    CONTENT_CATEGORIES.has(input.content_category) &&
    !BLOCKED_VALUE.test(input.content_category)
  ) {
    out.content_category = input.content_category as SanitizedParams["content_category"];
  }
  if (typeof input.content_id === "string" && CONTENT_IDS.has(input.content_id)) {
    out.content_id = input.content_id as SanitizedParams["content_id"];
  }
  return out;
}
