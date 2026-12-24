# HR Portal — Current Capability Inventory (read-only baseline)

> Snapshot from the feature branch and read-only Supabase catalog inspection, refreshed 2026-12-24. This is an inventory, not a declaration that every module is production-ready. The initial baseline reported 115 public tables with RLS enabled; the live migration history now includes 10 previously applied migrations, plus the Task Center automation migration documented below. Existing tables and policies must be reconciled before any further schema changes.

## 1. Existing shared HR capabilities

| Domain | Existing routes / screens or data areas | Observed tables (examples) | Initial assessment |
|---|---|---|---|
| People & Core HR | Employee list/profile, employee history, documents, departments, organization chart, employee code | `profiles`, `emp_master`, `emp_fields`, `employee_history`, `employee_documents`, `departments`, `hr_code_assignments` | Strong starting point; employment and position history need normalized lifecycle review |
| Recruitment | Recruitment requests, candidates, interviews, offers, scorecards, sources, workforce plans, job descriptions | `candidates`, `recruitment_requests`, `interviews`, `candidate_offers`, `rec_workforce_plans`, `rec_job_descriptions`, `rec_scorecards`, `rec_sources` | Broad workflow coverage; verify approvals, duplicate detection and hiring-to-employee handoff |
| Employment relations | Contracts, addenda, contract files, onboarding/offboarding, HR documents | `contracts`, `contract_flow`, `contract_addenda`, `contract_files`, `onboarding_tasks`, `offboarding_tasks`, `hr_documents` | Broad coverage; public-sector appointment/decision lifecycle is not yet established as a distinct domain |
| Time & leave | Attendance, leave, work shifts, shift assignments, overtime, shift swaps, attendance adjustments, timesheet closing, leave types/balances | `attendance`, `leaves`, `work_shifts`, `shift_assignments`, `overtime_records`, `shift_swap_requests`, `attendance_adjustments`, `timesheet_periods`, `leave_types`, `leave_balances` | Strong base; schedule rules and shift premiums need policy versioning |
| Compensation & payroll | Payroll, salary components, payroll items, advances, bonuses, salary grades, variable pay, payroll rules/formulas | `salaries`, `payroll_runs`, `payroll_adj`, `salary_components`, `payroll_items`, `salary_advances`, `kpi_bonuses`, `salary_grades`, `variable_pay_rules`, `pay_formulas`, `payroll_rules` | Broad coverage; protect finalized payroll and make all calculations reproducible by policy version |
| Insurance & tax | Social insurance cases, sickness/maternity claims, tax dependents, PIT profiles/filings/finalizations/certificates | `insurance_cases`, `si_sickness_claims`, `si_maternity_claims`, `tax_dependents`, `pit_profiles`, `pit_filings`, `pit_finalizations`, `pit_certificates` | Vietnam-specific legal domain; must be jurisdiction-scoped and legally reviewed |
| Performance & development | Performance cycles, 360 feedback, competency, training, learning needs/plans/IDPs/evaluations | `performance_cycles`, `reviews`, `feedback_360`, `competency_scores`, `ld_competencies`, `ld_assessments`, `training_courses`, `training_enrollments`, `ld_plans`, `ld_idp` | Good foundation; add role/sector competency templates without hard-coding |
| Workflow & employee services | Approval queue, requests, surveys, feedback, notifications, tasks, work and OKR | `appr_flows`, `approval_requests`, `notifications`, `employee_surveys`, `survey_responses`, `tasks`, `work_items`, `okr_items` | Multiple workflow models exist; consolidate only after mapping all consumers |
| Documents, legal & compliance | Document studio, signatures, legal library, law checklist, archive, compliance log, audit | `doc_records`, `doc_signatures`, `law_docs`, `law_checklist`, `hr_legal_documents`, `archive_records`, `compliance_log`, `hr_audit_log`, `audit_log` | Extensive; distinguish official law, internal policy, evidence and operational records |
| Assets & operations | Assets, handovers, asset history, projects and workspaces | `assets`, `assets_handover`, `asset_history`, `ws_projects`, `ws_docs`, `ws_messages` | Useful adjacent admin capabilities; avoid mixing asset ownership with employment records |

## 2. Existing configuration capabilities

- `company_profiles` stores named configuration snapshots in `info` and `config`.
- The current Company Profiles screen documents that each organization/company should use its own Supabase project for employee data; profiles are portable configuration templates, not tenant records.
- The profile metadata currently includes company name, tax code, industry, minimum-wage region, workforce size, address and notes.
- Configuration snapshots include legal/payroll parameters, formulas, salary grades, variable pay rules, document templates and UI column preferences.
- `emp_fields` / `emp_master` provide configurable employee fields/data; review privacy, validation and schema evolution before expanding this mechanism.

## 3. Gaps to assess for multi-sector coverage

### Public administration / public service
- Distinct appointment and assignment decisions, civil-servant/public-service employee classifications, grade/step progression, position-based staffing and official personnel dossier requirements.
- Effective-dated appointment, transfer, secondment, disciplinary and retirement workflows.
- These should be a domain pack, not mandatory fields for private employers.

### Healthcare
- Clinical/non-clinical workforce categories, professional licenses/certificates and expiry alerts, credential verification, specialty training, on-call rosters and policy-driven shift allowances.
- Existing generic shifts/training modules are not proof that healthcare credentialing is complete.

### Education
- Academic/non-academic staff, teaching load, academic title/rank, school-year calendar and qualification management.

### Private enterprise
- Configurable salary models (including 3P), variable pay, probation and labor-contract lifecycle; some related features already exist but need consistent policy versioning and regression tests.

### Cross-sector foundation
- Organization profile vs active configuration distinction.
- Effective-dated policy versions and jurisdiction/scope metadata.
- Position catalog and employment relationship model.
- Configurable approval templates and delegation.
- Role/scope matrix and export controls.
- Reliable audit and historical reproducibility.

## 4. Security and architecture observations

- Current `profiles` schema has `dept`, `pos`, `branch`, `manager_id`, `employee_type` and status fields, but no organization/tenant key was observed.
- The inspected `company_profiles` policies allow HR-only read/write; the table is not a public configuration registry.
- Department read policy includes authenticated access; other data domains require table-by-table policy review.
- The existing portal is a large single-file application with route registry and generic CRUD modules. Any new configuration must preserve route keys, translation keys, public JS functions and existing table contracts.
- The approval workflow hardening branch is a separate security workstream; it does not close all table/RPC authorization gaps.
- The database catalog inspection is read-only. No migration, production DDL, employee data update or deployment was performed.

## 5. Recommended implementation order

1. Complete a route-to-table-to-policy dependency map for all current modules.
2. Define the canonical organization profile and capability-pack metadata, keeping it separate from employee data.
3. Define a typed employment relationship and position model with compatibility adapters for current `profiles`.
4. Version jurisdictional and sector policies (effective dates, legal source, scope, review state).
5. Build public-service, healthcare, education and enterprise packs incrementally.
6. Add synthetic-data integration tests, RLS role tests, payroll regression tests and browser E2E before rollout.


## 6. First multi-sector foundation change

- The Company Profiles form now captures organization type (public agency, public-service unit, private company, non-profit or other), jurisdiction, and optional capability-pack selections (public service, healthcare, education, enterprise, field operations and non-profit).
- These values are stored inside the existing `company_profiles.info` JSONB field; no database schema migration is required.
- The UI explicitly labels capability selections as profile metadata only. They do **not yet** enable/disable routes, change authorization, or alter payroll/legal calculations. That requires the next controlled implementation stage.
- Existing profiles remain compatible: missing jurisdiction defaults to Vietnam in the form, and absent capability arrays render as no selected packs.


## 7. Core HR model and security review update (2026-12-22)

- Added `CORE_HR_DOMAIN_MODEL.md` mapping the current profile, employee master/custom fields, employee history/documents, department, contract, onboarding/offboarding and employee-code objects to a backward-compatible target model for multiple employment relationships, position assignments and typed employment events.
- Read-only RLS inspection identified a broad permissive `ALL` policy on `contracts` for role `public` with `USING (true)`. This can override narrower permissive owner/HR policies through PostgreSQL OR semantics.
- Added an unexecuted draft `11_contracts_additive_guard.sql` containing separate restrictive policies for `anon` (deny) and `authenticated` (owner read / HR manage). It preserves existing policies. This is not approved for production; it requires non-production role tests first.
- Existing HR helper functions include SECURITY DEFINER definitions with `search_path=public`; a complete function/ACL review remains open.
- No production schema or data changes were performed.


## 8. Security Definer audit update (2026-12-22)

- Read-only catalog inspection returned 27 SECURITY DEFINER functions in `public`.
- Security note: `handle_new_user()` copies user-controlled Auth role metadata, but the live catalog also has an enabled `trg_force_signup_role` BEFORE INSERT trigger that invokes `force_signup_role()` and forces `nv` when `auth.uid()` is null or caller is not HR/Admin. This appears to mitigate signup role escalation; confirm with a non-production forged-metadata signup test.
- Priority finding: `team_calendar()` is SECURITY DEFINER and returns employee names, leave dates and statuses across users. The latest live ACL allows only `authenticated` and `service_role`; `PUBLIC`/`anon` cannot execute it. The frontend calls this RPC. Review authenticated data minimization and sensitive leave categories separately.
- Other reviewed functions include trigger-only routines, RLS helper functions, maintenance reset, public recruitment intake and the legacy role-changing RPC. Broad revocation or function replacement is unsafe without dependency tests.
- Added `SECURITY_DEFINER_FUNCTION_AUDIT.md` with function/trigger dependencies, risks and a non-production test plan. No function body, trigger definition or production data was changed by this audit; the live ACL state was later reconciled in the section below.


## Additive implementation completed in this branch — 2026-12-22

- Added HR-only `dossierQuality` view under the People menu.
- The screen reads existing `profiles` and `employee_documents` data only.
- Current checks: missing employee code/name/unit/position/start date, duplicate employee codes, lifecycle date ordering anomalies, expired documents and documents approaching due date.
- Data completeness score is explicitly limited to five baseline profile fields; it is not a statutory or sector-compliance score.
- No writes, corrections, imports, backfills, deletions, new database objects or policy changes are performed by this screen.
- Existing routes are preserved; one new route ID and one new menu item are additive.
- Regression check: `scripts/check-dossier-quality.cjs`; workflow parses all inline JavaScript and checks the read-only contract.
- Remaining before production use: browser test under HR and non-HR accounts, validate data volume/performance, verify bilingual presentation, and design configurable dossier requirements by organization/capability pack.


### Live ACL reconciliation (2026-12-22)
- Trigger-only SECURITY DEFINER routines are currently executable only by `postgres` and `service_role`; direct client execution has been revoked.
- `update_user_role(uuid,text)` is server-only in the live ACL; its body remains an unsafe legacy implementation and must not be re-exposed.
- `maintenance_reset(text[])` is available to authenticated users and service_role only; its function body still enforces the HR role.
- `team_calendar()` remains authenticated/service_role only; the concern is broad authenticated visibility, not anonymous access.
- `handle_new_user()` still reads user-controlled Auth metadata, but the enabled `force_signup_role()` BEFORE INSERT guard appears to override it for unauthenticated/non-HR callers. Test the signup and HR provisioning paths in non-production before declaring this fully closed.

## 9. Module/link integrity audit — 2026-12-24

- Static route audit covered the management menu, central route registry, generated CRUD modules, document subviews, shared HR-record screens, and the Smart Workbench route picker.
- Removed duplicate menu entries that pointed to the same route: the second “Approvals” entry and the duplicate annual PIT finalization entry. Their underlying screens and data were not removed.
- Added a CI contract that checks every menu route and Smart Workbench route resolves to a registered screen, rejects duplicate menu route IDs, and keeps the HTML/runtime build markers synchronized.
- The legal-code reference catalogue previously called a non-existent `hr_legal_code_catalog` table. It now stores its records in the existing HR-managed `law_docs` table under the isolated `group_key='hr_code_catalog'` namespace; the general legal-library screen excludes that namespace. No schema or production data was changed by this code update.
- Live catalog inspection found `hr_ui_config` is not present in the current database. The industry feature-toggle screen therefore remains device-local; `21_feature_toggle.sql` exists in the repository but is not recorded as an applied migration. It was intentionally not executed because production schema/RLS changes require separate explicit approval.
- The Universal Integration Hub still provides provider templates, file exchange, and safe gateway validation—not live synchronization to third-party systems. Real provider adapters were skipped where official API documentation, credentials, scopes, or authorized test accounts are unavailable. Do not represent these providers as connected.
- The live `hx_records` table exists with RLS enabled and the current shared-record kinds; the corresponding routes remain registered. No employee records were read or exported during this audit.
- No production SQL, DDL, data writes, RLS changes, ACL changes, or employee-data access were performed.


## 10. HR Intelligence Suite — Phase 1 (2026-12-24.6)

A new HR Command Center route (aiCommand) is being introduced as an additive layer over existing modules. It groups 12 work areas:

- Command Center: aggregate counts from data already loaded in the active app session and links to existing approvals, employee directory and Integration Hub.
- Workflow Automation: five configurable workflow templates (contract expiry, onboarding, offboarding, credential expiry, pre-payroll review). Current phase creates in-memory drafts only; it does not execute server-side jobs, send messages or mutate HR records.
- Data Quality Guardian: read-only, aggregate checks for missing/duplicate identifiers in the in-memory profile list. It does not display names or export records.
- HR Case Management: non-persistent, in-memory case drafts with basic sensitive-data input warnings. Not a production case repository.
- Document Intelligence: document intake / verification / retention checklist. No OCR upload or third-party processing is enabled.
- Compliance Radar: human-reviewed checklist for contracts, insurance, PIT, data protection and legal versions.
- Workforce Planning: manual scenario simulation for headcount and average monthly cost; no payroll records are read.
- Skills Intelligence: configurable competency framework outline; no individual scoring.
- Compensation Intelligence: planning checklist only; existing payroll remains the source of truth.
- Organization Intelligence: organization / position design checklist; no production org records are changed.
- Integrations: links to the existing Universal Integration Hub and states the API credential prerequisites.
- Roadmap: explicit capability status and phase boundaries.

Safety boundary: no SQL, schema, RLS, ACL, production data, employee record export, external provider API, payroll mutation, OCR upload or persistent case-data storage is introduced in this phase. Workflow and case drafts are session-only. This is a foundation release, not a claim that all listed domains are fully automated or production-complete.


### Phase 1.1 — links into existing operational modules (2026-12-24.7)

The Intelligence Suite now includes contextual deep links from each work area into the corresponding existing HR Portal screens (approvals, onboarding/offboarding, contract lifecycle, dossier quality, support requests/incidents, employee documents, archive, legal/compliance, workforce planning, departments/org chart, competency library, training, performance, salary grades/components, payroll, insurance and Integration Hub). These links reuse existing routes rather than creating duplicate data stores or duplicating existing CRUD modules. The new suite still does not perform production writes; users complete operational work in the established modules with their existing authorization checks.


### Phase 2 — expanded Data Quality Guardian (2026-12-24.8)

The read-only profile metadata check now also aggregates missing and duplicate employee-code counts and missing department assignments from the in-memory profile set. It never renders employee names or individual codes, exports no records, and performs no database writes. Contract, attendance, payroll, insurance and document cross-checks remain planned until their data contracts and least-privilege query scope are separately audited.


### Phase 3 — configurable workflow draft designer (2026-12-24.9)

Workflow templates can now be turned into editable in-session drafts with a title, trigger type, owner role, SLA and ordered processing steps. Drafts can be reviewed and exported as JSON. They are deliberately not persisted or executed: no scheduler, email, approval mutation or HR-record write is enabled. Production automation will require a separately approved server-side execution design, permission review, idempotency/retry model and audit trail.
\n\n### Phase 4 — workflow designer usability controls (2026-12-24.10)\n\n- Workflow drafts now support adding, removing and reordering steps, with a 50-step cap and 160-character per-step limit.\n- Drafts can be duplicated and deleted with a confirmation prompt.\n- Existing title, trigger, owner, SLA validation and JSON export remain available.\n- Drafts remain in memory only; no browser persistence, database writes, notifications, approvals or scheduled execution were added.\n- Regression contract covers the new controls and synchronized build marker.\n

### Workflow draft validation (2026-12-24.12)

- Workflow save preserves the ordered steps edited through add/remove/reorder controls and now validates 1–50 non-empty steps, each no longer than 160 characters.
- Duplicate draft titles are rejected to make workflow selection unambiguous.
- Drafts remain in-memory; no persistence, scheduling, notifications or HR-record writes were introduced.
- Regression assertions cover the new validation rules.


### Workflow validation CI marker sync (2026-12-24.13)

- Updated all cross-module regression contracts to the shared build marker after the workflow validation change.
- The workflow-specific checks also assert the 1–50 step bound, per-step length limit, duplicate-title guard and absence of the removed textarea dependency.


### Phase 6 — validated workflow JSON import (2026-12-24.15)

- HR can import a version-1 JSON export as a new editable in-session workflow draft.
- Import checks UTF-8 byte size (64 KB), schema version, execution-disabled flag, optional export timestamp, allowed fields, trigger, owner, numeric SLA, step count and step length.
- Import rejects duplicate draft titles and caps in-session drafts at 100 to avoid ambiguous selection and unbounded memory growth.
- Every imported workflow gets a fresh local ID; the source ID is never reused.
- Rejected imports do not mutate drafts. Accepted imports remain session-only and are not scheduled or executed.
- CI runs handler-level tests covering valid import, malformed schema, activation flag, duplicate names, byte limits, field bounds and no mutation on rejection.


### Phase 7 — cross-module workflow handoff map (2026-12-24.16)

- Added a five-workflow handoff map for contract lifecycle, onboarding, offboarding, credential/permit tracking, and pre-payroll review.
- Each map exposes direct navigation to existing operational screens (contracts, employee documents, approvals, HR audit, onboarding/offboarding, payroll, insurance, archive, training, analytics and Integration Hub).
- Links reuse registered HR Portal routes and do not create duplicate CRUD screens or data stores.
- CI verifies every handoff target exists in the management menu/route registry.
- This phase provides guided navigation only. It does not claim live cross-module data synchronization, create approvals, write HR records, schedule workflows or invoke third-party providers.
- No SQL, production data, RLS, ACL or employee-record access was changed.


### Phase 8 — HR Smart Task Center (2026-12-24.17)

- Added a new "Việc cần làm / Task Center" tab inside HR Intelligence Suite.
- The central inbox uses aggregate-only Supabase count queries with \`select('id', {count:'exact', head:true})\` for current work items, approvals, leave requests, contract expiry, employee-document gaps/due dates and employee checklists.
- The Task Center does not retrieve employee names, UUIDs, salary, private notes, approval content or individual document records.
- Added overdue, due-soon, urgent/high priority and unassigned-work indicators; summary counts, completion percentage, configurable in-session approval target, deterministic next-step suggestions, source navigation and queue filters.
- The approval SLA is an explicitly provisional operational target, not a legal deadline or an approved corporate policy. Source due dates remain distinct.
- Actions such as assignment, approval, contract updates, leave decisions and dossier corrections remain in original authorized modules. This phase does not write to Supabase or duplicate records.
- Failed/inaccessible source counts are marked unavailable rather than silently shown as zero. Cross-source counts can overlap and are labelled accordingly.
- No SQL, production schema, production data, RLS, ACL, Storage or employee-record exports were changed.


### Phase 9 — HR Smart Task Center: per-work-item inbox (2026-12-24.18)

- Expanded the existing HR-only Task Center from aggregate signals into a read-only, per-work-item list sourced from the existing `work_items` table.
- The detail query selects only `id, title, project, assignee, status, priority, start_date, end_date, progress`, filters to the existing active statuses, orders by due date, and caps the result at 100 rows.
- It deliberately does not select task notes, tags, creator IDs, salary, employee codes, or unrelated employee profile fields. Assignee IDs are used only in memory to resolve a display name from the profile list already loaded for HR; IDs are not rendered.
- Added filters for all tasks, assigned to the current HR user, unassigned, overdue, due within three days, and urgent/high priority. The list shows owner, priority, deadline, status and progress, with a direct link to the existing task module for edits.
- No task is created, assigned, approved, or updated from the Task Center. Existing authorization and audit behavior in the source module remains the write path.
- Detail-list failures remain visibly unavailable rather than appearing as an empty queue. The 100-row cap is explicit; the source module remains the complete list.
- Live, read-only RLS audit found an existing permissive `work_items_read` SELECT policy with `qual=true` for the `authenticated` role. The Task Center itself remains HR-gated in the frontend, but that UI gate does not narrow direct API access. This pre-existing policy was not changed because the shared work board's intended employee visibility and all dependent screens must be assessed before altering RLS.
- No production SQL, schema, RLS, ACL, Storage, or HR-record writes were performed.


### Phase 10 — HR Smart Task Center: RLS-scoped multi-source detail queues (2026-12-24.19)

- Added an on-demand detail view for existing pending approvals, leave requests, expired/due-soon contracts, employee-document status gaps, and open onboarding/offboarding checklists.
- Before implementation, audited the existing `pg_policies` entries and table catalog for `appr_flows`, `leaves`, `contracts`, `employee_documents`, and `tasks`. The current HR role is admitted by the relevant HR SELECT predicates; the detail queries continue to use the signed-in Supabase session and existing RLS rather than service-role access.
- Each source query selects a narrowly defined projection and is capped at 50 rows. The Task Center does not retrieve leave reasons/attachments, approval titles/amounts/JSON payloads/step arrays, document names/storage paths/notes, checklist titles/notes, salary or employee contact data.
- Employee/requester IDs remain internal for resolving names from the already-loaded HR profile list; UUIDs are not rendered. No details are written back and each group links to its existing source module for any follow-up action.
- Source failures are surfaced separately and are not rendered as a confirmed empty queue.
- The existing `work_items_read` policy remains a separate known database security issue: it has permissive SELECT `qual=true` for authenticated users. It was not altered by these phases; a least-privilege RLS change needs a complete impact assessment of the shared task board and route consumers.
- No production SQL, DDL, data, RLS, ACL, Storage or employee-record mutations were performed.


### Phase 11 — HR Smart Task Center: searchable, paginated queues (2026-12-24.20)

- Replaced fixed first-page task/detail reads with bounded offset pagination using PostgREST range queries and deterministic secondary ID ordering.
- The shared work-items inbox now loads up to 100 rows per page and can continue until the server reports no further rows; filters remain available while more rows are appended.
- Added Vietnamese accent-insensitive quick search across task title, project/group, status and priority. Search is applied only to rows already loaded under the current signed-in session.
- Each of the six RLS-scoped detail groups now loads 50 rows per page and exposes a single load-more action for groups with additional rows. A later-page failure remains visible without discarding rows already loaded from other sources.
- Pagination state is session-only. Queries continue through the signed-in Supabase client under existing RLS; no service-role access or new personal-data fields were introduced.
- No production SQL, DDL, RLS, ACL, Storage, notification, employee-record or workflow execution changes were performed.


### Phase 12 — HR Task Center daily digest, durable outbox and work-item RLS (2026-12-24)

- Installed Supabase Cron (`pg_cron`) and scheduled an aggregate HR digest at 08:00 Asia/Ho_Chi_Minh daily; a separate worker drains the queue every five minutes.
- Added a non-exposed `private.hr_task_notification_queue` with RLS enabled and no grants to API roles. It stores only the HR recipient UUID, a dedupe key, category, aggregate message, delivery state, attempt count and sanitized SQLSTATE on failures.
- The daily digest is generated from count-only aggregates across work items, approvals, pending leave, contract dates, employee-document status and onboarding/offboarding checklists. It is sent only to active HR profiles and contains no employee names, record IDs, leave reasons, document names/paths, approval payloads or salary data.
- Queue insertion is idempotent per HR user and Vietnam-local calendar date. Delivery uses `FOR UPDATE SKIP LOCKED`, a bounded 100-row batch, 15-minute retries, a five-attempt ceiling and a `dead_letter` state. PostgreSQL inserts into the existing RLS-protected `notifications` table as the cron database owner; no service-role key, Vault secret or `pg_net` HTTP request is needed.
- Changed only the existing `work_items_read` policy with `ALTER POLICY`: HR retains full visibility; employees see work assigned to them or created by them; managers can read work associated with users in their `manager_id` reporting tree. The existing `work_items_write` policy is unchanged.
- The Task List and Gantt already read through Supabase RLS, so their visible rows now reflect the authorized scope. The Task Center remains HR-only.


## Phase 13 — SECURITY DEFINER helper RPC least-privilege review (2026-12-24)

- Re-audited live function ACLs and every RLS policy reference for the eight role/manager helper functions.
- Confirmed all inspected policies that call these helpers target `authenticated`, with no anon/public policy consumer. The frontend calls them through database policy evaluation rather than direct RPC.
- Prepared `22_rpc_helper_anon_acl_guard.sql`: preserve explicit `authenticated` and `service_role` EXECUTE; revoke anon and PUBLIC from the eight helper functions only.
- Preserved the public `submit_application(...)` endpoint and every existing operational RPC; no function body, signature, trigger, policy, table or row is changed.
- Added a static CI contract and included the migration in the additive-only SQL gate.
- **Not applied to production.** Production ACL changes remain pending explicit approval and post-change role tests. The remaining authenticated SECURITY DEFINER findings, cross-employee `team_calendar()` projection, `maintenance_reset(text[])` guard testing, mutable search-path findings and leaked-password protection setting remain separate work items.


## Phase 14 — SECURITY DEFINER isolation and Auth hardening review (2026-12-24)

- Pinned all eight Search Path Mutable findings to a trusted explicit search path.
- Added private SECURITY DEFINER RLS helpers and changed 166 policy expressions in place, without dropping/recreating policy objects.
- Revoked direct client execution from public helper wrappers where no trigger/client dependency remains; preserved authenticated execution of \`hr_is_staff()\` for its existing invoker trigger dependency.
- Restricted direct HR code generation to the internal \`hr_assign_code()\` caller, and changed self-profile updates to SECURITY INVOKER under existing RLS/column grants.
- Added a scoped team-calendar endpoint and updated the frontend to use it; legacy calendar RPC lockdown is sequenced after Pages deploy.
- Auth leaked-password protection is Pro-plan-and-above; this Supabase organization is currently Free. No plan/billing changes were made.


## Phase 15 — HR role helper converted to SECURITY INVOKER (2026-12-24)

- Converted `public.hr_is_staff()` to SECURITY INVOKER after verifying its trigger dependency and self-profile RLS/SELECT privilege.
- Three SECURITY DEFINER parent functions retain their owner context; the existing invoker trigger still has authenticated EXECUTE.
- Kept anon/PUBLIC denied and pinned the function search_path.

## Phase 16 — Enterprise Employee Directory UI (2026-12-25)

- Reworked the HR employee directory into a compact enterprise workforce table with a clearer hierarchy, blue-white visual language, summary metrics, contact and department cells, role/status tags, start date, tenure and salary columns.
- Added working client-side pagination (10/20/50 rows), multi-field search across name/code/email/phone/department/position, department/status/role filters and sort by name/code/department/recent start date.
- Preserved existing employee profile navigation, role update RPC path, account actions and their confirmation flow, password-reset bulk request actions, employee creation and Excel/CSV import preview.
- Kept salary visibility and all record operations under the same existing authentication and authorization paths. No schema, RLS, employee records or payroll data were changed.
- Added static CI coverage for the new UI contract and retained responsive horizontal table scrolling on narrow screens.
