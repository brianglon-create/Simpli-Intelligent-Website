import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { legalText, parseLegal } from "@/lib/legal/parse";

const dir = path.join(process.cwd(), "src/content/legal");

describe("legal documents", () => {
  it("keeps every approved line when formatting headings and tables", () => {
    for (const file of readdirSync(dir)) {
      const raw = readFileSync(path.join(dir, file), "utf8");
      const source = raw
        .replace(/\r\n/g, "\n")
        .split("\n")
        .map((line) => line.trim())
        .filter((line) => line.length > 0)
        .join("\n");
      expect(legalText(parseLegal(raw)), file).toBe(source);
      if (file === "privacy.txt") {
        expect(source).toContain("Version 1.2 · Effective December 4, 2026");
        expect(source).toContain("Meta Pixel");
        expect(source).toContain("Google Analytics");
        expect(source).toContain("Your Privacy Choices");
        expect(source).toContain("Global Privacy Control");
      } else {
        expect(source).toContain("Version 1.1 · Effective November 22, 2026");
      }
      expect(source.toLowerCase()).not.toContain("counsel");
      expect(source.toLowerCase()).not.toContain("final draft");
    }
  });
});
