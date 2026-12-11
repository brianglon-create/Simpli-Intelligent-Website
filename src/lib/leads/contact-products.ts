import type { StoredInterest } from "@/lib/leads/types";

export const CONTACT_PRODUCTS = ["check", "archive", "operate", "reach"] as const;

export type ContactProduct = (typeof CONTACT_PRODUCTS)[number];

export const CONTACT_PRODUCT_LABEL: Record<ContactProduct, string> = {
  check: "Simpli Check",
  archive: "Simpli Archive",
  operate: "Simpli Operate",
  reach: "Simpli Reach",
};

export const CONTACT_PRODUCT_NOTE: Partial<Record<ContactProduct, string>> = {
  operate: "Coming soon",
  reach: "Coming soon",
};

const CONTACT_PRODUCT_SET = new Set<string>(CONTACT_PRODUCTS);

export function parseProductQuery(value: string | string[] | undefined): ContactProduct[] {
  const raw = Array.isArray(value) ? value : value ? [value] : [];
  const found: ContactProduct[] = [];
  for (const part of raw) {
    for (const piece of part.split(",")) {
      const token = piece.trim().toLowerCase();
      if (!CONTACT_PRODUCT_SET.has(token) || found.includes(token as ContactProduct)) continue;
      found.push(token as ContactProduct);
    }
  }
  return found;
}

export function contactHref(product: ContactProduct): string {
  return `/contact?product=${product}`;
}

/** One legacy column value. Mixed or empty selections stay `general`. */
export function leadProductInterest(products: readonly ContactProduct[]): StoredInterest {
  const set = new Set(products);
  if (set.size === 1 && set.has("check")) return "check";
  if (set.size === 1 && set.has("archive")) return "archive";
  if (set.size === 1 && set.has("operate")) return "operate";
  if (set.size === 1 && set.has("reach")) return "reach";
  if (set.size === 2 && set.has("check") && set.has("archive")) return "both";
  return "general";
}

export function contactFullName(firstName: string, lastName: string): string {
  return `${firstName} ${lastName}`.replace(/\s+/g, " ").trim().slice(0, 120);
}
