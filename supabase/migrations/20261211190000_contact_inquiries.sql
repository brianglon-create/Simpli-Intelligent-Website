-- Contact inquiries.
-- Apply after 20261022160000_create_leads.sql and 20261119140000_narrative_library_size.sql.
-- This file does not create or replace the existing lead save function, so a later
-- click-id migration can replace that function on its own.
--
-- The website writes with the service role key. Do not expose that key to the browser.
-- Contact saves insert a lead row directly and always append a lead_inquiries row.
-- They leave founding_spot null. Repeat emails keep the one lead row.

alter table public.leads
  add column if not exists first_name text,
  add column if not exists last_name text,
  add column if not exists phone text;

comment on column public.leads.first_name is
  'Given name from the contact form. Null for older signups that collected one name field.';

comment on column public.leads.last_name is
  'Family name from the contact form. Null for older signups that collected one name field.';

comment on column public.leads.phone is
  'Phone from the contact form. Null when the person left it blank.';

-- A contact inquiry can decline marketing email. Existing rows stay true.
-- The existing save function still writes true. A later unchecked box does not set this back to false.
alter table public.leads drop constraint if exists leads_consent_check;

comment on column public.leads.consent is
  'Marketing email consent. True when the person opted in. False when a new contact inquiry left the box unchecked.';

-- Mixed or empty contact selections do not fit archive/check/both/operate/reach.
alter table public.leads drop constraint if exists leads_product_interest_check;

alter table public.leads
  add constraint leads_product_interest_check
  check (product_interest in ('archive', 'check', 'both', 'operate', 'reach', 'general'));

comment on column public.leads.product_interest is
  'archive, check, both, operate, reach, or general. general is a contact snapshot when the selection is empty or mixed. The inquiry row stores the real list.';

create table if not exists public.lead_inquiries (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.leads (id) on delete cascade,
  form_kind text not null,
  first_name text,
  last_name text,
  business_name text,
  phone text,
  message text,
  product_interests text[] not null default '{}',
  marketing_consent boolean not null default false,
  page text,
  created_at timestamptz not null default now(),
  constraint lead_inquiries_form_kind_check check (form_kind = 'contact'),
  constraint lead_inquiries_message_len check (
    message is null or char_length(message) <= 4000
  ),
  constraint lead_inquiries_products_check check (
    product_interests <@ array['check', 'archive', 'operate', 'reach']::text[]
  )
);

comment on table public.lead_inquiries is
  'One row per contact submission. Repeat emails add a row here and do not add a second lead.';

comment on column public.lead_inquiries.product_interests is
  'Products named on this inquiry: check, archive, operate, reach. Empty when none were selected.';

comment on column public.lead_inquiries.marketing_consent is
  'True only when this form''s marketing box was checked. Does not turn an existing consent off.';

create index if not exists lead_inquiries_lead_id_created_at_idx
  on public.lead_inquiries (lead_id, created_at desc);

alter table public.lead_inquiries enable row level security;

revoke all on public.lead_inquiries from public, anon, authenticated;

grant select, insert on public.lead_inquiries to service_role;
