"use client";

/**
 * Hidden spam field. A non-empty value is rejected server-side.
 * The control is `hidden` (not merely off-screen) so browser autofill
 * skips it. The name is not a contact field, and autocomplete is off.
 */
export function HoneypotField({ formId }: { formId: string }) {
  const fieldId = `${formId}-si-extra`;
  return (
    <div hidden aria-hidden="true">
      <label htmlFor={fieldId}>Leave this empty</label>
      <input
        id={fieldId}
        name="si_extra"
        type="text"
        tabIndex={-1}
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        defaultValue=""
        data-1p-ignore="true"
        data-lpignore="true"
        data-form-type="other"
      />
    </div>
  );
}

export function honeypotValue(form: HTMLFormElement): string {
  const field = form.elements.namedItem("si_extra");
  if (!(field instanceof HTMLInputElement)) return "";
  return field.value;
}
