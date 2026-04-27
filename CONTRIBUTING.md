# Contributing

Thanks for helping improve OR/CR Watch PH. This project handles public reports, moderation workflows, location data, and submitter email addresses, so changes should be small, reviewable, and privacy-conscious.

## Development Setup

Install dependencies:

```bash
npm install
```

Copy environment variables:

```bash
cp .env.example .env.local
```

Set the Supabase values in `.env.local`, then run:

```bash
npm run dev
```

## Before Opening a Pull Request

Run the local checks:

```bash
npm run lint
npm run test
npm run build
```

If a check cannot be run locally, mention that in the pull request.

## Pull Request Guidelines

- Keep changes focused on one problem or feature.
- Prefer database migrations for schema or policy changes.
- Do not include real user data, production emails, API keys, Supabase project refs, service role keys, or deployment secrets.
- Include screenshots for visible UI changes.
- Explain privacy, moderation, or data-retention impact when relevant.
- Update README or comments when setup or operational behavior changes.

## Database Changes

Use Supabase migrations for durable database changes. Avoid relying on dashboard-only edits, because contributors and self-hosters need reproducible setup.

For moderation and report data, be especially careful with:

- Row-level security policies
- public read access
- submitter email handling
- report approval logic
- aggregate scoring views and RPCs

## License

By contributing, you agree that your contributions are licensed under the project license, `AGPL-3.0-only`.
