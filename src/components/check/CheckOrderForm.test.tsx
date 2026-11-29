import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { CheckOrderForm, OrderForm } from "@/components/check/CheckOrderForm";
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
      "/#contact",
    );
    expect(screen.queryByRole("button", { name: "Continue" })).not.toBeInTheDocument();
    expect(screen.queryByText(/\$49 ×/)).not.toBeInTheDocument();
  });
});

describe("Simpli Archive order form", () => {
  it("shows the standalone price, hides the seat picker, and does not claim the order is done", () => {
    render(<OrderForm product="simpli_archive" />);
    expect(screen.getByText("$29 first month, then $9.99/month")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "5+" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /simpli archive agreement/i })).toHaveAttribute("href", "/legal");
    expect(screen.queryByText(/subscribed/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/order created/i)).not.toBeInTheDocument();
  });
});

describe("buy buttons", () => {
  it("opens the Simpli Check order form and sends the add-on to contact", () => {
    render(<CheckLanding />);
    const checkLinks = screen.getAllByRole("link", { name: /get simpli check/i });
    expect(checkLinks.length).toBeGreaterThan(0);
    for (const link of checkLinks) {
      expect(link).toHaveAttribute("href", "/check/order");
    }
    expect(
      screen.getByRole("link", { name: /already a simpli check customer\? contact us to add simpli archive/i }),
    ).toHaveAttribute("href", "/#contact");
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
    ).toHaveAttribute("href", "/#contact");
    expect(screen.queryByText(/checkout is not connected/i)).not.toBeInTheDocument();
  });
});
