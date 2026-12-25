# HR Agent Legal & Payroll Hardening (2026-12-26)

## Scope

This change hardens the existing `hr-agent-legal.js` and its current `hr-agent-super.js` integration on `main`. It does not replace the agent, create a second legal database, change routes, or modify employee records.

## Changes

- Effective-date evaluation now uses the `Asia/Ho_Chi_Minh` calendar date rather than the UTC date. Explicit `DD/MM/YYYY` queries are parsed and validated before the calculation selects rules.
- The combined BHXH/BHYT/BHTN preview now requires all six employee/employer rates, a declared wage region, the configured BHXH/BHYT reference ceiling, the BHTN ceiling multiplier and the selected region's minimum wage. Missing or invalid inputs block the calculation rather than returning misleading partial totals.
- PIT preview input is explicitly defined as monthly wage income **after deductible compulsory insurance** and **before personal/dependent deductions**. Gross salary is redirected to the existing Gross ↔ Net calculator so mandatory insurance is not silently omitted.
- The 2027 catalogue grows from 19 to 24 records, adding Law 54/2026/QH16, the 212/2026 consolidated Health Insurance Law, the 214/2026 consolidated Law on Medical Examination and Treatment, Decision 2565/QĐ-TTg and Decree 451/2026/NĐ-CP.
- The HR readiness checklist includes healthcare/BHYT and labour-complaint follow-up items.

## Official source records added

| Instrument | Issued | Effective / note | HR purpose |
|---|---:|---|---|
| 54/2026/QH16 | 2026-11-21 | 2027-03-01 | Amendments include the Health Insurance Law and other healthcare-related laws. |
| 212/2026/VBHN-LQ-VPQH | 2026-12-23 | Consolidated reference; not a new effective date | Current consolidated Health Insurance Law for clause-level review. |
| 214/2026/VBHN-LQ-VPQH | 2026-12-23 | Consolidated reference; not a new effective date | Current consolidated Law on Medical Examination and Treatment; supports healthcare HR credential checks. |
| 2565/QĐ-TTg | 2026-12-22 | Implementation plan for Law 54/2026/QH16 | Tracks implementation tasks and responsible owners. |
| 451/2026/NĐ-CP | 2026-12-22 | Effective 2026-12-22 | Labour and occupational-safety grievance handling workflow. |

Official Government portal records:
- [Law 54/2026/QH16](https://vanban.chinhphu.vn/?classid=1&docid=220667&pageid=27160&typegroupid=3)
- [Consolidated Health Insurance Law 212/2026/VBHN-LQ-VPQH](https://vanban.chinhphu.vn/?docid=220827&pageid=27160)
- [Consolidated Medical Examination and Treatment Law 214/2026/VBHN-LQ-VPQH](https://vanban.chinhphu.vn/?classid=0&docid=220829&pageid=27160)
- [Decision 2565/QĐ-TTg](https://vanban.chinhphu.vn/?classid=0&docid=220796&pageid=27160)
- [Decree 451/2026/NĐ-CP](https://vanban.chinhphu.vn/?classid=1&docid=220795&pageid=27160)

## Legal-corpus boundary

The seeded `law_docs` entries are catalogue metadata, summaries and HR impact notes. They are **not represented as the full signed legal text**. For exact article/clause answers, HR/legal must import the official full text and review the amendment chain. Consolidated documents 212 and 214 are marked without an independent `effective_from` date because a consolidated text date is not itself a new commencement date. The agent continues to show source links and verification warnings.

## Calculation boundaries

- Insurance preview is an estimate based on effective-dated `payroll_rules`; HR must confirm the person's statutory coverage, salary components and special-case treatment.
- The preview refuses to calculate combined contributions if any required rate, cap or region value is unavailable or invalid.
- PIT preview is not a replacement for a full payroll tax assessment. It does not infer residency, exemptions, other deductible items or special employment arrangements. For Gross salary, use the existing Gross ↔ Net calculator.
- No payroll posting or employee-data mutation is performed by these previews.

## Storage, security and deployment

- No new Supabase table or SQL migration is introduced.
- No production SQL, production schema, ACL, RLS or employee record is changed.
- Legal catalogue updates continue to use the existing HR-authorized, explicit-confirmation import workflow into `law_docs` and `payroll_rules`.
- No external AI provider, third-party API or external document fetch is added to the browser runtime.
- Existing `hr-agent.js`, `hr-agent-super.js`, skills, routes and permission checks remain in place.

## Regression coverage

The existing `scripts/test-hr-agent-legal.cjs` workflow now covers Vietnam-local date rollover, explicit date parsing, incomplete insurance parameters, missing wage region, correct capped contribution totals, PIT input boundaries, Gross-to-Net routing, legal record discovery, 24-record import, HR-authored field preservation and import idempotency.
