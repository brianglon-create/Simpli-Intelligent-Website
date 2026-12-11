import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { submitContact } from "@/lib/leads/contact-save";
import { parseContact } from "@/lib/leads/contact-schema";
import { parseProductQuery, leadProductInterest } from "@/lib/leads/contact-products";
import {
  buildLeadInsert,
  buildLeadPatch,
  createMemoryContactRepository,
  type ContactLead,
} from "@/lib/leads/contact-repository";
import { contactNotification, contactReceipt, type OutboundEmail } from "@/lib/leads/notify";

const base = {
  firstName: "Ada",
  lastName: "Lovelace",
  email: "ada@example.com",
  businessName: "Analytical Engines",
  phone: "574-555-0100",
  products: ["check", "archive"],
  message: "Can I bring old reports?",
  marketingConsent: false,
  page: "/contact",
};

function recorder() {
  const messages: OutboundEmail[] = [];
  return {
    messages,
    send: async (message: OutboundEmail) => {
      messages.push(message);
      return { sent: true };
    },
  };
}

describe("contact products", () => {
  it("keeps known product query values and drops the rest", () => {
    expect(parseProductQuery(["check", "horizon", "archive,archive"])).toEqual([
      "check",
      "archive",
    ]);
    expect(parseProductQuery("operate")).toEqual(["operate"]);
    expect(parseProductQuery(undefined)).toEqual([]);
  });

  it("maps a single product onto the existing lead column and leaves mixed selections general", () => {
    expect(leadProductInterest(["check"])).toBe("check");
    expect(leadProductInterest(["archive"])).toBe("archive");
    expect(leadProductInterest(["check", "archive"])).toBe("both");
    expect(leadProductInterest(["check", "operate"])).toBe("general");
    expect(leadProductInterest([])).toBe("general");
  });
});

describe("parseContact", () => {
  it("requires first name, last name, and email, and leaves marketing off", () => {
    const parsed = parseContact({ firstName: "Ada", lastName: "Lovelace", email: "ada@example.com" });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok || parsed.honeypot) return;
    expect(parsed.contact.marketingConsent).toBe(false);
    expect(parsed.contact.products).toEqual([]);
  });

  it("rejects a missing name and treats only an explicit true as opt-in", () => {
    const missing = parseContact({ lastName: "Lovelace", email: "ada@example.com" });
    expect(missing.ok).toBe(false);
    const opted = parseContact({ ...base, marketingConsent: true });
    expect(opted.ok && !opted.honeypot && opted.contact.marketingConsent).toBe(true);
    const text = parseContact({ ...base, marketingConsent: "true" });
    expect(text.ok).toBe(false);
  });

  it("treats a filled honeypot as spam before validation", () => {
    expect(parseContact({ si_extra: "bot", email: "nope" })).toEqual({ ok: true, honeypot: true });
  });
});

describe("submitContact", () => {
  it("saves one lead, keeps every message, and does not assign a founding spot", async () => {
    const repo = createMemoryContactRepository();
    const { messages, send } = recorder();
    const first = await submitContact(base, { repo, send });
    const second = await submitContact(
      { ...base, message: "Second question about Simpli Archive", products: ["archive"], phone: "" },
      { repo, send },
    );

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    if (first.status !== 200 || second.status !== 200) return;
    expect(first.body.duplicate).toBe(false);
    expect(second.body.duplicate).toBe(true);
    expect(repo.leads()).toHaveLength(1);
    expect(repo.leads()[0]?.foundingSpot).toBeNull();
    expect(repo.leads()[0]?.consent).toBe(false);
    expect(repo.leads()[0]?.productInterest).toBe("both");
    expect(repo.inquiries().map((row) => row.message)).toEqual([
      "Can I bring old reports?",
      "Second question about Simpli Archive",
    ]);
    const notices = messages.filter((message) => message.purpose === "notify");
    const receipts = messages.filter((message) => message.purpose === "confirmation");
    expect(notices).toHaveLength(2);
    expect(receipts).toHaveLength(2);
    expect(notices[1]?.text).toContain("Second question about Simpli Archive");
    expect(notices[1]?.text).toContain("Simpli Archive");
    for (const receipt of receipts) {
      expect(receipt.text).toContain("hello@simpliintelligent.com");
      expect(receipt.text).not.toMatch(/within|shortly|response time|unsubscribe|the founder/i);
    }
  });

  it("opts in only when the box is checked and does not unsubscribe a later blank box", async () => {
    const repo = createMemoryContactRepository();
    const send = async () => ({ sent: true });
    await submitContact({ ...base, marketingConsent: true, products: ["check"] }, { repo, send });
    expect(repo.leads()[0]?.consent).toBe(true);

    await submitContact({ ...base, marketingConsent: false, message: "Just a question" }, { repo, send });
    expect(repo.leads()).toHaveLength(1);
    expect(repo.leads()[0]?.consent).toBe(true);
    expect(repo.inquiries()[1]?.marketing_consent).toBe(false);
  });

  it("keeps an existing subscriber, name details, and founding spot", async () => {
    const repo = createMemoryContactRepository();
    const existing: ContactLead = {
      id: "lead-1",
      email: "ada@example.com",
      name: "Email signup",
      company: "Not collected",
      firstName: null,
      lastName: null,
      phone: "111",
      consent: true,
      productInterest: "check",
      foundingSpot: 7,
    };
    repo.seed(existing);
    const send = async () => ({ sent: true });
    const outcome = await submitContact(
      {
        ...base,
        businessName: "",
        phone: "",
        products: ["archive"],
        marketingConsent: false,
        message: "Question from the Horizon page",
      },
      { repo, send },
    );
    expect(outcome.status).toBe(200);
    const lead = repo.leads()[0];
    expect(lead?.foundingSpot).toBe(7);
    expect(lead?.consent).toBe(true);
    expect(lead?.productInterest).toBe("check");
    expect(lead?.name).toBe("Ada Lovelace");
    expect(lead?.phone).toBe("111");
    expect(lead?.company).toBe("Not collected");
    expect(repo.inquiries()).toHaveLength(1);
  });

  it("does not store a honeypot or call the lead save function", async () => {
    const repo = createMemoryContactRepository();
    const send = async () => ({ sent: true });
    const outcome = await submitContact({ ...base, si_extra: "filled" }, { repo, send });
    expect(outcome.status).toBe(200);
    expect(repo.leads()).toHaveLength(0);
    const source = [
      "src/lib/leads/contact-repository.ts",
      "src/lib/leads/contact-save.ts",
      "src/app/api/contact/route.ts",
    ]
      .map((file) => readFileSync(path.join(process.cwd(), file), "utf8"))
      .join("\n");
    expect(source).not.toContain("submit_lead");
    expect(source).toContain("founding_spot: null");
  });
});

describe("contact email", () => {
  it("confirms receipt without a marketing enrollment or a response-time promise", () => {
    const message = contactReceipt({ to: "ada@example.com", firstName: "Ada" });
    expect(message.subject).toBe("We received your message");
    expect(message.text).toContain("hello@simpliintelligent.com");
    expect(message.text).toContain("We received your message");
    expect(message.replyTo).toBe("hello@simpliintelligent.com");
    expect(message.text).not.toMatch(/within|shortly|response time|unsubscribe|the founder|signed up/i);
    expect(message.headers).toBeUndefined();
  });

  it("notifies the existing list and hello@ once each, with every field", () => {
    vi.stubEnv("LEAD_NOTIFY_EMAIL", "owner@example.com, hello@simpliintelligent.com");
    const message = contactNotification({
      firstName: "Ada",
      lastName: "Lovelace",
      businessName: "Analytical Engines",
      email: "ada@example.com",
      phone: "574-555-0100",
      products: ["check", "operate"],
      message: "Can I bring old reports?",
      page: "/contact",
      submittedAt: new Date("2026-12-11T18:00:00Z"),
      repeat: true,
      optedIn: false,
      consentOnFile: true,
    });
    expect(message.to).toEqual(["owner@example.com", "hello@simpliintelligent.com"]);
    expect(message.subject).toContain("Repeat contact");
    expect(message.text).toContain("First name: Ada");
    expect(message.text).toContain("Last name: Lovelace");
    expect(message.text).toContain("Business: Analytical Engines");
    expect(message.text).toContain("Email: ada@example.com");
    expect(message.text).toContain("Phone: 574-555-0100");
    expect(message.text).toContain("Products: Simpli Check, Simpli Operate");
    expect(message.text).toContain("Message: Can I bring old reports?");
    expect(message.text).toContain("Page: /contact");
    expect(message.text).toContain("Marketing email opt-in: No");
    expect(message.text).toContain("Marketing consent on file: Yes");
    expect(message.text).toMatch(/Submitted: .*ET/);
    vi.unstubAllEnvs();
  });
});

describe("lead insert shape", () => {
  it("writes consent from the checkbox and never a founding spot", () => {
    const parsed = parseContact({ ...base, marketingConsent: false, products: ["check"] });
    if (!parsed.ok || parsed.honeypot) throw new Error("expected a contact");
    const row = buildLeadInsert(parsed.contact);
    expect(row.founding_spot).toBeNull();
    expect(row.consent).toBe(false);
    expect(row.product_interest).toBe("check");
    const patch = buildLeadPatch(parsed.contact);
    expect(patch).not.toHaveProperty("founding_spot");
    expect(patch).not.toHaveProperty("product_interest");
    expect(patch).not.toHaveProperty("consent");
  });
});
