import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ContactForm } from "@/components/forms/ContactForm";
import { ArchiveLanding } from "@/components/marketing/ArchiveLanding";
import { CheckLanding } from "@/components/marketing/CheckLanding";
import { ComingSoonLanding } from "@/components/marketing/ComingSoonLanding";
import { HorizonLanding } from "@/components/marketing/HorizonLanding";

describe("contact form", () => {
  it("asks for a name and email, labels coming-soon products, and leaves marketing off", () => {
    render(<ContactForm initialProducts={["archive"]} />);
    expect(screen.getByRole("textbox", { name: /first name/i })).toBeRequired();
    expect(screen.getByRole("textbox", { name: /last name/i })).toBeRequired();
    expect(screen.getByRole("textbox", { name: /^email$/i })).toBeRequired();
    expect(screen.getByRole("textbox", { name: /business name/i })).not.toBeRequired();
    expect(screen.getByRole("textbox", { name: /^phone/i })).not.toBeRequired();
    expect(screen.getByRole("textbox", { name: /^message/i })).not.toBeRequired();
    expect(screen.getByRole("checkbox", { name: /simpli archive/i })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: /simpli check/i })).not.toBeChecked();
    expect(screen.getByRole("checkbox", { name: /simpli operate/i })).not.toBeChecked();
    expect(screen.getAllByText("Coming soon").length).toBeGreaterThan(0);
    expect(screen.getByRole("checkbox", { name: /also email me product updates/i })).not.toBeChecked();
    expect(screen.getByRole("button", { name: /send message/i })).toBeInTheDocument();
  });
});

describe("product contact links", () => {
  it("points each product page at a preselected contact form", () => {
    const check = render(<CheckLanding />);
    const checkLinks = screen.getAllByRole("link", { name: /have questions\? contact us/i });
    expect(checkLinks.length).toBeGreaterThan(0);
    for (const link of checkLinks) {
      expect(link).toHaveAttribute("href", "/contact?product=check");
    }
    expect(screen.getByRole("button", { name: /send me simpli check updates/i })).toBeInTheDocument();
    check.unmount();

    const archive = render(<ArchiveLanding />);
    expect(screen.getByRole("link", { name: /have questions\? contact us/i })).toHaveAttribute(
      "href",
      "/contact?product=archive",
    );
    expect(screen.getByRole("button", { name: /send me simpli archive updates/i })).toBeInTheDocument();
    archive.unmount();

    const horizon = render(<HorizonLanding />);
    expect(screen.getByRole("link", { name: /have questions\? contact us/i })).toHaveAttribute(
      "href",
      "/contact?product=archive",
    );
    horizon.unmount();

    render(
      <ComingSoonLanding
        productName="Simpli Reach"
        description="A growth workspace."
        interest="reach"
        page="/reach"
      />,
    );
    expect(screen.getByRole("link", { name: /have questions\? contact us/i })).toHaveAttribute(
      "href",
      "/contact?product=reach",
    );
  });
});
