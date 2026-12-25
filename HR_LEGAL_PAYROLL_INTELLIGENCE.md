# HR Legal & Payroll Intelligence — implementation notes

## Scope
This is an additive extension of the existing in-browser `hr-agent.js`. It does not replace the agent, alter existing routes, read employee rows, or call an external AI provider.

## Architecture
- Legal catalogue and article chunks: `hr_legal_documents`, `hr_legal_chunks`.
- Verified, effective-dated numeric/configuration rules: `hr_legal_rules`.
- PostgreSQL full-text search uses a GIN index; no vector API or external embedding service is required.
- HR/admin maintain the corpus. Published legal documents are readable by authenticated users. Unverified calculation rules are never used by the calculator.
- The agent answers from indexed text and cites document number, article reference, effective date, and official source URL.
- Exact calculation is deterministic and uses only verified rules valid on the requested calculation date. If any required parameter is missing, it returns an explicit "not configured / needs verification" result rather than guessing.

## Seeded official records
- 41/2024/QH15 — Social Insurance Law, effective 2025-07-01.
- 74/2025/QH15 — Employment Law, effective 2026-01-01.
- 109/2025/QH15 — Personal Income Tax Law, effective 2026-07-01.
- 108/2025/QH15 — Tax Administration Law, effective 2026-07-01.
- 09/2026/QH16 — tax-law amendment, effective 2026-04-24.
- 52/2026/QH16 — amendments covering the Labor Code and Employment Law, effective 2027-03-01.
- 53/2026/QH16 — Social Insurance Law amendment, effective 2027-03-01.
- 54/2026/QH16 — amendments including the Health Insurance Law, effective 2027-03-01.
- 57/2026/QH16 — amendments to Occupational Safety and Health Law, effective 2027-03-01.
- 33/2026/QH16 — tax-law amendment with provisions effective from 2027-01-01 (check its specific transitional clauses).
- 192/2026/VBHN-LQ-VPQH — consolidated Personal Income Tax Law issued 2026-12-21.

Seed rows are official-document metadata and source links, not a claim that full text has been ingested. The HR administrator must import/verify the official text and split it into article chunks before the agent treats it as searchable legal content. Insurance rate rules are percentages (for example, 8 means 8%). PIT bracket rates are decimal fractions (for example, 0.05 means 5%); each bracket object uses `up_to` in VND and `rate`, with the final bracket using `up_to: null`.

## Safety and operational rules
1. Never apply an upcoming document before its effective date.
2. Never treat a consolidated document as an independent amendment; retain links to amending instruments.
3. Never infer a missing contribution rate, salary ceiling, tax bracket, dependent deduction, or minimum wage.
4. Store rule values with validity dates and source article. HR/legal reviewer must verify before enabling a rule.
5. Keep legal corpus separate from employee personal data. No employee records are sent to an external service.
6. Migration is additive. Review and run it in a staging Supabase project first; do not run on production without owner approval.
7. This branch does not deploy Edge Functions or modify Supabase production.

## Open-source references
- PostgreSQL full-text search (PostgreSQL documentation): https://www.postgresql.org/docs/current/textsearch.html
- Apache Tika (document extraction): https://tika.apache.org/
- Tesseract OCR (scanned documents): https://github.com/tesseract-ocr/tesseract
- Anthropic knowledge-work-plugins HR example (Apache-2.0; workflow reference, not runtime dependency): https://github.com/anthropics/knowledge-work-plugins/tree/main/hr
- Supabase Postgres / RLS: https://supabase.com/docs/guides/database/postgres/row-level-security

No runtime dependency on these external services is introduced.
