import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { ConsentControls, PrivacyChoicesLink } from "@/components/consent/ConsentControls";
import { ConsentProvider } from "@/components/consent/ConsentProvider";
import { CONSENT_COOKIE, CONSENT_STORAGE_KEY } from "@/lib/tracking/consent";
import { getConsentSnapshot, resetConsentSnapshot } from "@/lib/tracking/consent-state";
import { resetProvidersForTests } from "@/lib/tracking/providers";
import { resetTrackingForTests } from "@/lib/tracking/track";

function clearChoice() {
  window.localStorage.removeItem(CONSENT_STORAGE_KEY);
  document.cookie = `${CONSENT_COOKIE}=; Path=/; Max-Age=0`;
}

function renderChoices() {
  return render(
    <ConsentProvider>
      <ul>
        <PrivacyChoicesLink />
      </ul>
      <ConsentControls />
    </ConsentProvider>,
  );
}

describe("privacy choices", () => {
  afterEach(() => {
    clearChoice();
    resetConsentSnapshot();
    resetTrackingForTests();
    resetProvidersForTests();
    Object.defineProperty(navigator, "globalPrivacyControl", {
      configurable: true,
      value: undefined,
    });
  });

  it("shows the notice and saves an advertising opt-out from the footer control", async () => {
    const user = userEvent.setup();
    renderChoices();
    expect(await screen.findByRole("region", { name: "Cookie notice" })).toBeInTheDocument();
    await user.click(screen.getAllByRole("button", { name: "Your Privacy Choices" })[0]);
    expect(screen.getByRole("dialog", { name: "Your Privacy Choices" })).toBeInTheDocument();
    const boxes = screen.getAllByRole("checkbox");
    expect(boxes).toHaveLength(2);
    await user.click(boxes[1]);
    await user.click(screen.getByRole("button", { name: "Save choices" }));
    expect(getConsentSnapshot()).toMatchObject({ ready: true, analytics: true, advertising: false });
    expect(screen.queryByRole("region", { name: "Cookie notice" })).not.toBeInTheDocument();
  });

  it("locks advertising off when Global Privacy Control is set", async () => {
    Object.defineProperty(navigator, "globalPrivacyControl", {
      configurable: true,
      value: true,
    });
    const user = userEvent.setup();
    renderChoices();
    expect(await screen.findByRole("region", { name: "Cookie notice" })).toBeInTheDocument();
    await user.click(screen.getAllByRole("button", { name: "Your Privacy Choices" })[0]);
    expect(screen.getByText(/opt-out of advertising cookies and of sale or sharing/i)).toBeInTheDocument();
    const boxes = screen.getAllByRole("checkbox");
    expect(boxes[1]).toBeDisabled();
    expect(boxes[1]).not.toBeChecked();
    expect(getConsentSnapshot().advertising).toBe(false);
    expect(getConsentSnapshot().saleSharingOptOut).toBe(true);
  });
});
