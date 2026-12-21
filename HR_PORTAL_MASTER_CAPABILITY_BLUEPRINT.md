# HR Portal — Master Capability Blueprint

> Target: a comprehensive multi-sector HRMS/HRIS from daily HR administration to strategic workforce management. This is a target architecture, not a claim that every capability is already implemented.
>
> **Mandatory additive-only rule:** preserve every existing feature, route, table, column, RPC, trigger, policy, storage object, translation, workflow, export and historical record. Never drop, truncate, rename, repurpose or silently overwrite existing objects/data. Add optional, backward-compatible capabilities. If a fix requires replacing an existing database object, stop and obtain explicit owner approval.

## 1. Product definition

One coherent platform comprising:
- **Core HR:** people, employment, organization, positions, documents and lifecycle.
- **Operational HR:** recruitment, onboarding, attendance, leave, shifts, payroll, statutory administration and employee services.
- **People development:** performance, learning, skills, succession, engagement and workforce planning.
- **Governance:** workflows, audit, compliance, privacy, retention, access reviews and reporting.
- **Optional sector packs:** public administration, healthcare, education, private enterprise, field/project operations and non-profit.
- **Integrations:** identity, email, calendars, biometrics, accounting, banking, e-signature, document storage and statutory systems.

Never assume all organizations share the same employment law, pay model, calendar, approval hierarchy or terminology.

## 2. Full capability catalogue

### A. Organization, governance and workforce structure
Legal entities, branches, campuses, hospitals, sites, departments, divisions, units, teams, cost centers; organization charts and matrix reporting; position catalog, job families, levels, grades, job descriptions and competencies; position control, approved establishment, headcount/FTE budgets, vacancy plans and workforce scenarios; effective-dated restructuring, mergers and historical snapshots; organization profiles, jurisdictions, capability packs, calendars and policy sets.

### B. People records and employee lifecycle
Person master, identifiers, contacts, emergency contacts, dependents and representatives; multiple employment relationships where appropriate; employee, public servant, public-service employee, contractor, intern, volunteer, part-time, seasonal and configurable categories; recruitment conversion, pre-employment checks, onboarding, probation, confirmation, transfer, promotion, secondment, concurrent assignment, suspension, return from leave, retirement, resignation, termination and offboarding; service history, seniority, rehire and effective dates; self-service profile corrections and approvals; restricted identity, bank, tax, insurance, occupational-health and disciplinary records.

### C. Recruitment and talent acquisition
Workforce demand, requisitions, approval, vacancy publication and career pages; candidate CRM, talent pools, referrals, sourcing, duplicate detection and consent; job descriptions, screening, interview plans, panel scheduling, scorecards and calibration; assessments, reference checks, offers and negotiation history; background/credential verification; candidate-to-employee conversion; funnel, source quality, time-to-fill and cost-per-hire analytics.

### D. Employment relations, contracts and personnel dossiers
Contract templates/types, amendments, renewals, addenda, signatures and expiry alerts; appointment/assignment decisions, labor contracts, probation and service agreements; personnel dossier checklists, completeness validation, document versions and retention; employee relations, grievances, complaints, mediation, investigations and disciplinary workflows with restricted access; labor relations, collective agreements and policy acknowledgements; exit interviews, clearance, asset return, final settlement and alumni/rehire.

### E. Time, attendance, scheduling and leave
Calendars, holidays, work patterns, rotating rosters, split shifts and flexible schedules; clock-in/out, mobile/biometric imports, lawful geolocation, exceptions and device reconciliation; timesheets, overtime, on-call, standby, night/weekend/holiday work and compensatory time; leave types, accrual, entitlement, carryover, encashment, leave plans and statutory leave; shift swaps, substitutions, availability, staffing minimums and coverage warnings; attendance corrections, approvals, lock periods, retroactive adjustments and payroll handoff.

### F. Compensation, benefits and payroll
Salary structures, grades/steps, pay bands, 3P models, hourly/daily/monthly pay and multiple currencies; fixed, variable, recurring, one-time, performance, shift, hazard, responsibility, seniority and statutory components; allowances, deductions, advances, loans and reimbursements; payroll calendars, cutoffs, off-cycle payroll, retro-pay, proration, arrears, termination settlement and multi-period adjustments; versioned formulas, traceable inputs, reproducible calculations and maker-checker approvals; payroll register, payslips, bank files, accounting journals, cost allocation and reconciliation; benefits enrollment, eligibility, dependents and employer contributions; payroll freeze/close, controlled reopen and immutable historical snapshots.

### G. Vietnam statutory administration (jurisdiction pack)
Configurable labor-law and social-insurance workflows, increase/decrease, sickness/maternity claims, PIT dependents, withholding, annual finalization and certificates; legal source register with authority, document number, effective dates, jurisdiction, applicability and review owner; versioned calculation parameters, forms, evidence, submission status, reconciliation and deadline alerts. Legal changes require qualified review before production use; software output is not legal advice.

### H. Performance, capability and learning
Goal/OKR/KPI/KRA libraries, cascading goals, check-ins, appraisal cycles and 360 feedback; competency frameworks, role profiles, skills inventory and gap analysis; learning catalog, courses, enrollment, attendance, assessments, certifications, CPD and expiry alerts; development plans, mentoring, coaching, career paths and internal mobility; calibration, performance improvement plans and follow-up; succession pools, critical-role coverage and readiness assessments with restricted access.

### I. Employee experience and shared services
Employee/manager self-service, service catalog, HR helpdesk and case management; letters, certificates, profile changes, leave, overtime, travel, expenses, equipment and approvals; knowledge base, FAQs, policy acknowledgements, announcements, surveys and pulse feedback; tasks, reminders, SLA queues, escalations, delegation and out-of-office routing; secure in-app/email/SMS/push notifications and delivery logs; directory, org chart, mobile-friendly workflows and accessible UI.

### J. Expenses, travel, assets and workplace administration
Expense claims, advances, receipts, mileage, per diem, travel requests and settlement; asset issuance, custody, handover, return, maintenance and loss/damage workflows; uniforms/PPE, access cards, keys, parking, accommodation and workspace allocation; fleet/site/project assignment and safety induction. Keep finance, procurement and inventory as integrated domains rather than silently turning HR into a full ERP.

### K. Optional sector capability packs
- **Public administration/public service:** approved establishment, position-based staffing, appointment and assignment decisions, rank/classification, grade-step progression, transfer/secondment, commendation/discipline, retirement and statutory personnel dossiers.
- **Healthcare:** clinical/non-clinical workforce, professional licenses, scope/credential verification, specialty competencies, mandatory training, on-call/roster coverage and shift premiums. Patient clinical records do not belong in HR.
- **Education:** academic/non-academic staff, qualifications, academic titles/ranks, teaching load, semester/year calendars, research duties and campus appointments.
- **Private enterprise:** probation, labor-contract lifecycle, 3P compensation, sales commissions, variable incentives, multi-site workforce and performance cycles.
- **Field/project operations:** site staffing, travel/per diem, remote attendance, safety certificates, mobilization/demobilization and project cost allocation.
- **Non-profit/association:** volunteers, grant-funded roles, project allocation, volunteer hours, board/committee appointments and grant reporting.

### L. Compliance, risk, privacy and audit
Role- and scope-based access (entity, branch, unit, team, record and field); separation of duties, privileged access reviews and audited emergency access; business audit trail with actor/action/object/before-after summary/time/reason/correlation ID; consent, purpose limitation, data minimization, retention, legal hold, export controls and subject access/correction; sensitive-field masking, secure document access and expiring links; policy register, control library, compliance obligations, evidence, risk and remediation; security monitoring, backup/restore drills and incident response.

### M. Analytics, planning and executive intelligence
Permission-aware operational dashboards; headcount, FTE, turnover, retention, absence, overtime, hiring funnel, payroll/labor cost and budget variance; privacy-safe reporting; skills, succession, learning impact and workforce demand/supply; report builder, saved views, scheduled reports, exports and data dictionary; metric definitions, lineage, calculation version and as-of date; forecasting and AI summaries only with human review and no autonomous employment decisions.

### N. Platform administration and integrations
User lifecycle, SSO/MFA, identity mapping, sessions and account recovery; role/permission designer, scope mapping, feature registry and configuration validation; workflow designer, forms/fields, notification rules, document templates and print layouts; secret-safe API/webhook registry, retry queues and integration health; import/export preview, validation, duplicate handling, dry run and rollback-safe staging; migration tools, backup/restore, environment promotion and release notes; localization, timezone, currency, date/number formats, accessibility and responsive UI; application/database/job observability and diagnostics.

## 3. Mandatory module acceptance contract

Every module must define its purpose/owner/scope; data dictionary and lifecycle states; effective dates and relationships to existing entities; role/scope matrix and privacy classification; create/read/update/archive behavior (archive is not deletion); approval/delegation/SLA/audit; validation, duplicate handling, import/export and recovery; reports and permission-aware metrics; localization/accessibility/help; unit/static, database integration, RLS/role and browser tests; migration preconditions, backup/restore, rollback and proof that legacy features remain.

## 4. Open-source reference study

Study public projects as research references, not as a mandate to transplant code:
- **Frappe HR / frappe/hrms:** employee lifecycle, recruitment, leave, shifts, expenses, payroll, taxation, performance, training, mobile flows, configurable forms, workflows and reports. https://github.com/frappe/hrms
- **ERPNext:** coexistence of HR with accounting, projects, assets and enterprise domains; integration and scaling patterns. https://github.com/frappe/erpnext
- Later candidates for focused review: Odoo Community HR modules, OrangeHRM, Sentrifugo and IceHrm. Check maintenance, architecture, completeness, security and exact license.

### License and provenance gate
Frappe HR project materials identify GPL-3.0. Code reuse is a legal/copyright decision, not casual copy/paste. For each source record repository, exact commit/tag, file paths, author/license headers, SPDX/license text, dependency licenses and review date. Prefer learning domain models, workflows, test cases and UX patterns; independently reimplement if compatibility is unclear. Do not import GPL/AGPL code into this private project without explicit license review and owner decision. Never upload HR Portal source, data, screenshots, schema, secrets or proprietary design to public repositories/issues.

## 5. Delivery roadmap — additive and evidence-led

### Phase 0 — Baseline and preservation
Freeze read-only inventories of routes, menus, public JS functions, tables, columns, views, RPCs, triggers, policies, storage, translations and exports. Build protected legacy-contract tests. Audit pending migrations for DROP/DELETE/TRUNCATE, object replacement, privilege and behavior changes. Resolve approval-flow security design under the strict non-destructive rule before deployment.

### Phase 1 — Core architecture and configuration
Organization profile, jurisdiction, capability registry and versioned policy metadata; position catalog and employment relationship model designed against existing profiles/emp_master/emp_fields/history; reusable workflow templates, delegation, SLA and decision history; data dictionary, privacy classification and permission/scope matrix.

### Phase 2 — Operational completeness
Close recruitment-to-hire, contract/appointment, onboarding/offboarding and employee-service gaps; strengthen attendance/roster/leave and payroll reconciliation with reproducible calculations; add dossier completeness, expiry queues, task center and import/export validation.

### Phase 3 — Sector packs
Implement public service, healthcare, education, enterprise, field and non-profit packs as optional additive extensions. Disabling a pack must never hide or remove existing routes; only newly introduced pack routes may be separately permissioned.

### Phase 4 — Governance, intelligence and integrations
Compliance evidence, privacy/retention, access reviews, audit analytics, integration health, permission-aware dashboards, workforce planning and explainable decision support; improve mobile and employee self-service.

### Phase 5 — Verification and controlled release
Use synthetic data in an approved non-production environment. Test every role/scope, negative access and concurrent approvals. Verify backups/restores and compare legacy contracts. Release only after owner review and explicit approval; never merge or deploy production implicitly.

## 6. Current project status

The existing portal already has substantial foundations in people, recruitment, contracts, attendance, leave, payroll, insurance/tax, performance, training, workflows, legal documents, audit, assets and workspace functions. See CURRENT_CAPABILITY_INVENTORY.md for the observed baseline and gaps. A capability is not complete until its data model, UI, permissions, audit, validation, reports and tests are verified.
