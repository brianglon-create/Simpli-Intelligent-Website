import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Lockup } from "@/components/brand/Lockup";

describe("brand lockup", () => {
  it("uses the approved light-background product lockup", () => {
    render(<Lockup product="check" surface="light" />);
    expect(screen.getByRole("img", { name: "Simpli Check" })).toHaveAttribute(
      "src",
      "/brand/simpli-check-lockup-light.svg",
    );
  });

  it("uses the dark-background master lockup on dark surfaces", () => {
    render(<Lockup product="intelligent" surface="dark" />);
    expect(screen.getByRole("img", { name: "Simpli Intelligent" })).toHaveAttribute(
      "src",
      "/brand/simpli-intelligent-lockup-dark.svg",
    );
  });
});
