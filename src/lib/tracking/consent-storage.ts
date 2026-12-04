import {
  CONSENT_COOKIE,
  CONSENT_MAX_AGE_SECONDS,
  CONSENT_STORAGE_KEY,
  parseStoredConsent,
  readGlobalPrivacyControl,
  serializeStoredConsent,
  type StoredConsent,
} from "@/lib/tracking/consent";

export const CONSENT_EVENT = "simpli-consent";
export const CONSENT_PENDING = "pending";

function readCookie(name: string): string | null {
  if (typeof document === "undefined" || !document.cookie) return null;
  for (const part of document.cookie.split("; ")) {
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

export function readStoredConsent(): StoredConsent | null {
  if (typeof window === "undefined") return null;
  const raw = readCookie(CONSENT_COOKIE) ?? window.localStorage.getItem(CONSENT_STORAGE_KEY);
  return parseStoredConsent(raw);
}

export function writeStoredConsent(value: StoredConsent): void {
  const raw = serializeStoredConsent(value);
  writeCookie(CONSENT_COOKIE, raw, CONSENT_MAX_AGE_SECONDS);
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, raw);
  } catch {
    /* cookie still holds the choice */
  }
}

export function readConsentSnapshot(): string {
  if (typeof window === "undefined") return CONSENT_PENDING;
  const value = JSON.stringify({
    stored: readStoredConsent(),
    gpc: readGlobalPrivacyControl(),
  });
  return value;
}

export function serverConsentSnapshot(): string {
  return CONSENT_PENDING;
}

export function subscribeConsent(onChange: () => void): () => void {
  window.addEventListener(CONSENT_EVENT, onChange);
  return () => window.removeEventListener(CONSENT_EVENT, onChange);
}

export function notifyConsentChange(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(CONSENT_EVENT));
}
