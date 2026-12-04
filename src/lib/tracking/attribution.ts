import { getConsentSnapshot } from "@/lib/tracking/consent-state";

export const ATTRIBUTION_COOKIE = "simpli_attr";
export const ATTRIBUTION_STORAGE_KEY = "simpli_attr";
/** Thirty days. Empty values do not overwrite a value already stored. */
export const ATTRIBUTION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

export type Attribution = {
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  utmTerm: string | null;
  utmContent: string | null;
  /** Non-UTM `source` query param already stored on leads. */
  source: string | null;
  fbclid: string | null;
  gclid: string | null;
};

export const EMPTY_ATTRIBUTION: Attribution = {
  utmSource: null,
  utmMedium: null,
  utmCampaign: null,
  utmTerm: null,
  utmContent: null,
  source: null,
  fbclid: null,
  gclid: null,
};

const UTM_FIELDS = [
  ["utm_source", "utmSource"],
  ["utm_medium", "utmMedium"],
  ["utm_campaign", "utmCampaign"],
  ["utm_term", "utmTerm"],
  ["utm_content", "utmContent"],
  ["source", "source"],
] as const;

function clip(value: string | null | undefined): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim().slice(0, 200);
  return trimmed || null;
}

export function attributionFromSearch(search: string, allowClickIds: boolean): Partial<Attribution> {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const next: Partial<Attribution> = {};
  for (const [query, field] of UTM_FIELDS) {
    const value = clip(params.get(query));
    if (value) next[field] = value;
  }
  if (allowClickIds) {
    const fbclid = clip(params.get("fbclid"));
    const gclid = clip(params.get("gclid"));
    if (fbclid) next.fbclid = fbclid;
    if (gclid) next.gclid = gclid;
  }
  return next;
}

export function mergeAttribution(stored: Attribution, incoming: Partial<Attribution>): Attribution {
  return {
    utmSource: incoming.utmSource ?? stored.utmSource,
    utmMedium: incoming.utmMedium ?? stored.utmMedium,
    utmCampaign: incoming.utmCampaign ?? stored.utmCampaign,
    utmTerm: incoming.utmTerm ?? stored.utmTerm,
    utmContent: incoming.utmContent ?? stored.utmContent,
    source: incoming.source ?? stored.source,
    fbclid: incoming.fbclid ?? stored.fbclid,
    gclid: incoming.gclid ?? stored.gclid,
  };
}

export function stripClickIds(attr: Attribution): Attribution {
  return { ...attr, fbclid: null, gclid: null };
}

function parseAttribution(raw: string | null): Attribution {
  if (!raw) return { ...EMPTY_ATTRIBUTION };
  try {
    const parsed = JSON.parse(raw) as Partial<Attribution>;
    return {
      utmSource: clip(parsed.utmSource),
      utmMedium: clip(parsed.utmMedium),
      utmCampaign: clip(parsed.utmCampaign),
      utmTerm: clip(parsed.utmTerm),
      utmContent: clip(parsed.utmContent),
      source: clip(parsed.source),
      fbclid: clip(parsed.fbclid),
      gclid: clip(parsed.gclid),
    };
  } catch {
    return { ...EMPTY_ATTRIBUTION };
  }
}

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const parts = document.cookie ? document.cookie.split("; ") : [];
  for (const part of parts) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    if (part.slice(0, eq) !== name) continue;
    try {
      return decodeURIComponent(part.slice(eq + 1));
    } catch {
      return null;
    }
  }
  return null;
}

function writeCookie(name: string, value: string, maxAge: number): void {
  if (typeof document === "undefined") return;
  const secure = typeof location !== "undefined" && location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${maxAge}; SameSite=Lax${secure}`;
}

function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* private mode and blocked storage still have the cookie when it sticks */
  }
}

export function loadAttribution(): Attribution {
  if (typeof window === "undefined") return { ...EMPTY_ATTRIBUTION };
  return parseAttribution(readCookie(ATTRIBUTION_COOKIE) ?? readStorage(ATTRIBUTION_STORAGE_KEY));
}

export function persistAttribution(attr: Attribution): void {
  const raw = JSON.stringify(attr);
  writeCookie(ATTRIBUTION_COOKIE, raw, ATTRIBUTION_MAX_AGE_SECONDS);
  writeStorage(ATTRIBUTION_STORAGE_KEY, raw);
}

function clickIdsAllowed(): boolean {
  const consent = getConsentSnapshot();
  return consent.ready && consent.advertising;
}

/**
 * Reads the landing query string, merges it into the 30-day first-party record,
 * and returns the record. fbclid and gclid are stored only when advertising
 * consent allows them. Turning that consent off clears both.
 */
export function currentAttribution(allowClickIds: boolean = clickIdsAllowed()): Attribution {
  if (typeof window === "undefined") return { ...EMPTY_ATTRIBUTION };
  const stored = allowClickIds ? loadAttribution() : stripClickIds(loadAttribution());
  const incoming = attributionFromSearch(window.location.search, allowClickIds);
  const merged = allowClickIds ? mergeAttribution(stored, incoming) : stripClickIds(mergeAttribution(stored, incoming));
  persistAttribution(merged);
  return merged;
}

/** Fields Operate's public checkout schema already accepts inside `source`. */
export function operateCheckoutSource(attr: Attribution): Record<string, string> {
  const source: Record<string, string> = {};
  const put = (key: string, value: string | null) => {
    if (!value) return;
    if (!/^[a-z0-9_]{1,40}$/i.test(key)) return;
    const trimmed = value.trim().slice(0, 200);
    if (!trimmed) return;
    source[key] = trimmed;
  };
  put("utm_source", attr.utmSource);
  put("utm_medium", attr.utmMedium);
  put("utm_campaign", attr.utmCampaign);
  put("utm_term", attr.utmTerm);
  put("utm_content", attr.utmContent);
  put("fbclid", attr.fbclid);
  put("gclid", attr.gclid);
  if (!source.utm_source) source.utm_source = "site";
  return source;
}

export function campaignPayload(attr: Attribution): {
  source: string | null;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  utmContent: string | null;
  utmTerm: string | null;
  fbclid: string | null;
  gclid: string | null;
} {
  return {
    source: attr.source,
    utmSource: attr.utmSource,
    utmMedium: attr.utmMedium,
    utmCampaign: attr.utmCampaign,
    utmContent: attr.utmContent,
    utmTerm: attr.utmTerm,
    fbclid: attr.fbclid,
    gclid: attr.gclid,
  };
}
