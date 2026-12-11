import { describe, expect, it, vi } from "vitest";
import { createMemoryStore } from "@/lib/leads/memory-store";
import { repeatRowPatch } from "@/lib/leads/repeat";
import { createUnconfiguredStore } from "@/lib/leads/store";
import { submitLead } from "@/lib/leads/submit";
import type { OutboundEmail } from "@/lib/leads/notify";

const base = {
  name: "Jane Doe",
  company: "North Example Inspections",
  email: "jane@example.com",
  stateProvince: "Indiana",
  software: "horizon",
  interest: "check",
  consent: true,
  page: "/horizon",
  source: "internachi",
  utmCampaign: "dec15",
};

function recorder() {
  const messages: OutboundEmail[] = [];
  return {
    messages,
    send: async (message: OutboundEmail) => {
      messages.push(message);
      return { sent: true as const };
    },
  };
}

describe("submitLead", () => {
  it("counts Check signups, alerts at the thresholds, and closes at 100", async () => {
    const store = createMemoryStore();
    const { messages, send } = recorder();

    for (let index = 0; index < 100; index += 1) {
      const outcome = await submitLead(
        { ...base, email: `inspector${index}@example.com`, name: `Inspector ${index}` },
        { store, send },
      );
      expect(outcome.status).toBe(200);
      if (outcome.status !== 200) return;
      expect(outcome.body.foundingSpot).toBe(index + 1);
    }

    const status = await store.status();
    expect(status).toMatchObject({ count: 100, closed: true, configured: true });
    expect(
      messages
        .map((message) => message.subject)
        .filter((subject) => subject.startsWith("Simpli Check Early Adopter spots")),
    ).toEqual([
      "Simpli Check Early Adopter spots: 40 of the first 50 ($49/month)",
      "Simpli Check Early Adopter spots: 50 of the first 50 ($49/month)",
      "Simpli Check Early Adopter spots: 40 of the next 50 (spots 51-100) ($69/month)",
      "Simpli Check Early Adopter spots: 50 of the next 50 (spots 51-100) ($69/month)",
    ]);

    const extra = await submitLead(
      { ...base, email: "late@example.com" },
      { store, send },
    );
    expect(extra.status).toBe(200);
    if (extra.status !== 200) return;
    expect(extra.body.foundingSpot).toBeNull();
    expect(extra.body.foundingClosed).toBe(true);
    expect((await store.status()).count).toBe(100);
  });

  it("does not spend founding spots on Archive or Operate", async () => {
    const store = createMemoryStore();
    const { send } = recorder();
    await submitLead({ ...base, interest: "archive", email: "a@example.com" }, { store, send });
    await submitLead({ ...base, interest: "operate", email: "b@example.com" }, { store, send });
    expect((await store.status()).count).toBe(0);
  });

  it("puts campaign fields in the internal notification", async () => {
    const store = createMemoryStore();
    const { messages, send } = recorder();
    const outcome = await submitLead(base, { store, send });
    expect(outcome.status).toBe(200);
    const brian = messages.find((message) => message.subject.startsWith("New signup"));
    expect(brian?.text).toContain("dec15");
    expect(brian?.text).toContain("internachi");
    expect(brian?.text).toContain("Lead status: New");
    expect(brian?.text).toContain("Submission: New");
    expect(brian?.text).toMatch(/^Page: \/horizon$/m);
    expect(brian?.text).toMatch(/Submitted: .+ ET/);
    expect(brian?.text).toContain("Early Adopter spot: 1 of the first 50 ($49/month)");
    expect(brian?.text).toMatch(/Signed up: .+ ET/);
    expect(brian?.text).not.toMatch(/Signed up: \d{4}-\d{2}-\d{2}T/);
    expect(brian?.text).not.toMatch(/your wording/i);
  });

  it("upgrades an Archive signup into the next founding spot", async () => {
    const store = createMemoryStore();
    const { messages, send } = recorder();
    await submitLead({ ...base, interest: "archive" }, { store, send });
    const outcome = await submitLead({ ...base, interest: "check" }, { store, send });
    expect(outcome.status).toBe(200);
    if (outcome.status !== 200) return;
    expect(outcome.body.upgraded).toBe(true);
    expect(outcome.body.foundingSpot).toBe(1);
    expect(outcome.body.foundingPrice).toBe(49);
    expect(messages.some((message) => message.text.includes("Previous interest: Simpli Archive"))).toBe(
      true,
    );
  });

  it("retries a threshold alert that failed to send", async () => {
    const store = createMemoryStore();
    let failFounding = true;
    const subjects: string[] = [];
    const send = async (message: OutboundEmail) => {
      if (message.subject.startsWith("Simpli Check Early Adopter") && failFounding) {
        return { sent: false as const, reason: "email_failed" as const };
      }
      subjects.push(message.subject);
      return { sent: true as const };
    };

    for (let index = 0; index < 40; index += 1) {
      await submitLead(
        { ...base, email: `retry${index}@example.com` },
        { store, send },
      );
    }
    expect(subjects.some((subject) => subject.includes("Early Adopter spots: 40"))).toBe(false);

    failFounding = false;
    await submitLead({ ...base, email: "retry40@example.com" }, { store, send });
    expect(subjects.some((subject) => subject.includes("Early Adopter spots: 40"))).toBe(true);
  });

  it("does not store honeypot submissions", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const store = createMemoryStore();
    const { messages, send } = recorder();
    const outcome = await submitLead(
      { ...base, si_extra: "http://spam.example" },
      { store, send },
    );
    const legacy = await submitLead({ ...base, hp_token: "legacy-token" }, { store, send });
    expect(outcome.status).toBe(200);
    expect(legacy.status).toBe(200);
    expect(messages).toHaveLength(0);
    expect(store.count()).toBe(0);
    const text = warn.mock.calls.flat().join(" ");
    expect(text).toContain('"event":"lead.honeypot"');
    expect(text).toContain('"page":"/horizon"');
    expect(text).not.toContain("spam.example");
    expect(text).not.toContain("legacy-token");
    expect(text).not.toContain("jane@example.com");
    expect(text).not.toContain("Jane");
    warn.mockRestore();
  });

  it("notifies a repeat signup once, keeps one row, and keeps the new inquiry", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-10-22T19:32:00.000Z"));
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    const store = createMemoryStore();
    const { messages, send } = recorder();
    try {
      vi.stubEnv(
        "LEAD_NOTIFY_EMAIL",
        "brian@simpliintelligent.com, HELLO@simpliintelligent.com, brian@simpliintelligent.com",
      );

      const first = await submitLead(
        {
          formKind: "updates",
          email: "ada@example.com",
          interest: "both",
          consent: true,
          page: "/",
        },
        { store, send },
      );
      expect(first.status).toBe(200);
      if (first.status !== 200) return;
      expect(first.body.duplicate).toBe(false);
      expect(first.body.foundingSpot).toBe(1);

      vi.setSystemTime(new Date("2026-12-11T16:08:00.000Z"));
      const second = await submitLead(
        {
          formKind: "migration",
          name: "Ada Inspect",
          company: "Ada Inspections",
          email: "ada@example.com",
          stateProvince: "Indiana",
          currentSoftware: "Horizon",
          narrativeLibrarySize: "About 400 saved narratives",
          reportCount: "1200 reports",
          interest: "both",
          consent: true,
          page: "/horizon",
        },
        { store, send },
      );
      expect(second.status).toBe(200);
      if (second.status !== 200) return;
      expect(second.body.duplicate).toBe(true);
      expect(second.body.foundingSpot).toBe(1);
      expect(store.count()).toBe(1);
      const row = store.find("ada@example.com");
      expect(row?.id).toBeTruthy();
      expect(row?.name).toBe("Ada Inspect");
      expect(row?.narrativeLibrarySize).toBe("About 400 saved narratives");
      expect(row?.reportCount).toBe("1200 reports");
      expect(row?.page).toBe("/horizon");
      expect(row?.foundingSpot).toBe(1);
      const patch = repeatRowPatch(row!, new Date("2026-12-11T16:08:00.000Z"));
      expect(patch).not.toHaveProperty("email");
      expect(patch).not.toHaveProperty("product_interest");
      expect(patch).not.toHaveProperty("founding_spot");
      expect(patch.narrative_library_size).toBe("About 400 saved narratives");
      expect(patch.page).toBe("/horizon");

      const internal = messages.filter(
        (message) =>
          message.subject.startsWith("New signup") ||
          message.subject.startsWith("Repeat signup"),
      );
      expect(internal).toHaveLength(2);
      expect(internal[0]?.text).toContain("Submission: New");
      expect(internal[0]?.text).toMatch(/^Page: \/$/m);
      expect(internal[1]?.subject.startsWith("Repeat signup:")).toBe(true);
      expect(internal[1]?.to).toEqual([
        "brian@simpliintelligent.com",
        "hello@simpliintelligent.com",
      ]);
      expect(internal[1]?.text).toContain("Submission: Repeat");
      expect(internal[1]?.text).toContain("Repeat submission.");
      expect(internal[1]?.text).toMatch(/^Page: \/horizon$/m);
      expect(internal[1]?.text).toContain("Submitted: Dec 11, 2026, 11:08 AM ET");
      expect(internal[1]?.text).toContain("Signed up: Oct 22, 2026, 3:32 PM ET");
      expect(internal[1]?.text).toContain("About 400 saved narratives");
      expect(internal[1]?.text).toContain("1200 reports");
      expect(messages.filter((message) => message.to === "ada@example.com")).toHaveLength(1);

      vi.setSystemTime(new Date("2026-12-11T16:09:00.000Z"));
      await submitLead(
        {
          formKind: "updates",
          email: "ada@example.com",
          interest: "both",
          consent: true,
          page: "/check",
        },
        { store, send },
      );
      expect(store.count()).toBe(1);
      expect(store.find("ada@example.com")?.name).toBe("Ada Inspect");
      expect(store.find("ada@example.com")?.narrativeLibrarySize).toBe(
        "About 400 saved narratives",
      );
      expect(store.find("ada@example.com")?.page).toBe("/check");
      expect(messages.filter((message) => message.to === "ada@example.com")).toHaveLength(1);

      const logs = info.mock.calls.flat().join(" ");
      expect(logs).toContain('{"event":"lead.new","page":"/"}');
      expect(logs).toContain('{"event":"lead.repeat","page":"/horizon"}');
      expect(logs).toContain('{"event":"lead.repeat","page":"/check"}');
      expect(logs).not.toContain("ada@example.com");
      expect(logs).not.toContain("Ada");
      expect(logs).not.toContain("400 saved");
      expect(logs).not.toContain("1200");
    } finally {
      info.mockRestore();
      vi.unstubAllEnvs();
      vi.useRealTimers();
    }
  });

  it("refuses to pretend a lead was saved when storage is not configured", async () => {
    const outcome = await submitLead(base, { store: createUnconfiguredStore() });
    expect(outcome.status).toBe(503);
    if (outcome.status !== 503) return;
    expect(outcome.body.message).toMatch(/hello@simpliintelligent.com/);
  });
});
