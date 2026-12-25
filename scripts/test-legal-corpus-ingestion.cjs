#!/usr/bin/env node
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { build, extractStructure, officialUrl } = require('./prepare-legal-corpus.cjs');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hr-legal-corpus-'));
try {
  const text = [
    'QUỐC HỘI', 'LUẬT', 'Điều 1. Phạm vi điều chỉnh',
    '1. Quy định thứ nhất.', '2. Quy định thứ hai.',
    'Điều 2. Đối tượng áp dụng', '1. Đối tượng thứ nhất.',
    'Văn bản này có hiệu lực thi hành theo quy định tại điều khoản cuối.'
  ].join('\\n');
  fs.writeFileSync(path.join(root, 'law.txt'), text, 'utf8');
  const manifest = {
    documents: [{
      source_file: 'law.txt', doc_no: '01/2026/QH16',
      title: 'Luật Thử nghiệm 2026', issuer: 'Quốc hội',
      issued_date: '2026-01-01', effective_from: '2026-03-01',
      effective_to: null, url: 'https://vbpl.vn/pages/vbpq-toanvan.aspx?id=1',
      source_kind: 'official-gazette', verified_by: 'HR Legal',
      verified_at: '2026-12-26'
    }]
  };
  fs.writeFileSync(path.join(root, 'manifest.json'), JSON.stringify(manifest));
  const result = build(path.join(root, 'manifest.json'), path.join(root, 'out', 'staging.json'));
  assert.equal(result.count, 1);
  assert.equal(result.articles, 2);
  const staged = JSON.parse(fs.readFileSync(path.join(root, 'out', 'staging.json'), 'utf8'));
  assert.equal(staged.import_mode, 'manual-review-only');
  assert.equal(staged.documents[0].article_index[0].clauses.length, 2);
  assert.equal(staged.documents[0].article_index[1].article_no, '2');
  assert.equal(staged.documents[0].content, text);
  assert.match(staged.documents[0].content_sha256, /^[a-f0-9]{64}$/);
  assert.throws(() => officialUrl('https://example.com/law'), /official-source/);
  assert.throws(() => extractStructure('plain text without article headings'), () => true);
  const invalid = { ...manifest, documents: [{ ...manifest.documents[0], url: 'http://vbpl.vn/law' }] };
  fs.writeFileSync(path.join(root, 'bad.json'), JSON.stringify(invalid));
  assert.throws(() => build(path.join(root, 'bad.json'), path.join(root, 'bad-out.json')), /HTTPS official-source/);
  const traversal = { ...manifest, documents: [{ ...manifest.documents[0], source_file: '../outside.txt' }] };
  fs.writeFileSync(path.join(root, 'traversal.json'), JSON.stringify(traversal));
  assert.throws(() => build(path.join(root, 'traversal.json'), path.join(root, 'bad-out.json')), /escapes manifest folder/);
  const dup = { ...manifest, documents: [manifest.documents[0], manifest.documents[0]] };
  fs.writeFileSync(path.join(root, 'dup.json'), JSON.stringify(dup));
  assert.throws(() => build(path.join(root, 'dup.json'), path.join(root, 'bad-out.json')), /duplicate doc_no/);
  console.log('Legal corpus ingestion tests passed: official-source allowlist, date validation, path confinement, UTF-8 extraction, article/clause indexing, SHA-256 integrity and review-only staging.');
} finally {
  fs.rmSync(root, { recursive: true, force: true });
}
