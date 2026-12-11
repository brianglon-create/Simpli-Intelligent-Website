import {
  canSendEmail,
  emailFrom,
  leadNotifyEmail,
  leadNotifyEmails,
  mailingAddress,
  normalizeMailboxList,
  resendApiKey,
} from "@/lib/env";
import { logLeadEvent } from "@/lib/leads/log";
import { formatIndianapolis } from "@/lib/datetime";
import { EMAIL_ONLY_NAME, sourceFormKind } from "@/lib/leads/form-kind";
import { foundingSpotLabel } from "@/lib/leads/founding";
import {
  CONTACT_PRODUCT_LABEL,
  type ContactProduct,
} from "@/lib/leads/contact-products";
import type { Interest, StoredInterest, StoredLead } from "@/lib/leads/types";
import {
  CHECK_PRICE_LINE,
  FOUNDER_FOLLOW_UP,
  INSPECTOR_BYLINE,
  NOT_A_PURCHASE,
  OFFER_NAME,
} from "@/lib/offer-copy";
import {
  ARCHIVE_ADDON_PRICE,
  ARCHIVE_STANDALONE_PRICE,
  SHUTDOWN_LABEL,
} from "@/lib/offers";
import { SITE } from "@/lib/site";

export type OutboundEmail = {
  to: string | readonly string[];
  subject: string;
  text: string;
  replyTo?: string;
  headers?: Record<string, string>;
  /** Log label only. Not sent to Resend. */
  purpose?: "notify" | "confirmation" | "threshold";
};

export type NotifyResult = {
  sent: boolean;
  reason?: "email_unconfigured" | "email_failed";
};

const interestLabel: Record<StoredInterest, string> = {
  archive: "Simpli Archive",
  check: "Simpli Check",
  both: "Simpli Archive and Simpli Check",
  operate: "Simpli Operate",
  reach: "Simpli Reach",
  general: "General inquiry",
};

function clean(value: string | number | null | undefined): string {
  if (value == null) return "(none)";
  const text = String(value).replace(/[\r\n]+/g, " ").trim();
  return text || "(none)";
}

function line(label: string, value: string | number | null | undefined): string {
  return `${label}: ${clean(value)}`;
}

export function signupNotification(args: {
  lead: StoredLead;
  duplicate: boolean;
  upgraded: boolean;
  previousInterest: StoredInterest | null;
  foundingCount: number;
  /** When this form was submitted. Defaults to the lead's original signup time. */
  submittedAt?: Date | string;
  /** Interest on this form. Shown when it differs from the stored lead. */
  submittedInterest?: Interest;
}): OutboundEmail {
  const { lead } = args;
  const submittedAt = args.submittedAt ?? lead.createdAt;
  const subject = args.duplicate
    ? `Repeat signup: ${lead.name} (${interestLabel[lead.productInterest]})`
    : `New signup: ${lead.name} (${interestLabel[lead.productInterest]})`;

  const lines = [
    args.duplicate
      ? `Repeat submission. This email is already on the list. No new lead was created, and no new ${OFFER_NAME} spot was assigned.`
      : args.upgraded
        ? "An existing lead updated their product interest."
        : "A new lead signed up on simpliintelligent.com.",
    "",
    line("Submission", args.duplicate ? "Repeat" : args.upgraded ? "Upgrade" : "New"),
    line("Page", lead.page),
    line("Submitted", formatIndianapolis(submittedAt)),
    "",
    line("Name", lead.name),
    line("Email", lead.email),
    line("Business", lead.company),
    line("State or province", lead.stateProvince),
    line("Current software", lead.currentSoftware),
    line("Product interest", interestLabel[lead.productInterest]),
    line(
      "Previous interest",
      args.previousInterest ? interestLabel[args.previousInterest] : null,
    ),
  ];
  if (args.submittedInterest && args.submittedInterest !== lead.productInterest) {
    lines.push(line("Submitted interest", interestLabel[args.submittedInterest]));
  }
  lines.push(
    line("Narrative library", lead.narrativeLibrarySize),
    line("Horizon reports (approx.)", lead.reportCount),
    line("Lead status", lead.leadStatus),
    line(`${OFFER_NAME} spot`, lead.foundingSpot ? foundingSpotLabel(lead.foundingSpot) : null),
    line(`${OFFER_NAME} spots claimed`, args.foundingCount),
    line("Source", lead.source),
    line("UTM source", lead.utmSource),
    line("UTM medium", lead.utmMedium),
    line("UTM campaign", lead.utmCampaign),
    line("UTM content", lead.utmContent),
    line("UTM term", lead.utmTerm),
    line("Signed up", formatIndianapolis(lead.createdAt)),
    "",
    "This form does not charge a card.",
  );

  return {
    to: leadNotifyEmails(),
    subject,
    text: lines.join("\n"),
    purpose: "notify",
  };
}

export function thresholdNotification(
  threshold: number,
  count: number,
): OutboundEmail {
  const label = foundingSpotLabel(threshold) ?? String(threshold);
  const remaining49 = Math.max(0, 50 - count);
  const remaining69 = Math.max(0, 100 - Math.max(count, 50));
  let detail = "";
  if (threshold === 40) {
    detail = `${remaining49} database spots remain in the first group. The public site shows one Simpli Check price, $49 per user per month, and does not show seat counts.`;
  } else if (threshold === 50) {
    detail = `The first 50 database spots are full. The public site still shows $49 per user per month and does not show a second price.`;
  } else if (threshold === 90) {
    detail = `${remaining69} database spots remain before the database cap of 100. The public site does not show this cap.`;
  } else {
    detail = `The database cap of 100 spots is full. Public pages show Simpli Check at $49 per user per month. ${ARCHIVE_STANDALONE_PRICE}`;
  }

  return {
    to: leadNotifyEmails(),
    subject: `Simpli Check ${OFFER_NAME} spots: ${label}`,
    text: [
      `${count} inspectors have claimed a Simpli Check ${OFFER_NAME} spot.`,
      `Alert threshold: ${label}.`,
      detail,
      `Sent: ${formatIndianapolis(new Date())}`,
      "This is an automatic alert from simpliintelligent.com.",
    ].join("\n\n"),
    purpose: "threshold",
  };
}

export function contactReceipt(args: { to: string; firstName: string }): OutboundEmail {
  const first = args.firstName.trim();
  return {
    to: args.to,
    replyTo: SITE.contactEmail,
    subject: "We received your message",
    purpose: "confirmation",
    text: [
      first ? `Hi ${first},` : "Hi,",
      "",
      `We received your message to ${SITE.name}.`,
      "",
      `You can reach us at ${SITE.contactEmail}.`,
      "",
      SITE.brandLine,
      mailingAddress(),
      SITE.contactEmail,
      SITE.url,
    ].join("\n"),
  };
}

export function contactNotification(args: {
  firstName: string;
  lastName: string;
  businessName: string | null;
  email: string;
  phone: string | null;
  products: readonly ContactProduct[];
  message: string | null;
  page: string | null;
  submittedAt: Date;
  repeat: boolean;
  optedIn: boolean;
  consentOnFile: boolean;
}): OutboundEmail {
  const name = `${args.firstName} ${args.lastName}`.trim();
  const products = args.products.map((product) => CONTACT_PRODUCT_LABEL[product]).join(", ");
  return {
    to: leadNotifyEmails(),
    subject: args.repeat ? `Repeat contact: ${name}` : `New contact: ${name}`,
    purpose: "notify",
    text: [
      args.repeat
        ? "Repeat contact inquiry. This email is already on the list. No new lead was created."
        : "A new contact inquiry was sent from simpliintelligent.com.",
      "",
      line("First name", args.firstName),
      line("Last name", args.lastName),
      line("Business", args.businessName),
      line("Email", args.email),
      line("Phone", args.phone),
      line("Products", products || null),
      line("Message", args.message),
      line("Page", args.page),
      line("Submitted", formatIndianapolis(args.submittedAt)),
      line("Marketing email opt-in", args.optedIn ? "Yes" : "No"),
      line("Marketing consent on file", args.consentOnFile ? "Yes" : "No"),
      "",
      "This form does not buy a product.",
    ].join("\n"),
  };
}

function greeting(name: string): string {
  if (name === EMAIL_ONLY_NAME) return "Hi,";
  const first = name.split(" ")[0]?.trim();
  return first ? `Hi ${first},` : "Hi,";
}

export function leadConfirmation(lead: StoredLead): OutboundEmail {
  const kind = sourceFormKind(lead.source);
  if (kind === "contact") {
    const first = lead.name.split(" ")[0]?.trim() ?? "";
    return contactReceipt({
      to: lead.email,
      firstName: first === "Email" ? "" : first,
    });
  }
  const lines = [
    greeting(lead.name),
    "",
    `Thanks for writing to ${SITE.name}. ${INSPECTOR_BYLINE}`,
  ];

  if (kind === "updates") {
    lines.push(
      "",
      "You're signed up for updates.",
      `Simpli Check: ${SITE.url}/check`,
      CHECK_PRICE_LINE,
      NOT_A_PURCHASE,
    );
  } else if (kind === "migration") {
    lines.push(
      "",
      "You asked for help bringing your narratives into Simpli Check. We'll reply by email.",
      NOT_A_PURCHASE,
    );
  } else if (lead.productInterest === "archive") {
    lines.push(
      "",
      `You asked to hear about Simpli Archive. ${ARCHIVE_STANDALONE_PRICE} ${ARCHIVE_ADDON_PRICE}`,
      NOT_A_PURCHASE,
    );
  } else if (lead.productInterest === "check" || lead.productInterest === "both") {
    lines.push(
      "",
      `You asked to hear about ${interestLabel[lead.productInterest]}. ${CHECK_PRICE_LINE}`,
      `Simpli Check: ${SITE.url}/check`,
      NOT_A_PURCHASE,
    );
  } else if (lead.productInterest === "operate") {
    lines.push(
      "",
      "You're on the list for Simpli Operate. We'll write when there is a public next step.",
      NOT_A_PURCHASE,
    );
  } else if (lead.productInterest === "reach") {
    lines.push(
      "",
      "You're on the list for Simpli Reach. We'll write when there is a public next step.",
      NOT_A_PURCHASE,
    );
  } else {
    lines.push(
      "",
      "We received your message.",
      `You can reach us at ${SITE.contactEmail}.`,
    );
  }

  if (
    lead.productInterest === "archive" ||
    lead.productInterest === "check" ||
    lead.productInterest === "both"
  ) {
    lines.push(
      "",
      `Before anything else: Horizon's export tools stop on ${SHUTDOWN_LABEL}. Please export your full history, whatever you decide about software.`,
    );
  }

  if (kind !== "updates") {
    lines.push("", FOUNDER_FOLLOW_UP);
  }

  lines.push(
    "",
    `Prefer to talk? Reply to this email or email ${SITE.contactEmail}.`,
    "",
    "The founder",
    mailingAddress(),
    SITE.contactEmail,
    SITE.url,
    "",
    `You are receiving this because you asked ${SITE.brandLine} to email you about the product you chose.`,
    `To unsubscribe, reply to this email with "unsubscribe" or write to ${leadNotifyEmail()} with the subject Unsubscribe. We will stop commercial email as soon as we can, and within 10 business days.`,
  );

  return {
    to: lead.email,
    replyTo: leadNotifyEmail(),
    subject:
      kind === "updates"
        ? "Your Simpli updates"
        : kind === "migration"
          ? "Help bringing your narratives"
          : "You're on the Simpli list",
    text: lines.join("\n"),
    headers: {
      "List-Unsubscribe": `<mailto:${leadNotifyEmail()}?subject=Unsubscribe>`,
    },
    purpose: "confirmation",
  };
}

let warned = false;

export async function sendEmail(
  message: OutboundEmail,
  deps?: { fetchImpl?: typeof fetch },
): Promise<NotifyResult> {
  if (!canSendEmail()) {
    if (!warned) {
      warned = true;
      console.warn(
        "Lead email skipped. Set RESEND_API_KEY, EMAIL_FROM, and optionally LEAD_NOTIFY_EMAIL.",
      );
    }
    return { sent: false, reason: "email_unconfigured" };
  }

  const fetchImpl = deps?.fetchImpl ?? fetch;
  const recipients = normalizeMailboxList(
    typeof message.to === "string" ? [message.to] : [...message.to],
  );
  if (recipients.length === 0) {
    logLeadEvent("lead.email_failed", { purpose: message.purpose, reason: "recipients" });
    return { sent: false, reason: "email_failed" };
  }

  try {
    const response = await fetchImpl("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendApiKey()}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: emailFrom(),
        to: recipients,
        subject: message.subject,
        text: message.text,
        reply_to: message.replyTo,
        headers: message.headers,
      }),
    });
    if (!response.ok) {
      logLeadEvent("lead.email_failed", {
        purpose: message.purpose,
        reason: "http",
        status: response.status,
      });
      return { sent: false, reason: "email_failed" };
    }
    return { sent: true };
  } catch {
    logLeadEvent("lead.email_failed", { purpose: message.purpose, reason: "network" });
    return { sent: false, reason: "email_failed" };
  }
}

export function resetEmailWarningForTests(): void {
  warned = false;
}
