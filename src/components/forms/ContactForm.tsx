"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { inputClass, primaryButtonClass } from "@/components/classes";
import { HoneypotField, honeypotValue } from "@/components/forms/HoneypotField";
import { campaignFields, postLead } from "@/components/forms/post-lead";
import {
  CONTACT_PRODUCT_LABEL,
  CONTACT_PRODUCT_NOTE,
  CONTACT_PRODUCTS,
  type ContactProduct,
} from "@/lib/leads/contact-products";
import { SITE } from "@/lib/site";

export function ContactForm({
  initialProducts,
  id = "contact-form",
}: {
  initialProducts: ContactProduct[];
  id?: string;
}) {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [products, setProducts] = useState<ContactProduct[]>(initialProducts);
  const [message, setMessage] = useState("");
  const [marketingConsent, setMarketingConsent] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);

  function toggleProduct(product: ContactProduct) {
    setProducts((current) =>
      current.includes(product)
        ? current.filter((item) => item !== product)
        : [...current, product],
    );
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setErrors({});
    setPending(true);
    const result = await postLead(
      {
        firstName,
        lastName,
        businessName,
        email,
        phone,
        products,
        message,
        marketingConsent,
        page: "/contact",
        si_extra: honeypotValue(event.currentTarget),
        ...campaignFields(),
      },
      "/api/contact",
    );
    setPending(false);
    if (result.ok) {
      setDone(true);
      return;
    }
    setErrors(result.fields ?? {});
    setFormError(result.message);
  }

  if (done) {
    return (
      <div id={id} className="scroll-mt-28 max-w-xl" role="status">
        <h2 className="font-display text-2xl font-semibold text-navy">We received your message.</h2>
        <p className="mt-4 text-base leading-relaxed text-muted">
          You can reach us at{" "}
          <a href={`mailto:${SITE.contactEmail}`} className="font-medium text-navy">
            {SITE.contactEmail}
          </a>
          .
        </p>
      </div>
    );
  }

  return (
    <form
      id={id}
      className="scroll-mt-28 max-w-xl space-y-5"
      onSubmit={onSubmit}
      noValidate
      aria-busy={pending}
    >
      <HoneypotField formId={id} />
      <Field id={`${id}-first`} label="First name" error={errors.firstName}>
        <input
          id={`${id}-first`}
          name="firstName"
          autoComplete="given-name"
          required
          value={firstName}
          onChange={(event) => setFirstName(event.target.value)}
          aria-invalid={Boolean(errors.firstName)}
          className={inputClass}
        />
      </Field>
      <Field id={`${id}-last`} label="Last name" error={errors.lastName}>
        <input
          id={`${id}-last`}
          name="lastName"
          autoComplete="family-name"
          required
          value={lastName}
          onChange={(event) => setLastName(event.target.value)}
          aria-invalid={Boolean(errors.lastName)}
          className={inputClass}
        />
      </Field>
      <Field id={`${id}-business`} label="Business name" error={errors.businessName} optional>
        <input
          id={`${id}-business`}
          name="businessName"
          autoComplete="organization"
          value={businessName}
          onChange={(event) => setBusinessName(event.target.value)}
          aria-invalid={Boolean(errors.businessName)}
          className={inputClass}
        />
      </Field>
      <Field id={`${id}-email`} label="Email" error={errors.email}>
        <input
          id={`${id}-email`}
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          aria-invalid={Boolean(errors.email)}
          className={inputClass}
        />
      </Field>
      <Field id={`${id}-phone`} label="Phone" error={errors.phone} optional>
        <input
          id={`${id}-phone`}
          name="phone"
          type="tel"
          autoComplete="tel"
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
          aria-invalid={Boolean(errors.phone)}
          className={inputClass}
        />
      </Field>
      <fieldset>
        <legend className="text-sm font-semibold text-navy">
          Product interest
          <span className="font-normal text-muted"> (optional)</span>
        </legend>
        <div className="mt-3 grid gap-2">
          {CONTACT_PRODUCTS.map((product) => {
            const note = CONTACT_PRODUCT_NOTE[product];
            return (
              <label
                key={product}
                className="flex cursor-pointer items-start gap-3 border border-border bg-white px-3 py-3 text-sm text-navy"
              >
                <input
                  type="checkbox"
                  name="products"
                  value={product}
                  className="mt-1"
                  checked={products.includes(product)}
                  onChange={() => toggleProduct(product)}
                />
                <span>
                  <span className="block font-semibold">{CONTACT_PRODUCT_LABEL[product]}</span>
                  {note ? <span className="mt-1 block text-muted">{note}</span> : null}
                </span>
              </label>
            );
          })}
        </div>
        {errors.products ? (
          <p className="mt-2 text-sm text-danger" role="alert">
            {errors.products}
          </p>
        ) : null}
      </fieldset>
      <Field id={`${id}-message`} label="Message" error={errors.message} optional>
        <textarea
          id={`${id}-message`}
          name="message"
          rows={5}
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          aria-invalid={Boolean(errors.message)}
          className={inputClass}
        />
      </Field>
      <div>
        <div className="flex items-start gap-3">
          <input
            id={`${id}-marketing`}
            name="marketingConsent"
            type="checkbox"
            className="mt-1 h-4 w-4 accent-navy"
            checked={marketingConsent}
            onChange={(event) => setMarketingConsent(event.target.checked)}
          />
          <label htmlFor={`${id}-marketing`} className="text-sm leading-relaxed text-muted">
            Also email me product updates. I can unsubscribe at any time.
          </label>
        </div>
        <p className="mt-2 text-sm text-muted">
          <a href="/legal/privacy" className="font-medium text-navy underline-offset-2 hover:underline">
            Read the privacy policy
          </a>
        </p>
      </div>
      {formError ? (
        <p role="alert" className="text-sm text-danger">
          {formError}
        </p>
      ) : null}
      <button type="submit" className={`${primaryButtonClass} w-full sm:w-auto`} disabled={pending}>
        {pending ? "Sending..." : "Send message"}
      </button>
    </form>
  );
}

function Field({
  id,
  label,
  error,
  optional = false,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  optional?: boolean;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-semibold text-navy">
        {label}
        {optional ? <span className="font-normal text-muted"> (optional)</span> : null}
      </label>
      <div className="mt-2">{children}</div>
      {error ? (
        <p id={`${id}-error`} className="mt-2 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
