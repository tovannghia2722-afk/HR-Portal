# Integration Gateway v0.2

Deploy as a new Supabase Edge Function named `integration-gateway` with **Verify JWT enabled**.

## Security model
- Validate bearer JWT with Supabase Auth (in addition to the platform JWT check).
- Read only the caller's `profiles.role` using their user-scoped JWT and the existing self-read RLS policy.
- Require `profiles.role = 'hr'`; client-supplied role claims are never trusted.
- Do not use `service_role`, write DB rows, read other employees, store credentials, or call external providers.

## API
Call through `supabase.functions.invoke('integration-gateway', ...)`:
- `{ action: "health" }`: authenticated readiness report.
- `{ action: "validate_connector", connector: { ... } }`: validates non-secret metadata only.

Accepted connector fields: `name`, `catalog_id`, `protocol`, `endpoint`, `auth_mode`, `direction`, `schedule`. Unknown fields are rejected.
Requests are JSON-only and limited to 16 KB. CORS allows the HR Portal GitHub Pages origin by default. Add exact origins with the non-secret environment variable `INTEGRATION_ALLOWED_ORIGINS` (comma-separated; no wildcard).

## Current limits
No provider calls, credential storage, connector persistence, database writes, background sync, queues, retries, idempotency or reconciliation are enabled. SFTP/database details must be configured later in a server-side secret store after owner approval.


## Endpoint validation policy

For HTTP-based connector metadata, the Gateway accepts HTTPS URLs only. Userinfo, fragments, secret-like query parameter names, IP-literal IPv4/IPv6 hosts, single-label hosts, and local/reserved DNS suffixes are rejected. Hostname labels and total length are validated. These checks do not resolve DNS or prove that a hostname points to a public address; any future server-side adapter must independently apply DNS/egress allowlists and SSRF defenses.
