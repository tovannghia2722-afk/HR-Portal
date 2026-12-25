# HR Legal Full-text Ingestion — 2026-12-26

## What this adds

This feature extends the current HR Law library. It reuses `public.law_docs` as the canonical legal-document catalogue; it does not create another document catalogue or alter the existing `hr_legal_documents` provider-sync table.

- HR selects an existing legal-document record and imports a PDF, TXT or Markdown file from the law-library tab.
- PDF text is extracted locally in the browser with the pinned PDF.js build. The original PDF is not sent to PDF.js CDN, an AI provider, OCR provider or any external API.
- Vietnamese `PHẦN / CHƯƠNG / PHỤ LỤC / Điều / khoản / điểm` headings are parsed into structured sections with source page ranges.
- The original file is stored in the existing private Supabase Storage bucket `hr-docs`, under `legal-library/{law_doc_id}/...`.
- Each import has a new UUID and SHA-256. New sections are staged as inactive, then switched active only after all chunks are inserted successfully. Earlier versions remain stored but become inactive.
- Search in the HR Agent reads only active article/paragraph sections and includes the page number in a citation. If the new table is unavailable, the existing catalogue summary search remains available and explicitly says that exact full-text citations are not available yet.
- HR can record typed links between instruments: amends, replaces, implements, consolidates, suspends, guides and related. A relation starts as unverified; HR must explicitly confirm that the source documents and cited articles were checked.

## Limits and document quality

- Maximum file size: 25 MB.
- Maximum pages per import: 800.
- Maximum extracted text: 2,000,000 characters.
- Maximum indexed sections: 10,000 per import.
- Maximum section chunk size: 6,000 characters.
- PDF files without an extractable text layer are rejected. This initial release does not OCR scanned images and will not invent article headings from page images.
- The parser is deliberately rule-based, not a legal interpretation engine. Unusual layouts, tables, footnotes, schedules and documents with nonstandard headings must be reviewed by HR/legal after import.
- A successful import means text was extracted and indexed, not that the document remains in force or that the extracted content has been legally verified.

## Database change — review and staging only

`26_law_document_fulltext_ingestion.sql` is an additive migration prepared for review. It is **not automatically executed by GitHub Pages** and is not applied to Supabase production by this PR.

It:
1. Adds active-ingestion and source-file metadata columns to `law_docs`.
2. Adds `law_doc_sections` with page/citation coordinates, a generated PostgreSQL full-text vector and GIN index.
3. Adds `law_doc_relations` with verification state and source/target article fields.
4. Enables RLS on both new tables. Authenticated users can read active law sections and relation metadata; HR can stage/manage inactive sections and edit relationships through the existing `private.hx_is_hr()` authorization helper.
5. Adds an invoker-rights activation function. It switches the active ingest and updates the existing `law_docs` record in one transaction. It is not a `SECURITY DEFINER` function.

Before using ingestion in a connected environment:
- Review the migration and apply it first to a staging Supabase project.
- Confirm the existing private `hr-docs` Storage bucket and its HR-only upload/read policy.
- Run the HR Agent legal test suite and a staging smoke test with a non-sensitive legal PDF.
- Inspect table RLS, Storage policy behavior and Supabase advisors before production rollout.
- Only then apply the reviewed migration to the intended environment under the project's normal change approval.

## No production or employee-data changes

This PR does not apply SQL to Supabase, create a bucket, change Storage policy, read/export employee records, update payroll, or send legal files to an external AI/OCR service. It modifies only the application source, tests, CI and a reviewed migration file.

## Test coverage

`scripts/test-hr-law-ingestion.cjs` covers Vietnamese heading detection, article/clause/point preservation, page references, long-section chunking, no-article handling, inactive staging rows, source-file privacy contract, RLS migration structure, no destructive SQL patterns and active-section retrieval wiring.
