# OR/CR Watch PH

OR/CR Watch PH is a crowdsourced public reporting tool for Philippine vehicle buyers. It tracks how long dealerships take to release Official Receipts, Certificates of Registration, and plates after vehicle release.

The public site helps buyers compare dealership timing signals. The admin view lets moderators review submitted reports before they affect public ratings.

## What It Does

- Finds nearby car and motorcycle dealerships using OpenStreetMap data.
- Lets buyers submit verified timing reports.
- Verifies submitters through Supabase email OTP before accepting a report.
- Stores submitter email for admin reference only.
- Keeps reports pending until moderation, unless moderation is disabled by an admin.
- Computes dealership ratings from approved reports only.
- Shows a global report summary derived from all approved reports.
- Provides an admin queue and paginated all-reviews view.

## Stack

- Next.js App Router
- React
- Tailwind CSS
- shadcn/Radix-style UI primitives
- Leaflet and React Leaflet for maps
- Supabase Auth, Postgres, RLS, and migrations
- Vercel for hosting

## Key Data Rules

- Public ratings use only `approved` submissions.
- Pending, rejected, and flagged reports do not affect public scores.
- The homepage report summary is derived from all approved reports across all dealerships.
- Branch-level medians and scores come from `public.branch_rating_summary`.
- Submitter email is stored from the authenticated Supabase OTP session, not from a client-submitted form field.

## Local Setup

Install dependencies:

```bash
npm install
```

Create `.env.local`:

```bash
cp .env.example .env.local
```

Set:

```env
NEXT_PUBLIC_SUPABASE_URL=your-project-url
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-publishable-or-anon-key
```

Run the app:

```bash
npm run dev
```

## Supabase Setup

Create or link a Supabase project:

```bash
npx supabase login
npx supabase link --project-ref <project-ref>
```

Apply migrations:

```bash
npx supabase db push
```

Optional local seed data:

```bash
npx supabase db seed
```

Create an admin allowlist row:

```sql
insert into public.admin_profiles (email, display_name)
values ('you@example.com', 'Admin')
on conflict (lower(email)) do nothing;
```

## Supabase Auth Configuration

The app uses Supabase email OTP for:

- public report verification
- admin login

In Supabase Dashboard, configure:

Authentication -> URL Configuration:

```text
Site URL: https://orcr-agad.com
Redirect URLs:
https://orcr-agad.com/**
https://www.orcr-agad.com/**
http://localhost:3000/**
```

Authentication -> Emails -> Templates:

Use a token-based email body instead of a magic link:

```html
<h2>Your OR/CR Watch PH verification code</h2>
<p>Use this code to continue:</p>
<p style="font-size: 24px; font-weight: bold;">{{ .Token }}</p>
```

Remove `{{ .ConfirmationURL }}` if you do not want magic links in the email.

For production, configure a custom SMTP provider in Supabase Auth to avoid default email rate limits.

## Vercel Deployment

Connect the GitHub repository to Vercel.

Set these environment variables for Production and Preview:

```env
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable-or-anon-key>
```

Deploy:

```bash
vercel --prod
```

Or deploy through Vercel Git integration by pushing to the production branch.

## Admin

Admin login is available at:

```text
/admin/login
```

After OTP login, `/admin` shows:

- moderation queue
- moderation setting toggle
- paginated all-reviews tab
- submitter email for reference
- public and reviewer notes

Admin authorization is email allowlist based through `public.admin_profiles`.

## Development Commands

```bash
npm run dev
npm run lint
npm run test
npm run build
```

## Contributing

Contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request.

Please do not report vulnerabilities in public issues. See [SECURITY.md](SECURITY.md) for responsible disclosure guidance.

## Database Notes

Important migrations include:

- rating schema, submissions, dealerships, and branches
- OTP-authenticated submission insert policies
- admin email allowlist policies
- moderation toggle
- `branch_rating_summary` as `security_invoker`
- submitter email storage
- global approved-report summary RPC

When adding new production data behavior, prefer migrations over dashboard-only schema changes.

## Operational Notes

- OpenStreetMap and Nominatim/Overpass are used for dealership discovery. Be mindful of external API usage and caching.
- Map tile previews and OSM image tags can reference third-party image hosts. Consider proxying or allowlisting images before heavy public usage.
- Supabase default email sending has strict limits. Use custom SMTP for production.
- Add app-level rate limiting before larger public launches.

## Privacy Notes

The form asks users not to include plate numbers, VINs, uploaded documents, names, or other personal identity details in public notes.

Submitter email is retained for moderation/admin reference and is not shown publicly.

## License

This project is licensed under the GNU Affero General Public License v3.0 only (`AGPL-3.0-only`). See [LICENSE](LICENSE).

If you modify this software and run it as a network service, the AGPL requires you to offer the corresponding source code of your modified version to users of that service.
