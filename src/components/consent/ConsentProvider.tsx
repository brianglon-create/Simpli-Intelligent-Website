"use client";

import { useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore, createContext, type ReactNode } from "react";
import { currentAttribution } from "@/lib/tracking/attribution";
import { trackingConfig, type ConsentDefault } from "@/lib/tracking/config";
import { effectiveConsent, readGlobalPrivacyControl, type StoredConsent } from "@/lib/tracking/consent";
import { setConsentSnapshot } from "@/lib/tracking/consent-state";
import {
  CONSENT_PENDING,
  notifyConsentChange,
  readConsentSnapshot,
  serverConsentSnapshot,
  subscribeConsent,
  writeStoredConsent,
} from "@/lib/tracking/consent-storage";
import { ensureProviders } from "@/lib/tracking/providers";

type ConsentContextValue = {
  ready: boolean;
  analytics: boolean;
  advertising: boolean;
  gpc: boolean;
  saleSharingOptOut: boolean;
  dismissed: boolean;
  consentDefault: ConsentDefault;
  choicesOpen: boolean;
  openChoices: () => void;
  closeChoices: () => void;
  dismissNotice: () => void;
  allowAll: () => void;
  rejectAll: () => void;
  saveChoices: (choice: { analytics: boolean; advertising: boolean }) => void;
};

type ConsentRecord = {
  stored: StoredConsent | null;
  gpc: boolean;
};

const ConsentContext = createContext<ConsentContextValue | null>(null);

export function useConsent(): ConsentContextValue {
  const value = useContext(ConsentContext);
  if (!value) throw new Error("Privacy choices are only available inside the site frame.");
  return value;
}

function parseRecord(raw: string): ConsentRecord | null {
  if (raw === CONSENT_PENDING) return null;
  return JSON.parse(raw) as ConsentRecord;
}

export function ConsentProvider({ children }: { children: ReactNode }) {
  const consentDefault = trackingConfig().consentDefault;
  const raw = useSyncExternalStore(subscribeConsent, readConsentSnapshot, serverConsentSnapshot);
  const record = useMemo(() => parseRecord(raw), [raw]);
  const ready = record != null;
  const stored = record?.stored ?? null;
  const gpc = record?.gpc ?? false;
  const [choicesOpen, setChoicesOpen] = useState(false);
  const effective = effectiveConsent(stored, gpc, consentDefault);
  // Updated during render so route effects in child components see the choice
  // before they send the first page event. Script tags are still injected in
  // the effect below, and track() injects them again if that effect has not run.
  if (typeof window !== "undefined") {
    setConsentSnapshot(
      ready
        ? {
            ready: true,
            analytics: effective.analytics,
            advertising: effective.advertising,
            gpc,
            saleSharingOptOut: effective.saleSharingOptOut,
          }
        : {
            ready: false,
            analytics: false,
            advertising: false,
            gpc: false,
            saleSharingOptOut: true,
          },
    );
  }

  useEffect(() => {
    if (!ready) return;
    currentAttribution(effective.advertising);
    ensureProviders();
  }, [effective.advertising, effective.analytics, gpc, ready]);

  const persist = useCallback(
    (choice: { analytics: boolean; advertising: boolean; dismissed: boolean }) => {
      const nextGpc = readGlobalPrivacyControl();
      const next: StoredConsent = {
        v: 1,
        analytics: choice.analytics,
        advertising: nextGpc ? false : choice.advertising,
        dismissed: choice.dismissed,
        updatedAt: Date.now(),
      };
      writeStoredConsent(next);
      const nextEffective = effectiveConsent(next, nextGpc, consentDefault);
      setConsentSnapshot({
        ready: true,
        analytics: nextEffective.analytics,
        advertising: nextEffective.advertising,
        gpc: nextGpc,
        saleSharingOptOut: nextEffective.saleSharingOptOut,
      });
      currentAttribution(nextEffective.advertising);
      ensureProviders();
      notifyConsentChange();
    },
    [consentDefault],
  );

  const value = useMemo<ConsentContextValue>(() => {
    const effective = effectiveConsent(stored, gpc, consentDefault);
    return {
      ready,
      analytics: ready ? effective.analytics : false,
      advertising: ready ? effective.advertising : false,
      gpc: ready ? gpc : false,
      saleSharingOptOut: ready ? effective.saleSharingOptOut : true,
      dismissed: effective.dismissed,
      consentDefault,
      choicesOpen,
      openChoices: () => setChoicesOpen(true),
      closeChoices: () => setChoicesOpen(false),
      dismissNotice: () => {
        persist({
          analytics: effective.analytics,
          advertising: effective.advertising,
          dismissed: true,
        });
        setChoicesOpen(false);
      },
      allowAll: () => {
        persist({ analytics: true, advertising: true, dismissed: true });
        setChoicesOpen(false);
      },
      rejectAll: () => {
        persist({ analytics: false, advertising: false, dismissed: true });
        setChoicesOpen(false);
      },
      saveChoices: (choice) => {
        persist({ analytics: choice.analytics, advertising: choice.advertising, dismissed: true });
        setChoicesOpen(false);
      },
    };
  }, [choicesOpen, consentDefault, gpc, persist, ready, setChoicesOpen, stored]);

  return <ConsentContext.Provider value={value}>{children}</ConsentContext.Provider>;
}
