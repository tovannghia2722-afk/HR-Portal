# HR Portal — Open-source reference and consolidation plan

Updated: 2026-12-25

## Engineering approach

Use established open-source HRMS products as product and architecture references. Do not copy source files, assets, branding, or code into HR Portal without a separate license and compatibility review. Prefer independently implemented workflows that fit the existing vanilla-JS + Supabase + GitHub Pages architecture.

## Reference projects

| Project | What to study | License / reuse guardrail |
|---|---|---|
| [Frappe HR](https://github.com/frappe/hrms) and [documentation](https://docs.frappe.io/hr/introduction) | Employee lifecycle, onboarding/offboarding, shifts, leave, hiring, training, performance, payroll, analytics, approval workflows and configurable forms. | Frappe HR is GPL-3.0. Treat as a functional reference; do not copy code into this project without a deliberate GPL compatibility review. |
| [OrangeHRM](https://github.com/orangehrm/orangehrm) and [Starter feature overview](https://orangehrm.com/open-source-hr-software) | Employee records, leave, time tracking, recruitment, performance, reports and mobile-friendly employee self-service. | Verify the license of the exact edition and file before any code reuse. Product behavior can be studied without copying implementation. |
| [Odoo](https://github.com/odoo/odoo) HR modules | Connected employee, time-off, attendance, expense, appraisal and activity flows; role-based access and cross-module navigation. | Odoo Community modules and Enterprise modules have different licensing. Review each dependency and file independently. |

## Consolidation map

| Capability | Existing HR Portal source of truth | Direction |
|---|---|---|
| HR support requests | `hx_records` with `kind='ticket'`; existing `hxTicket` view | Reuse the same records and existing status RPC. HR Intelligence displays a privacy-minimal queue and links to the source screen; do not create a parallel ticket table. |
| Incidents | `hx_records` with `kind='incident'`; existing `hxIncident` view | Keep the incident workflow in its source module and link it from HR Intelligence. |
| Work and follow-up | `work_items`, existing Task Center and task list | Keep one task source of truth; do not duplicate work items in a second task manager. |
| Multi-step approvals | `approval_requests` and existing approvals UI/RPCs | Reuse current approver chain, RLS and approval actions. Do not implement a second approval engine. |
| Employee lifecycle | Existing onboarding, offboarding, contract and employee modules | Connect with workflow handoffs and shared navigation; avoid duplicate employee profiles or lifecycle tables. |
| Data quality | Existing employee directory, document quality and database catalog | Add aggregate/read-only checks first; do not export employee records for audits. |
| Workforce planning and skills | Existing organization, recruitment planning, competency and training modules | Build cross-module summaries only where source data is available and permissioned. |
| Integrations | Universal Integration Hub and Integration Gateway | Maintain one connector registry, credential boundary, import/export preview and audit trail. |
| AI reports | AI Thesis & Report Studio | Keep as a distinct authoring workspace; consume approved aggregates and cited source material rather than unrestricted employee records. |

## Current change in this branch

- Replaces the session-only HR case draft panel with a read-only summary of the existing support-request queue.
- Reads only `id`, `data` and `created_at` from `hx_records`, filtered to `kind='ticket'`; database RLS continues to decide which records are visible.
- Shows category, internal record ID, status and creation time only. It does not render free-text request descriptions or employee identifiers.
- Sends creation and status-management actions to the existing `hxTicket` screen, where the current permission checks and RPC are already used.
- Does not add a database table, policy, RPC, secret, third-party dependency, or production data mutation.

## Acceptance checks

1. Existing suite file parses as JavaScript.
2. HR support queue uses the existing `hx_records` source and `kind='ticket'` filter.
3. Queue actions route to the existing `hxTicket` / `hxIncident` views.
4. The summary does not render free-text ticket descriptions, employee UUIDs, salary data, or attachments.
5. Query errors fail closed with a generic message; users can retry or open the source module.
6. No new database schema, RLS policy, or production data is changed by this feature.

## Next consolidation passes

1. Map every menu route to its owning data table, RPC, role and RLS policy.
2. Detect duplicate screens and overlapping write paths before implementing new modules.
3. Prefer one canonical source table and one owner workflow per business object.
4. Add contract tests for navigation, source-table mapping, permission boundaries and empty/error states.
5. Keep connectors disabled until credentials, scopes, vendor API behavior and audit requirements are verified.
