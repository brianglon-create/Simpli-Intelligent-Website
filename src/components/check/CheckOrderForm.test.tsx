import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { CheckOrderForm, failureMessage, OrderForm, orderContactHref } from "@/components/check/CheckOrderForm";
import { ArchiveLanding } from "@/components/marketing/ArchiveLanding";
import { CheckLanding } from "@/components/marketing/CheckLanding";

describe("Check order form", () => {
  it("shows the Early Adopter total and the agreement line", () => {
    render(<CheckOrderForm />);
    expect(screen.getByText(/early adopter/i)).toBeInTheDocument();
    expect(screen.getByText(/\$49 × 1 = \$49 per month/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /simpli check agreement/i })).toHaveAttribute("href", "/legal");
  });

  it("shows field errors and does not offer checkout for 5 or more inspectors", async () => {
    const user = userEvent.setup();
    render(<CheckOrderForm />);
    await user.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByText(/enter a first name/i)).toBeInTheDocument();
    expect(screen.getByText(/at least 10 digits/i)).toBeInTheDocument();
    expect(screen.getByText(/5-digit zip code/i)).toBeInTheDocument();
    expect(screen.getByText(/complete the security check/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "5+" }));
    expect(screen.getByRole("link", { name: /contact us for 5 or more inspectors/i })).toHaveAttribute(
      "href",
      "/contact?product=check",
    );
    expect(screen.queryByRole("button", { name: "Continue" })).not.toBeInTheDocument();
    expect(screen.queryByText(/\$49 ×/)).not.toBeInTheDocument();
  });
});

describe("Operate error copy", () => {
  it("uses the product-specific messages for seats and an existing subscription", () => {
    expect(failureMessage("simpli_check", "seats_out_of_range")).toBe("Choose 1 to 4 inspectors.");
    expect(failureMessage("simpli_archive", "seats_out_of_range")).toBe(
      "Something went wrong, refresh and try again.",
    );
    expect(failureMessage("simpli_check", "already_subscribed")).toBe(
      "Your company already has Simpli Check. Sign in or contact us.",
    );
    expect(failureMessage("simpli_archive", "already_subscribed")).toBe(
      "Your company already has Simpli Check or Simpli Archive. Contact us to add Simpli Archive to your account.",
    );
    expect(failureMessage("simpli_check", "order_pending")).toBe(
      "An unpaid order is already waiting. Check your email for the order link, or contact us.",
    );
    expect(failureMessage("simpli_archive", "unavailable")).toBe(
      "Simpli Archive checkout is unavailable right now. Email hello@simpliintelligent.com and we'll help you start.",
    );
    expect(failureMessage("simpli_check", "unavailable")).toBe(
      "Simpli Check checkout is unavailable right now. Email hello@simpliintelligent.com and we'll help you start.",
    );
  });
});

describe("Simpli Archive order form", () => {
  it("shows the standalone price, hides the seat picker, and does not claim the order is done", () => {
    render(<OrderForm product="simpli_archive" />);
    expect(screen.getByText("$29 for the first month, then $9.99 per month")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "5+" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /simpli archive agreement/i })).toHaveAttribute("href", "/legal");
    expect(screen.queryByText(/subscribed/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/order created/i)).not.toBeInTheDocument();
  });
});

describe("buy buttons", () => {
  it("opens the Simpli Check order form and emails about the add-on", () => {
    render(<CheckLanding />);
    const checkLinks = screen.getAllByRole("link", { name: /get simpli check/i });
    expect(checkLinks.length).toBeGreaterThan(0);
    for (const link of checkLinks) {
      expect(link).toHaveAttribute("href", "/check/order");
    }
    expect(
      screen.getByRole("link", { name: /already a simpli check customer\? contact us to add simpli archive/i }),
    ).toHaveAttribute("href", "/contact?product=archive");
    expect(orderContactHref("simpli_archive")).toBe("/contact?product=archive");
    expect(orderContactHref("simpli_check")).toBe("/contact?product=check");
    expect(screen.queryByText(/not connected on this draft/i)).not.toBeInTheDocument();
  });

  it("opens the standalone Simpli Archive order form", () => {
    render(<ArchiveLanding />);
    const links = screen.getAllByRole("link", { name: /^get simpli archive$/i });
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) {
      expect(link).toHaveAttribute("href", "/archive/order");
    }
    expect(
      screen.getByRole("link", { name: /already a simpli check customer\? contact us to add simpli archive/i }),
    ).toHaveAttribute("href", "/contact?product=archive");
    expect(screen.queryByText(/checkout is not connected/i)).not.toBeInTheDocument();
  });
});
