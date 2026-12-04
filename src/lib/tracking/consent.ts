import type { ConsentDefault } from "@/lib/tracking/config";

export const CONSENT_COOKIE = "simpli_privacy";
export const CONSENT_STORAGE_KEY = "simpli_privacy";
/** Six months. The choice survives the visit. */
export const CONSENT_MAX_AGE_SECONDS = 60 * 60 * 24 * 180;

export type StoredConsent = {
  v: 1;
  analytics: boolean;
  advertising: boolean;
  dismissed: boolean;
  updatedAt: number;
};

export type EffectiveConsent = {
  analytics: boolean;
  advertising: boolean;
  /** True when GPC is set or advertising cookies are off. */
  saleSharingOptOut: boolean;
  dismissed: boolean;
};

export function readGlobalPrivacyControl(nav: Navigator | undefined = typeof navigator === "undefined" ? undefined : navigator): boolean {
  if (!nav) return false;
  return (nav as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true;
}

/**
 * US-oriented default is opt-out: tags may load when no choice is stored.
 * GPC always forces advertising off and counts as an opt-out of sale/sharing.
 * It does not, by itself, turn analytics off.
 */
export function effectiveConsent(
  stored: StoredConsent | null,
  gpc: boolean,
  mode: ConsentDefault,
): EffectiveConsent {
  const fallback =
    mode === "opt-in"
      ? { analytics: false, advertising: false }
      : { analytics: true, advertising: true };
  const analytics = stored ? stored.analytics : fallback.analytics;
  const advertising = gpc ? false : stored ? stored.advertising : fallback.advertising;
  return {
    analytics,
    advertising,
    saleSharingOptOut: gpc || !advertising,
    dismissed: stored?.dismissed === true,
  };
}

export function parseStoredConsent(raw: string | null): StoredConsent | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<StoredConsent>;
    if (parsed.v !== 1) return null;
    if (typeof parsed.analytics !== "boolean" || typeof parsed.advertising !== "boolean") return null;
    return {
      v: 1,
      analytics: parsed.analytics,
      advertising: parsed.advertising,
      dismissed: parsed.dismissed === true,
      updatedAt: typeof parsed.updatedAt === "number" ? parsed.updatedAt : 0,
    };
  } catch {
    return null;
  }
}

export function serializeStoredConsent(value: StoredConsent): string {
  return JSON.stringify(value);
}
