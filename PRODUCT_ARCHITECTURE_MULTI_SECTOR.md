# HR Portal — Multi-sector HRM Product Architecture

> Status: product architecture baseline; documentation only. No production database, employee records, authentication, or deployment was changed by this document.

## 1. Product direction

HR Portal is a configurable, multi-sector Human Resources Management System (HRMS). It must support public-sector organizations, public service units, hospitals, education, private companies, non-profits, and multi-entity groups without making any one sector the default data model.

The product principle is **Core HR + configurable policies + optional domain modules**. Sector-specific rules are extensions or configuration profiles, never assumptions embedded in shared core workflows.

## 2. Architecture principles

1. **Shared core first:** people, employment relationships, organization structure, positions, documents, effective dates, approvals, audit, and reporting are reusable across sectors.
2. **Policy-driven behavior:** pay rules, leave entitlements, working schedules, approval routes, document templates, evaluation cycles, and statutory settings are versioned configuration, not scattered conditionals.
3. **Optional capability modules:** organizations enable only the modules they use. A hospital can enable shifts and professional credentials; a standard office can leave them disabled.
4. **Multiple employment models:** support employee, public employee/civil servant, public-service employee, fixed-term/indefinite-term worker, contractor, intern, and other configurable relationship types. Do not collapse legal classifications into one generic label.
5. **Effective-dated records:** changes to salary, position, department, contract, policy, and employment status retain history and effective dates.
6. **Deployment boundary:** the current portal is designed around one Supabase project per organization/company. Keep that safe model unless shared-database multi-tenancy is explicitly approved and fully designed. If multi-tenancy is later introduced, organization scope must be enforced server-side in PostgreSQL RLS and privileged functions; a frontend filter is never a security boundary.
7. **Least privilege and separation of duties:** separate HR operations, payroll preparation, payroll approval, organization administration, manager review, employee self-service, and audit access.
8. **Compatibility before replacement:** preserve existing tables, routes, public JavaScript APIs, RPCs, and data until dependencies and migration paths are verified.
9. **Legal versioning:** legal/policy content records jurisdiction, scope, effective-from/to dates, source, and review status. Never silently apply one sector's rule to another.
10. **No false completion claims:** static checks, database integration tests, role tests, and browser tests must be reported separately.

## 3. Shared Core domains

| Domain | Shared capabilities |
|---|---|
| Organization | Legal entities, branches, departments, units, teams, reporting lines, cost centers |
| People | Person identity, contact details, emergency contacts, protected identifiers with restricted access |
| Employment | Employment relationships, status, service history, contract/appointment, probation, termination |
| Position & workforce | Position catalog, job families, job descriptions, headcount plans, vacancies, FTE |
| Documents | Document register, templates, versions, issue/expiry dates, retention and access rules |
| Workflow | Configurable requests, routing, delegation, approval, rejection, SLA and immutable decision history |
| Time | Work patterns, calendars, attendance events, leave and exceptions |
| Compensation | Pay components, salary structures, allowances, deductions, payroll periods and payslips |
| Talent | Recruitment, onboarding, performance, learning, skills and succession |
| Compliance | Obligations, evidence, alerts, statutory reporting and audit trails |
| Analytics | Permission-aware metrics, operational reports, exports and data lineage |

## 4. Optional domain packs

These are capability packs that reuse Core HR contracts; they are not separate hard-coded products.

- **Public administration & public service:** civil-servant/public-employee classifications, appointment decisions, grades/steps, position-based staffing, public-service evaluation and statutory reporting.
- **Healthcare:** clinical/non-clinical workforce, shift and on-call schedules, professional licenses/certificates, credential expiry, specialty training and relevant allowances.
- **Education:** academic/non-academic staff, teaching loads, academic titles, school-year calendars and qualification records.
- **Private enterprise:** labor-contract lifecycle, probation, 3P compensation configuration, KPI/OKR, variable pay and multi-branch workforce.
- **Project/field operations:** roster, site assignment, travel, per diem, safety training and field attendance.
- **Non-profit/association:** volunteers, grants/projects, donor-funded positions and project allocation.

A capability pack may contribute screens, fields, validations, reports, and policy templates. It must not change the meaning or access rules of shared Core HR data.

## 5. Configuration model

Each organization should be able to configure, subject to permission:

- Organization type and enabled capability packs.
- Legal entity, jurisdiction, locale, currency, timezone and working calendar.
- Employment relationship types and position catalog.
- Work schedules, shifts, attendance rules and leave policies.
- Compensation components, formulas, eligibility and effective dates.
- Approval templates by request type, amount, department, position or risk.
- Document numbering, templates, retention and signature requirements.
- Evaluation cycles, competency frameworks and training requirements.
- Reports, export layouts and notification rules.

Configuration changes require version history, effective dates, author, approver where applicable, and audit records. Changes must not retroactively rewrite finalized payroll or historical employment records.

## 6. Access model

Target scopes within one organization's deployment: organization → legal entity → unit/department → team → individual record. Roles are capability-based and can be combined only where separation-of-duties policy permits.

- Platform/tenant administrator: organization setup and access administration, not automatic access to sensitive HR content.
- HR administrator / HR officer: assigned HR operations and records within granted scope.
- Payroll preparer and payroll approver: distinct duties.
- Department manager: permitted team records, approvals and evaluations.
- Employee/self-service user: own permitted profile, requests and documents.
- Auditor/compliance reviewer: read-only, scoped evidence and audit access.

All sensitive reads, exports, permission changes, approvals and payroll finalization should be auditable. Sensitive identifiers, salary, bank, tax and disciplinary data require field- and action-level restrictions where feasible.

## 7. Mapping to the current portal

The current single-file application already contains shared HR capabilities (including employee records, recruitment, contracts/forms, social insurance/tax, payroll/legal content, work/OKR and storage/document workflows). Those remain the starting point. The current app's own Company Profiles screen states that each company should use a separate Supabase project for employee data; its `company_profiles` table stores configuration snapshots and is not a tenant registry or proof of multi-tenant isolation.

Implementation must first inventory the actual UI routes, JavaScript data contracts, Supabase tables, RPCs, RLS policies, triggers, and exports. The architecture must be introduced incrementally; do not rename existing fields or move data merely to make the schema look cleaner.

The existing approval hardening work remains a separate security workstream. It must not be treated as proof that tenant isolation or all HR module permissions are complete.

## 8. Delivery sequence

### Phase A — Baseline and domain mapping
- Inventory existing modules, routes, data tables, RPCs, policies, exports and shared utilities.
- Map each current capability to Core HR or an optional domain pack.
- Identify duplicate concepts, overloaded fields, hard-coded policy assumptions and access gaps.
- Produce a compatibility matrix before any schema migration.

### Phase B — Organization profile and capability registry
- Add a configurable organization profile and enabled-module registry only after schema and RLS design review.
- Keep the existing single-organization experience compatible by means of a safe default configuration.
- Do not introduce tenant identifiers or backfill records until uniqueness, ownership, foreign keys, RLS and migration rollback are verified.

### Phase C — Configurable policy and workflow services
- Centralize policy versions, effective dates, rule evaluation and approval templates.
- Keep payroll calculations deterministic, explainable, testable and reproducible for historical periods.
- Provide simulation/preview before activating policy changes.

### Phase D — Domain packs
- Deliver public-service, healthcare, education, enterprise and field-operations packs as independently enabled capabilities.
- Add only the rules and data fields justified by a specific pack; keep the core neutral.

### Phase E — Verification and rollout
- Automated unit/static checks, SQL migration tests, RLS tests for each role/scope, workflow concurrency tests, payroll regression tests, import/export tests and browser E2E.
- Pilot with synthetic data first, then an explicitly approved staging environment.
- Production rollout requires a separate explicit approval, backup/rollback plan and post-deployment verification.

## 9. Acceptance criteria

- A new organization can select an organization profile and enable only relevant modules.
- A healthcare organization can use shifts and credential tracking without exposing those features as mandatory to other sectors.
- A public-service organization can configure applicable appointment/grade/position rules without imposing them on private companies.
- In the current deployment model, each organization's employee data remains in its own Supabase project. If shared-database multi-tenancy is ever adopted, cross-tenant read/write/export/inference must be blocked through tables, RPCs, views, storage, search, reports and background jobs.
- Historical finalized payroll and employment records remain reproducible after policy changes.
- Existing HR Portal workflows continue to work throughout incremental migration.
- Every permission-sensitive operation is enforced server-side and covered by role/scope tests.

## 10. Deployment boundary and explicit non-goals\n\n- Multi-sector support does not automatically mean shared-database multi-tenancy. The current portal's documented operating model is one Supabase project per company/organization. This remains the default until explicitly changed.

- Do not hard-code one hospital's organization chart, role names, forms, allowances or approval chain into the product core.
- Do not assume every organization uses Vietnamese law, VND, the same calendar, or the same employment categories.
- Do not create a giant generic custom-field system as a substitute for typed domain models.
- Do not perform production DDL, data migration, tenant backfill, deployment or merge as part of architecture documentation.

## 11. Non-destructive evolution policy (mandatory)

The product owner requires additive-only development. This policy takes precedence over refactoring convenience.

1. Never delete an existing feature, route, menu item, table, column, view, function/RPC, trigger, policy, storage object, translation key, export format, or user workflow as part of an enhancement.
2. Never drop, truncate, rename, repurpose, or overwrite existing database objects or stored data. Never perform destructive data cleanup.
3. Prefer additive schema evolution: new nullable columns, new tables, new indexes, new versioned configuration records, new RPCs, and compatibility views/adapters. A new required field must have a safe default/backfill plan and must not break older clients.
4. Preserve existing public JavaScript function names, route identifiers, data contracts, RPC signatures, storage paths, import/export formats and existing profile snapshots. If a replacement is needed, add the new implementation alongside the old one and retain a compatibility adapter.
5. When improving an existing screen, keep its current actions and workflows available. Add the new capability in a clearly separated section or optional mode; do not silently remove or change existing behavior.
6. Do not overwrite an existing configuration snapshot when adding new organization metadata. Merge only the explicitly edited keys and preserve unknown keys and historical configuration.
7. Every database change requires a forward migration, precondition checks, post-migration verification, backup/restore or rollback strategy, and tests against a representative copy. Never test migrations against production data.
8. If a desired change cannot be implemented without a destructive operation, stop and present the impact and a non-destructive alternative for explicit product-owner approval. Do not proceed by assuming consent.
9. Removal/deprecation is out of scope unless the product owner separately requests it with an explicit object-by-object scope and approved recovery plan.
10. Before each release, compare the previous and new route/menu/API/schema inventories and demonstrate that existing capabilities remain available.

### Additive-only acceptance gate

A change is acceptable only if:
- Existing routes, menu actions, screens, records, schema objects, RPC signatures and integrations remain present and compatible.
- Existing configuration snapshots retain all unknown and historical keys.
- Existing records are not deleted, truncated or silently rewritten.
- New modules can be disabled without breaking the existing portal.
- CI includes a regression/inventory check for protected legacy routes and contracts, plus database migration tests where applicable.
