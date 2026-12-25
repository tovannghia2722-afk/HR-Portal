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
