# Security Policy

## Reporting a Vulnerability

Please do not report security vulnerabilities through public GitHub issues.

Report vulnerabilities privately to the maintainers. If no private security contact is listed in the repository settings, open a minimal public issue asking for a private security contact without including exploit details.

Include:

- affected route, API, policy, or migration
- steps to reproduce
- potential impact
- whether real user data or production credentials may be involved

## Sensitive Areas

Security-sensitive parts of this project include:

- Supabase row-level security policies
- OTP authentication flows
- admin allowlist and moderation actions
- submitter email storage
- report approval and aggregate rating logic
- rate limiting and abuse controls
- environment variables and deployment configuration

## Secrets

Never commit:

- `.env.local`
- Supabase service role keys
- production database URLs
- SMTP credentials
- Vercel tokens
- real submitter emails or report exports

If a secret is accidentally committed, rotate it immediately and remove it from history before making the repository public.
