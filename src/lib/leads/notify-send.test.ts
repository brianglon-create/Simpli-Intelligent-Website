import { afterEach, describe, expect, it, vi } from "vitest";
import { resetEmailWarningForTests, sendEmail } from "@/lib/leads/notify";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  resetEmailWarningForTests();
});

describe("sendEmail recipients", () => {
  it("sends one message addressed to each unique inbox", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test_key");
    vi.stubEnv("EMAIL_FROM", "Simpli Intelligent <hello@simpliintelligent.com>");
    const fetchImpl = vi.fn<typeof fetch>(async () => new Response("{}", { status: 200 }));

    const result = await sendEmail(
      {
        to: [
          "brian@simpliintelligent.com",
          "HELLO@simpliintelligent.com",
          "brian@simpliintelligent.com",
        ],
        subject: "Repeat signup",
        text: "Reach ada@example.com about About 400 saved narratives",
        purpose: "notify",
      },
      { fetchImpl },
    );

    expect(result).toEqual({ sent: true });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const init = fetchImpl.mock.calls[0]?.[1];
    const body = JSON.parse(String(init?.body)) as { to: string[]; purpose?: string };
    expect(body.to).toEqual([
      "brian@simpliintelligent.com",
      "hello@simpliintelligent.com",
    ]);
    expect(body.purpose).toBeUndefined();
    expect(JSON.stringify(body)).not.toContain("re_test_key");
  });

  it("logs an email failure without the message or the recipient", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test_key");
    vi.stubEnv("EMAIL_FROM", "Simpli Intelligent <hello@simpliintelligent.com>");
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const fetchImpl = vi.fn<typeof fetch>(
      async () => new Response("nope ada@example.com", { status: 502 }),
    );

    const result = await sendEmail(
      {
        to: ["hello@simpliintelligent.com"],
        subject: "New signup",
        text: "ada@example.com About 400 saved narratives",
        purpose: "notify",
      },
      { fetchImpl },
    );

    expect(result.sent).toBe(false);
    const text = error.mock.calls.flat().join(" ");
    expect(text).toContain('"event":"lead.email_failed"');
    expect(text).toContain('"reason":"http"');
    expect(text).toContain('"status":502');
    expect(text).toContain('"purpose":"notify"');
    expect(text).not.toContain("ada@example.com");
    expect(text).not.toContain("About 400");
    expect(text).not.toContain("hello@");
    expect(text).not.toContain("re_test_key");
  });
});
