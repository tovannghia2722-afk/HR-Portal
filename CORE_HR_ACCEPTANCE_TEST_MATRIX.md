# Core HR Acceptance Test Matrix

Status: test design only. These cases have not been executed against production or a non-production database.

## 1. Identity and profile compatibility

| ID | Scenario | Expected result |
|---|---|---|
| CHR-001 | Existing employee opens own profile | Existing fields and custom `emp_master.data` keys remain visible |
| CHR-002 | HR updates a profile | Existing profile ID, employee code, and history remain intact |
| CHR-003 | Employee attempts to change protected HR-only fields | Rejected server-side; no partial update |
| CHR-004 | New optional field is absent in an older profile | UI uses safe default; no exception or destructive backfill |
| CHR-005 | Custom field definition is renamed/retired | Old key/data remains readable and exportable |

## 2. Employment relationship and position model (future capability)

| ID | Scenario | Expected result |
|---|---|---|
| CHR-010 | One person has a primary and a concurrent assignment | Both assignments coexist with distinct effective dates and scopes |
| CHR-011 | Transfer becomes effective next month | Current assignment remains historically correct; future assignment activates on date |
| CHR-012 | Acting assignment ends | Acting record closes; substantive assignment remains intact |
| CHR-013 | Two overlapping assignments violate an organization policy | Validation blocks only when that policy disallows overlap |
| CHR-014 | Secondment across units/entities | Home and host relationships remain distinguishable |
| CHR-015 | Public-service appointment differs from labor contract | Appointment decision and contract are distinct linked records |

## 3. Employee lifecycle

| ID | Scenario | Expected result |
|---|---|---|
| CHR-020 | Candidate is hired | Recruitment record is linked to, not overwritten by, the employee profile |
| CHR-021 | Onboarding checklist template is revised | Existing issued checklist retains its original template version |
| CHR-022 | Probation is confirmed | Confirmation event and source decision are auditable |
| CHR-023 | Employee resigns | Offboarding, clearance, asset return and final payroll are tracked independently |
| CHR-024 | Former employee is rehired | Historical relationship remains; new relationship/event is recorded without reusing old dates |

## 4. Documents and personnel dossier

| ID | Scenario | Expected result |
|---|---|---|
| CHR-030 | Required document is missing | Completeness dashboard flags it; no auto-generated fake evidence |
| CHR-031 | Credential approaches expiry | Alert is routed to authorized owner; document remains private |
| CHR-032 | Document is replaced by a new version | Prior version and verification history remain accessible to authorized auditors |
| CHR-033 | Employee requests own dossier | Only permitted documents are returned |
| CHR-034 | Unauthorized manager requests sensitive identity/bank/disciplinary file | Access denied and denial is logged where supported |

## 5. Contract access guard (draft SQL 11)

| ID | Role | Action | Expected result |
|---|---|---|---|
| SEC-CT-001 | anon | SELECT any contract | Denied |
| SEC-CT-002 | anon | INSERT/UPDATE/DELETE | Denied |
| SEC-CT-003 | employee A | SELECT own contract | Allowed |
| SEC-CT-004 | employee A | SELECT employee B contract | Denied |
| SEC-CT-005 | employee A | INSERT/UPDATE/DELETE any contract | Denied |
| SEC-CT-006 | HR | SELECT all contracts | Allowed |
| SEC-CT-007 | HR | INSERT/UPDATE/DELETE contract | Allowed |
| SEC-CT-008 | user with no profile | SELECT/WRITE contracts | Denied |
| SEC-CT-009 | service_role | Expected backend-only behavior | Validate separately; service_role bypasses RLS by design |

These tests must run with real JWT role contexts in an approved non-production project. Do not simulate RLS by running as postgres and assume it proves user access.

## 6. Multi-sector regression

- Public service: appointment, grade/step, transfer, secondment and dossier.
- Healthcare: clinical/non-clinical separation, professional credential expiry and shift/on-call.
- Education: academic/non-academic staff, teaching load and school-year calendar.
- Enterprise: probation, labor-contract renewal, variable pay and multi-site workforce.
- Field operations: remote/site attendance, mobilization and safety credential.
- Non-profit: volunteer lifecycle and grant-funded assignment.

## 7. Release gates

- All legacy route/view IDs and current public function/RPC contracts remain available.
- All current tables, columns, constraints, policies, triggers, storage objects and historical rows remain intact unless the owner explicitly approves a specific change.
- No destructive SQL, no implicit data conversion, no hidden feature removal.
- RLS tests pass for anon, employee, manager, HR and privileged backend roles.
- Concurrent approval and payroll-close tests pass.
- Backup/restore and rollback procedure are rehearsed.
- Browser E2E passes in both supported languages and mobile/desktop layouts.
- Owner reviews the exact diff and explicitly approves merge/deployment.


## Employee dossier quality center — additive UI slice

- New HR-only route: `dossierQuality`, added to the People menu without changing existing route IDs.
- Read-only checks: five foundational profile fields (employee code, name, department/unit, position, start date), duplicate employee codes, inconsistent lifecycle dates, and existing employee-document expiry/status signals.
- The score is a data-completeness indicator only; it is not a legal-compliance score and does not assume the same mandatory dossier checklist for every sector.
- No automatic correction, backfill, document creation, deletion, or database write is performed.
- Regression gate: inline JavaScript parse + `scripts/check-dossier-quality.cjs` verifies route registration and the read-only contract.
- Acceptance: verify HR-only access, empty-state behavior, mixed VI/EN translation, large employee lists, duplicate codes, missing profile fields, expired/upcoming documents, and confirm existing employee routes and exports remain unchanged.


## 8. Integration Gateway endpoint validation

| ID | Scenario | Expected result |
|---|---|---|
| INT-SEC-001 | Configure an HTTPS endpoint with a fully qualified public DNS hostname | Metadata validation accepts the endpoint shape; no provider call is implied |
| INT-SEC-002 | Configure HTTP, URL userinfo, URL fragments, or secret-like query parameters | Validation rejects the endpoint |
| INT-SEC-003 | Configure IPv4 or IPv6 literal endpoints, including loopback/private examples | Validation rejects every IP-literal endpoint |
| INT-SEC-004 | Configure local/reserved suffixes such as \`.localhost\`, \`.internal\`, \`.test\`, \`.example\`, \`.invalid\` or \`.onion\` | Validation rejects the hostname |
| INT-SEC-005 | Configure a single-label hostname or invalid/overlong DNS label | Validation rejects the hostname |
| INT-SEC-006 | Browser endpoint probe runs against an accepted public REST endpoint | GET only, cookies omitted, no authorization header, 10-second timeout |
| INT-SEC-007 | Browser reports CORS, DNS or TLS failure | UI does not claim the provider server is offline |
| INT-SEC-008 | Any connector metadata is validated or endpoint is probed | No employee payload, credentials, SQL, schema, RLS or ACL change occurs |

These tests cover URL/hostname shape only. They do not replace DNS resolution checks, outbound allowlisting, provider contract tests or security review for a future server-side adapter.
