# HR Legal Corpus — Full-text ingestion

## Purpose

This adds a controlled preparation pipeline for full legal text. The agent's current `law_docs.content` field is the searchable full-text field; the current legal search already reads it and can extract saved article/clause excerpts. This pipeline prepares validated rows for the existing HR-authorized import workflow. It does **not** connect to a third-party legal API, fetch documents over the network, or write to Supabase.

## Authoritative source order

1. Prefer the signed text published in the Electronic Gazette (`congbao.chinhphu.vn`) as the legally authoritative publication.
2. Use the National Legal Database (`vbpl.vn`) and Government document portal (`vanban.chinhphu.vn`) for discovery, metadata, consolidated texts and cross-checking.
3. Keep the original downloaded PDF alongside the extracted text and compare the extracted text with the PDF before marking the record reviewed. Consolidated text is a research aid; it is not a new commencement instrument.

The Ministry of Justice states that the new National Legal Database has operated at `vbpl.vn` since 23 April 2026. See [MOJ announcement](https://cntt.moj.gov.vn/portal/tin-tuc/chi-tiet/khai-truong-co-so-du-lieu-quoc-gia-ve-phap-luat-phien-ban-moi-te7amm2f64.html).

## Prepare a batch

Create a private working folder outside the public repository, for example:

```text
legal-source-batch/
  manifest.json
  texts/
    01-2026-QH16.txt
  originals/
    01-2026-QH16.pdf
```

Extract text from the official PDF with a trusted local PDF utility, preserving page order and article headings. Keep the PDF as the original evidence. The script currently accepts UTF-8 `.txt` only; it deliberately does not claim to parse PDF signatures or verify the signed PDF itself.

Example manifest:

```json
{
  "documents": [{
    "source_file": "texts/01-2026-QH16.txt",
    "doc_no": "01/2026/QH16",
    "title": "Luật ...",
    "issuer": "Quốc hội",
    "issued_date": "2026-01-01",
    "effective_from": "2026-03-01",
    "effective_to": null,
    "url": "https://vbpl.vn/...",
    "source_kind": "official-gazette",
    "verified_by": "HR Legal",
    "verified_at": "2026-12-26",
    "summary": "Optional HR-reviewed summary",
    "hr_impact": "Optional HR-reviewed impact"
  }]
}
```

Run:

```bash
node scripts/prepare-legal-corpus.cjs --manifest legal-source-batch/manifest.json --out legal-source-batch/staging.json
node scripts/test-legal-corpus-ingestion.cjs
```

The staging file contains `law_docs`-compatible fields, complete `content`, SHA-256 of the exact extracted source bytes, and an article/clause index. It is review-only. It does not upload itself.

## Review and import safeguards

- Verify document number, issuing body, dates, amendments, replacement/expiry status and official URL.
- Compare text and tables with the signed Gazette PDF; OCR output must be checked manually.
- Ensure the PDF and extracted text are the same version; retain original PDF, extraction tool/version and reviewer evidence in the private HR legal archive.
- Never mark a consolidated text as a new commencement date merely because its consolidation date is newer.
- Import only after explicit HR/legal confirmation using the existing HR Portal permission-controlled legal-library workflow. Do not bypass RLS or call Supabase directly from this script.
- Do not put employee records, private case files or confidential legal advice into this public source-corpus pipeline.

## Current limitations

- PDF download, OCR, digital-signature verification, amendment graph construction and automatic Supabase import are intentionally not implemented.
- Article indexing recognizes common Vietnamese `Điều N` and numbered-clause layouts; unusual tables, annexes and multi-level numbering need human review.
- This pipeline prepares full text; it does not itself certify legal validity or resolve conflicts between instruments.


## HR Portal browser ingestion (additive extension)

The offline prepare-legal-corpus.cjs workflow above remains the review-only batch option. A separate HR-only UI is now added to the existing Pháp luật HR → Văn bản tab for direct PDF/TXT ingestion into the HR Portal.

- HR selects an existing law_docs record; a new catalogue is not created.
- PDF text extraction runs in the browser with pinned PDF.js 6.5.438. Only the PDF.js library/worker code is fetched from the pinned CDN; the selected document contents are parsed locally in the browser.
- The original source PDF/TXT is uploaded only after HR clicks import, to the existing private hr-docs Storage bucket under a document-specific path.
- The parser identifies Vietnamese PHẦN, CHƯƠNG, PHỤ LỤC, Điều, numbered khoản and lettered điểm, and preserves page references for each extracted chunk.
- Each import gets a UUID and SHA-256. Its sections are staged inactive; a single invoker-rights activation RPC switches the active version after all chunks are present. An earlier version remains stored and traceable as inactive.
- Verified relations between documents (amends, replaces, implements, consolidates, suspends, guides, related) are shown in HR Agent legal answers. Unverified relations are not treated as authoritative.
- Scanned-image-only PDFs are rejected in this first release; no OCR or AI inference is performed. Table-heavy layouts and unusual legal formatting still need HR/legal review.

### Database rollout prerequisite

The browser ingestion UI checks whether both law_doc_sections and law_doc_relations are available before enabling its import controls. When the additive migration has not been applied, the UI displays a setup notice and keeps the buttons disabled. This avoids uploading files that cannot yet be indexed.

The new SQL file is 26_law_document_fulltext_ingestion.sql. It adds the section and relationship tables, indexes, RLS policies, law_docs source/version metadata and an invoker-rights active-version switch. It is committed for review only: it has not been applied to Supabase in this change. Apply it to staging first, validate RLS/Storage/CI and a non-sensitive official legal PDF, then follow the project's normal approval process before any production rollout.

The original offline batch staging tool and this browser importer complement each other: the first is suitable for preparing and reviewing source batches outside the live system; the second is the HR-controlled path for storing an original in private Storage and activating a searchable version in the existing portal library.
