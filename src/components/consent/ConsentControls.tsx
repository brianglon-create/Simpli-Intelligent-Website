"use client";

import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { useConsent } from "@/components/consent/ConsentProvider";
import { trackPageEffects } from "@/lib/tracking/track";

const compactPrimary =
  "inline-flex items-center justify-center rounded-md bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navy-mid";
const compactSecondary =
  "inline-flex items-center justify-center rounded-md border border-border bg-white px-4 py-2 text-sm font-semibold text-navy hover:bg-blue-soft";

export function PrivacyChoicesLink() {
  const { openChoices } = useConsent();
  return (
    <li>
      <button
        type="button"
        onClick={openChoices}
        className="bg-transparent p-0 text-left text-sm font-medium text-navy hover:text-blue"
      >
        Your Privacy Choices
      </button>
    </li>
  );
}

export function ConsentBannerSpacer() {
  const { ready, dismissed } = useConsent();
  if (!ready || dismissed) return null;
  return <div className="h-40 sm:h-28" aria-hidden="true" />;
}

export function RouteTracker() {
  const pathname = usePathname() ?? "/";
  const { ready, analytics, advertising } = useConsent();
  const allowed = analytics || advertising;
  useEffect(() => {
    if (!ready || !allowed) return;
    trackPageEffects(pathname);
  }, [allowed, pathname, ready]);
  return null;
}

export function ConsentBanner() {
  const { ready, dismissed, consentDefault, openChoices, dismissNotice, allowAll, rejectAll } = useConsent();
  if (!ready || dismissed) return null;
  const optIn = consentDefault === "opt-in";
  return (
    <div
      role="region"
      aria-label="Cookie notice"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-white"
    >
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <p className="text-sm leading-relaxed text-muted">
          {optIn
            ? "Cookies that measure visits and ads stay off until you allow them."
            : "We use cookies to measure visits and ads on this marketing site. You can turn analytics and advertising cookies off."}{" "}
          <a href="/legal/privacy" className="font-medium text-navy underline-offset-2 hover:underline">
            Privacy policy
          </a>
        </p>
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
          <button type="button" className={compactSecondary} onClick={openChoices}>
            Your Privacy Choices
          </button>
          {optIn ? (
            <>
              <button type="button" className={compactSecondary} onClick={rejectAll}>
                Don&apos;t allow
              </button>
              <button type="button" className={compactPrimary} onClick={allowAll}>
                Allow
              </button>
            </>
          ) : (
            <button type="button" className={compactPrimary} onClick={dismissNotice}>
              OK
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function PrivacyChoiceForm() {
  const consent = useConsent();
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);
  const [analytics, setAnalytics] = useState(consent.analytics);
  const [advertising, setAdvertising] = useState(consent.gpc ? false : consent.advertising);

  useEffect(() => {
    closeRef.current?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") consent.closeChoices();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [consent]);

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-navy/40 p-4 sm:items-center"
      onClick={consent.closeChoices}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-md border border-border bg-white p-5 sm:p-6"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id={titleId} className="font-display text-2xl font-semibold text-navy">
          Your Privacy Choices
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          Choose which cookies this browser allows. Necessary cookies stay on so the site and forms can work.
        </p>
        {consent.gpc ? (
          <p className="mt-3 text-sm leading-relaxed text-navy">
            Your browser sent Global Privacy Control. We treat that as an opt-out of advertising cookies and of sale
            or sharing.
          </p>
        ) : null}
        <div className="mt-5 space-y-4">
          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              className="mt-1 h-4 w-4 accent-navy"
              checked={analytics}
              onChange={(event) => setAnalytics(event.target.checked)}
            />
            <span>
              <span className="block text-sm font-semibold text-navy">Analytics cookies</span>
              <span className="mt-1 block text-sm leading-relaxed text-muted">
                Measure which pages are visited. The page path and product category may be sent to Google Analytics.
              </span>
            </span>
          </label>
          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              className="mt-1 h-4 w-4 accent-navy"
              checked={advertising}
              disabled={consent.gpc}
              onChange={(event) => setAdvertising(event.target.checked)}
            />
            <span>
              <span className="block text-sm font-semibold text-navy">Advertising cookies</span>
              <span className="mt-1 block text-sm leading-relaxed text-muted">
                Measure pages, successful signups, and order starts, and measure or retarget ads. The page path and
                product category may be sent to Meta. Names, email addresses, phone numbers, and form entries are not.
              </span>
            </span>
          </label>
        </div>
        <p className="mt-4 text-sm text-muted">
          <a href="/legal/privacy" className="font-medium text-navy underline-offset-2 hover:underline">
            Privacy policy
          </a>
        </p>
        <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-end">
          <button ref={closeRef} type="button" className={compactSecondary} onClick={consent.closeChoices}>
            Close
          </button>
          <button
            type="button"
            className={compactPrimary}
            onClick={() => consent.saveChoices({ analytics, advertising })}
          >
            Save choices
          </button>
        </div>
      </div>
    </div>
  );
}

export function PrivacyChoicesDialog() {
  const { choicesOpen } = useConsent();
  if (!choicesOpen) return null;
  return <PrivacyChoiceForm />;
}

export function ConsentControls() {
  return (
    <>
      <ConsentBanner />
      <PrivacyChoicesDialog />
      <RouteTracker />
    </>
  );
}
