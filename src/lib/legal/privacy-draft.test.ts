import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("privacy policy draft", () => {
  it("matches the on-site policy and stays marked for review", () => {
    const policy = readFileSync(path.join(process.cwd(), "src/content/legal/privacy.txt"), "utf8")
      .replace(/\r\n/g, "\n")
      .trim();
    const draft = readFileSync(path.join(process.cwd(), "docs/privacy-policy-draft-v1.2.md"), "utf8").replace(
      /\r\n/g,
      "\n",
    );
    const start = draft.indexOf("<!-- POLICY_TEXT_START -->");
    const end = draft.indexOf("<!-- POLICY_TEXT_END -->");
    const embedded = draft.slice(start + "<!-- POLICY_TEXT_START -->".length, end).trim();
    expect(embedded).toBe(policy);
    expect(draft.toLowerCase()).toContain("pending founder approval and legal review");
    expect(draft.toLowerCase()).not.toContain("this policy complies");
    expect(draft).toContain("NEXT_PUBLIC_CONSENT_DEFAULT=opt-in");
    expect(draft).toContain("Version 1.2 · Effective December 4, 2026");
  });
});
