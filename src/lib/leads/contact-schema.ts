import { z } from "zod";
import {
  CONTACT_PRODUCTS,
  contactFullName,
  type ContactProduct,
} from "@/lib/leads/contact-products";
import { leadFormSource } from "@/lib/leads/form-kind";
import { fieldErrors, honeypotFilled } from "@/lib/leads/schema";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((value) => {
      const trimmed = value?.replace(/[\r\n]+/g, " ").trim() ?? "";
      return trimmed ? trimmed : null;
    });

const emailField = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "Enter a valid email address.")
  .max(200, "Enter a valid email address.")
  .pipe(z.email("Enter a valid email address."));

const nameField = (empty: string, long: string) =>
  z
    .string()
    .trim()
    .min(1, empty)
    .max(80, long)
    .transform((value) => value.replace(/[\r\n]+/g, " ").trim());

export type ContactInput = {
  firstName: string;
  lastName: string;
  fullName: string;
  businessName: string | null;
  email: string;
  phone: string | null;
  products: ContactProduct[];
  message: string | null;
  marketingConsent: boolean;
  source: string | null;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  utmContent: string | null;
  utmTerm: string | null;
  page: string | null;
};

const contactSchema = z
  .object({
    firstName: nameField("Enter a first name.", "First name is too long."),
    lastName: nameField("Enter a last name.", "Last name is too long."),
    businessName: optionalText(200),
    email: emailField,
    phone: optionalText(40),
    products: z
      .array(z.enum(CONTACT_PRODUCTS))
      .max(4)
      .optional()
      .transform((value) => {
        const unique: ContactProduct[] = [];
        for (const item of value ?? []) {
          if (!unique.includes(item)) unique.push(item);
        }
        return unique;
      }),
    message: z
      .string()
      .trim()
      .max(4000, "Message is too long.")
      .nullish()
      .transform((value) => {
        const text = value?.trim() ?? "";
        return text ? text : null;
      }),
    marketingConsent: z
      .boolean()
      .optional()
      .transform((value) => value === true),
    source: optionalText(200),
    utmSource: optionalText(200),
    utmMedium: optionalText(200),
    utmCampaign: optionalText(200),
    utmContent: optionalText(200),
    utmTerm: optionalText(200),
    page: z
      .string()
      .trim()
      .max(80)
      .nullish()
      .transform((value) => {
        const page = value?.trim() ?? "";
        if (!page || !/^\/[A-Za-z0-9/_-]*$/.test(page)) return null;
        return page;
      }),
  })
  .transform((value): ContactInput => {
    const campaign = value.source || value.utmSource || value.utmCampaign || value.page;
    return {
      firstName: value.firstName,
      lastName: value.lastName,
      fullName: contactFullName(value.firstName, value.lastName),
      businessName: value.businessName,
      email: value.email,
      phone: value.phone,
      products: value.products,
      message: value.message,
      marketingConsent: value.marketingConsent,
      source: leadFormSource("contact", campaign),
      utmSource: value.utmSource,
      utmMedium: value.utmMedium,
      utmCampaign: value.utmCampaign,
      utmContent: value.utmContent,
      utmTerm: value.utmTerm,
      page: value.page,
    };
  });

export type ContactParseResult =
  | { ok: true; honeypot: true }
  | { ok: true; honeypot: false; contact: ContactInput }
  | { ok: false; fields: Record<string, string> };

export function parseContact(raw: unknown): ContactParseResult {
  if (honeypotFilled(raw)) return { ok: true, honeypot: true };
  const parsed = contactSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, fields: fieldErrors(parsed.error) };
  return { ok: true, honeypot: false, contact: parsed.data };
}
