import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EmailUpdatesForm } from "@/components/forms/EmailUpdatesForm";
import { ReachLanding } from "@/components/marketing/ReachLanding";

function mockLeadSuccess() {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      Response.json({
        ok: true,
        duplicate: false,
        upgraded: false,
        interest: "reach",
        foundingSpot: null,
        foundingPrice: null,
        foundingClosed: false,
        notified: false,
      }),
    ),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Simpli Reach landing page", () => {
  it("leads with the approved headline and the Simpli Reach lockup", () => {
    render(<ReachLanding />);
    expect(
      screen.getByRole("heading", { level: 1, name: "Grow Your Business. Not Your Workload." }),
    ).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Simpli Reach" })).toHaveAttribute(
      "src",
      "/brand/simpli-reach-lockup-light.svg",
    );
    expect(screen.getAllByText("Coming soon").length).toBeGreaterThan(0);
  });

  it("labels the existing-customer pillar as future functionality", () => {
    render(<ReachLanding />);
    expect(screen.getByRole("heading", { name: "Reach new customers" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Reach your existing customers" })).toBeInTheDocument();
    expect(screen.getByText(/depends on simpli operate/i)).toBeInTheDocument();
  });

  it("covers the four content ways, owner approval, and where posts go", () => {
    render(<ReachLanding />);
    for (const name of ["Ideas", "Photos", "Graphics", "Video"]) {
      expect(screen.getByRole("heading", { name })).toBeInTheDocument();
    }
    expect(
      screen.getByRole("heading", { name: /you approve everything before it goes out/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Facebook" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Instagram" })).toBeInTheDocument();
    const planned = screen.getByRole("heading", { name: "Planned integrations" }).parentElement!;
    expect(planned).toHaveTextContent("TikTok");
    expect(planned).toHaveTextContent("Google Business");
  });

  it("uses the email-only updates form for Simpli Reach", () => {
    render(<ReachLanding />);
    expect(screen.getByRole("heading", { name: "Get Simpli Reach updates" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: /^email$/i })).toBeRequired();
    expect(screen.queryByText(/current inspection software/i)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /send me simpli reach updates/i })).toBeInTheDocument();
    for (const link of screen.getAllByRole("link", { name: /have questions\? contact us/i })) {
      expect(link).toHaveAttribute("href", "/contact?product=reach");
    }
  });

  it("shows no price and none of the blocked wording", () => {
    const { container } = render(<ReachLanding />);
    const text = container.textContent ?? "";
    expect(text).not.toMatch(/\$\d/);
    expect(text).not.toMatch(/\bAI\b/);
    expect(text).not.toMatch(/simpli grow/i);
    expect(text).not.toMatch(/\bminutes?\b/i);
    expect(text).not.toMatch(/unlimited/i);
    expect(text).not.toMatch(/north star/i);
  });
});

describe("updates form confirmation", () => {
  async function submit(product: "reach" | "check" | "archive") {
    mockLeadSuccess();
    const user = userEvent.setup();
    render(<EmailUpdatesForm page={`/${product}`} product={product} />);
    await user.type(screen.getByRole("textbox", { name: /^email$/i }), "owner@example.com");
    await user.click(screen.getByRole("checkbox"));
    await user.click(screen.getByRole("button"));
    await screen.findByRole("status");
  }

  it("does not send Simpli Reach signups to Simpli Check", async () => {
    await submit("reach");
    expect(screen.queryByRole("link", { name: /read about simpli check/i })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /see all simpli intelligent products/i })).toHaveAttribute(
      "href",
      "/#products",
    );
  });

  it("keeps the Simpli Check and Simpli Archive confirmation unchanged", async () => {
    await submit("check");
    expect(screen.getByRole("link", { name: /read about simpli check/i })).toHaveAttribute("href", "/check");
  });

  it("keeps the Simpli Archive confirmation unchanged", async () => {
    await submit("archive");
    expect(screen.getByRole("link", { name: /read about simpli check/i })).toHaveAttribute("href", "/check");
  });
});
