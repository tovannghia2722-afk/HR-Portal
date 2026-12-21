# Core HR Domain Model & Compatibility Plan

Audit basis: read-only inspection of the current HR Portal branch and Supabase catalog on 2026-12-22. No production DDL or data writes were performed.

## 1. Existing source-of-truth map

| Existing object | Observed shape / role | Preserve and extend by |
|---|---|---|
| `profiles` | Auth-linked employee identity and operational summary: id, email, name, dept, pos, role, phone, birthday, start_date, employee_code, status, location, branch, probation_end, official_date, manager_id, emergency contacts, employee_type, exit_date/reason, archived_at | Keep as the compatibility identity/profile surface. Do not overload it with every employment event or sector-specific field. |
| `emp_master` | One row per user_id with a JSONB `data` document and update metadata | Retain existing JSON keys and readers. Add schema/version metadata only additively and validate custom fields without breaking older documents. |
| `emp_fields` | Configurable field definitions: key, label, type, options | Keep custom-field definitions backward compatible; introduce classification/validation metadata through optional extension/config rather than reinterpreting existing keys. |
| `employee_history` | user_id, effective_date, change_type, old_value, new_value, reason, actor/time | Preserve as an immutable event/history surface. New structured event details should be additive; never rewrite historical values. |
| `employee_documents` | user_id, document_type/name, due_date, storage_path, status, note, verifier/time, creator/time | Extend with metadata for issuer, issue/expiry, version, confidentiality, retention and verification evidence only after storage/RLS design. Keep private file paths and existing upload flow. |
| `departments` | code, bilingual names, manager_id, location, headcount_budget, active | Current department tree/structure is limited. Future organization model should support parent, unit type, cost center, effective dates and multiple organizational dimensions without changing current IDs or meaning. |
| `hr_code_assignments` | Code type and assigned identifier history/metadata | Keep employee-code generation and its existing RPC contract. Add new code types through the existing code registry rather than changing old formats. |
| `contracts` | user_id, type, start_date, end_date, status, created_at | Existing contract records remain intact. Add contract metadata/versioned templates, amendments and signature lifecycle only after mapping every existing consumer. |
| `contract_flow` | user_id, kind, contract_no, stage, dates, note, JSONB history, actor/time | Preserve current flow states and history. Do not treat this as a complete appointment/decision engine until states and consumers are mapped. |
| `onboarding_tasks` | Per-user task title, due date, completed state and completion actor/time | Keep existing checklist IDs and states. Add reusable templates, dependencies, owners, SLA and evidence in a versioned additive design. |
| `offboarding_tasks` | Per-user exit tasks, owner role, due date, status, completion actor/time | Preserve existing offboarding tasks; extend to clearance domains, approvals and final settlement without deleting completed tasks. |

## 2. Important current-model limitations

1. `profiles` has a single `dept`, `pos`, `branch` and `manager_id`. This cannot safely represent multiple concurrent assignments, dotted-line reporting, effective-dated transfers or historic organization charts by itself.
2. `emp_master.data` is flexible JSONB, but a free-form document alone is not a strong canonical model for statutory identifiers, effective dates, sensitive fields, uniqueness and relational reporting.
3. `employee_history` stores old/new values as text. It is useful history but not a typed employment-event ledger.
4. `departments` does not currently expose a parent relation or effective dates in the inspected schema.
5. `contracts` is minimal and has multiple overlapping RLS policies. It is not sufficient alone for public-service appointment decisions, multiple concurrent employment relationships, contract versions or signature lifecycle.
6. Existing tables link directly to `profiles.id`; preserve those links as the stable person/account compatibility anchor.

## 3. Target logical model — additive, not yet implemented

The target is a logical design. It must be reconciled with every existing table, frontend consumer, RPC, policy and export before any DDL is proposed.

### Person and account
- Person identity remains anchored to the existing profile/auth ID.
- Optional person attributes are separated from account/authentication state.
- Sensitive identifiers are classified by purpose and scope; do not expose them in general profile APIs.

### Employment relationship
- A person may have one or more employment relationships when the organization's legal model allows it.
- Relationship types are configurable: employee, public servant, public-service employee, contractor, intern, volunteer, seasonal, part-time and other.
- Lifecycle states are explicit and effective-dated: pre-hire, probation, active, suspended, leave, secondment, ended, retired and archived.
- Each relationship records start/end dates, legal basis, employer/legal entity reference, work location, FTE, employment category, source document and lifecycle status.
- Never infer legal status solely from a free-text employee_type.

### Position and assignment
- Position catalog: code, title, job family, level/grade, competencies, qualification requirements and sector tags.
- Position control: approved establishment, funded/occupied/vacant status, FTE and budget reference.
- Assignment: person + employment relationship + position + organization unit + manager/reporting scope + effective dates + allocation/FTE + appointment basis.
- Support primary, secondary, acting, temporary, concurrent and project assignments.
- Effective-date overlap validation must be configurable; some organizations permit concurrent assignments.

### Organization
- Preserve current departments and IDs as a compatibility layer.
- Future structure can represent legal entity, division, department, branch, campus, hospital, ward, project, site and team.
- Organizational membership and reporting relationships must be effective-dated; matrix reporting is distinct from the legal manager.
- Do not assume shared-database multi-tenancy. Current product documentation describes one Supabase project per organization.

### Employment events and decisions
- Typed event categories: hire, confirmation, renewal, transfer, promotion, demotion, secondment, acting assignment, pay change, leave, return, suspension, discipline, retirement, resignation and termination.
- Each event references the relevant relationship/assignment, effective date, approval record, legal basis, source documents and actor.
- Historical event records are append-only; corrections use a new correcting event with reason and audit trail.

## 4. Compatibility and rollout contract

- Existing `profiles`, `emp_master`, `emp_fields`, `employee_history`, `employee_documents`, `departments`, `contracts`, `contract_flow`, onboarding/offboarding and code-assignment tables remain available.
- Existing routes, IDs, public JS methods, RPC signatures, JSON keys, storage paths, imports/exports and translation keys remain valid.
- New data may be introduced only with nullable/default-safe additive structures and a compatibility adapter; no backfill or write-through is permitted until its mapping is reviewed and approved.
- Existing rows are not automatically converted into new legal employment relationships. Any migration must be previewable, reconciled, reversible and owner-approved.
- Archive/status is preferred over deletion. No cascade delete may be introduced into employment-history data.
- Every new sensitive field requires purpose, classification, access scope, retention and audit requirements before implementation.

## 5. Immediate next implementation slices

1. Build a route → table → RPC → RLS policy dependency inventory for Core HR.
2. Review the contract table's permissive policy composition and resolve it additively before adding new contract capabilities.
3. Add a read-only data-quality dashboard for missing employee codes, invalid date ranges, duplicate identifiers and incomplete personnel dossiers; do not auto-correct records.
4. Implement reusable, versioned personnel dossier templates and expiry queues using existing document records as the compatibility surface.
5. Only then propose an additive typed relationship/position schema and test it with synthetic records outside production.

## 6. Security finding: contracts policy

Read-only `pg_policies` inspection found a permissive policy on `public.contracts` named `Allow all access to contracts`, command `ALL`, role `public`, with `USING (true)`. PostgreSQL permissive policies combine with OR, so narrower HR/owner policies do not neutralize this broad policy. This is a serious access-control concern because contracts contain employment data.

A separate draft `11_contracts_additive_guard.sql` adds two uniquely named RESTRICTIVE policies intended to narrow access without dropping or replacing existing policies. One denies `anon` explicitly without a profile lookup; the other constrains `authenticated` users:
- authenticated employee: read own contract only;
- HR: read/manage all contracts;
- anonymous sessions: denied by a separate false policy;
- inserts/updates/deletes: HR only.

**This is a proposed fix only. It has not been executed.** Before any application, verify behavior with anon, employee, HR and admin test identities in an approved non-production environment; confirm the application only expects HR writes; test PostgREST behavior and ensure no policy recursion or permission errors. Do not deploy to production without explicit owner approval.

The policy audit also found overlapping `contracts` policies and several HR helper functions declared SECURITY DEFINER with `search_path=public`; those function definitions and execute grants require a separate least-privilege review. This document does not claim the entire database is secure.
