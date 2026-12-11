# Simpli Intelligent Website

Public site for **Simpli Intelligent** (`simpliintelligent.com`).

Simpli Intelligent is the platform. Simpli Check, Simpli Operate, Simpli Archive, and Simpli Reach each have their own page. `/horizon` is the campaign page for Horizon inspectors ahead of the December 15, 2026 shutdown.

## Stack

- Next.js App Router
- TypeScript
- Tailwind CSS
- Supabase Postgres for signup storage (service role, server only)
- Resend for signup notifications and founding-spot alerts

## Local setup

Prerequisites: Node.js 20+ and npm.

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start local development server |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript check |
| `npm run test` | Automated Vitest suite |

## Configuration

Site identity, SEO copy, product listings, and the contact email live in `src/lib/site.ts`.

The public contact address is `hello@simpliintelligent.com` (`SITE.contactEmail` in `src/lib/site.ts`). Signup alerts (new and repeat) and founding-spot alerts go to every address in `LEAD_NOTIFY_EMAIL`, plus `hello@simpliintelligent.com`. See Email setup.

Simpli Check buy buttons open `/check/order`. Standalone Simpli Archive buy buttons open `/archive/order`. Both post the order to Operate. The Simpli Archive add-on for existing Simpli Check customers is a contact link, not a checkout. Sign in defaults to `https://app.simpliintelligent.com/sign-in`. Those settings live in `src/lib/checkout.ts`, `src/lib/operate-checkout.ts`, and `.env.example`.

Orders post to `https://simpli-operate.vercel.app/api/public/checkout` unless `NEXT_PUBLIC_OPERATE_CHECKOUT_URL` is set. A returned order link is accepted only from that host, or from an origin listed in `NEXT_PUBLIC_OPERATE_ORDER_ORIGINS`. The browser request has no timeout. Operate may answer 429 with `Retry-After`; the form tells the visitor to wait a minute and does not read that header. Nested error keys such as `contact.email` and `billingAddress.postalCode` are shown on the matching fields. Do not set a Cloudflare Turnstile test key in production.

Copy `.env.example` to `.env.local`. Without Supabase credentials, `npm run dev` keeps signups in memory and they disappear when the server restarts. Production without those credentials does not pretend a signup was saved. The form tells the visitor to email the public contact address instead.

## Supabase setup

Use the same Supabase project planned for Simpli Operate. The `leads` table is the shared inbox.

1. Create or open the Supabase project.
2. In the SQL editor, run `supabase/migrations/20261022160000_create_leads.sql`, then `supabase/migrations/20261119140000_narrative_library_size.sql`. The first script creates `leads` and `founding_alerts`, turns on row level security with no public policies, and grants `submit_lead` to `service_role` only. The second adds nullable `narrative_library_size` and replaces `submit_lead` so that column stays separate from `report_count`.
3. In Project Settings → API, copy the Project URL to `SUPABASE_URL`. Use `https://<project-ref>.supabase.co` with no `/rest/v1` path. A bare 20-character project ref, a missing `https://`, or a trailing `/rest/v1/` is rewritten to that origin. Do not paste the database connection string.
4. Copy the `service_role` key to `SUPABASE_SERVICE_ROLE_KEY`. This key bypasses row level security. Put it only in server environment variables. Do not use the anon key for writes, and do not prefix the service key with `NEXT_PUBLIC_`.
5. Redeploy. The first signup should appear in `public.leads` with `lead_status` = `New`.

The public site shows one Simpli Check price: $49 per user per month, Early Adopter pricing. It does not show seat counts or a second price. The database still counts `leads.founding_spot` for internal alerts. The column name stays `founding_spot`. Spots 1–50 and 51–100 are an internal counter only. Archive, Operate, and Reach signups do not take a spot. A Simpli Check or both interest can still receive a `founding_spot`. Customer email does not mention that counter. Migration help stores the narrative library size in `narrative_library_size` and the historical report count in `report_count`. The notify inbox gets an email at 40, 50, 90, and 100 when Resend is configured.

## Email setup

1. Create a Resend account and verify the sending domain.
2. Set `RESEND_API_KEY` and `EMAIL_FROM` (the verified from address).
3. Optionally set `LEAD_NOTIFY_EMAIL` to the inboxes that should receive signup and threshold mail. Separate addresses with commas. The site sends one message with every address on the To line, always includes `hello@simpliintelligent.com`, and drops duplicates. You do not need to change this variable for hello@ to receive mail. When it is unset, hello@ is the only recipient. Visitor confirmation mail still uses one reply-to address: the first address in the list, or hello@ when the list is empty.
4. Set `POSTAL_ADDRESS` to the street address that should appear on the privacy page and on confirmation email. CASL and CAN-SPAM expect that address before commercial email goes out.

A repeat submission for an email already in `leads` does not insert another row and does not assign another founding spot. The site updates that row's page, campaign fields, report count, and narrative library size when the new submission includes them, and sets `updated_at` to this submission. Placeholders from the email-only form (`Email signup`, `Not collected`) do not replace a name, business, region, or software already stored. The notify list receives one "Repeat signup" message that says Repeat, names the page, and gives the submission time in America/Indiana/Indianapolis. The visitor does not get a second confirmation. This uses columns that already exist. No new SQL migration is required.

Campaign links should point at `/horizon` and keep their query string, for example `/horizon?utm_source=linkedin&utm_medium=post&utm_campaign=dec15&source=cahpi`. Those values are stored on the lead.

## Deployment (manual)

1. Push this repository to GitHub.
2. Import the repo into Vercel as a new project.
3. Add the environment variables from `.env.example`.
4. Run the SQL migration before sending traffic.
5. Connect `simpliintelligent.com` only when authorized.

## Project docs

- `PROJECT_STATUS.md` — scope and V1 status
- `COMPLETION_REPORT.md` — handoff summary for founder review
