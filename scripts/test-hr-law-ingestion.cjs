#!/usr/bin/env node
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const parser = require('../hr-law-parser.js');

const migration = fs.readFileSync(path.join(__dirname, '..', '26_law_document_fulltext_ingestion.sql'), 'utf8');
const ingestion = fs.readFileSync(path.join(__dirname, '..', 'hr-law-ingestion.js'), 'utf8');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const agent = fs.readFileSync(path.join(__dirname, '..', 'hr-agent-legal.js'), 'utf8');

const sample = parser.parsePages([
  {
    pageNumber: 1,
    text: [
      'PHẦN I',
      'QUY ĐỊNH CHUNG',
      'CHƯƠNG I',
      'NHỮNG QUY ĐỊNH CHUNG',
      'Điều 1. Phạm vi điều chỉnh',
      'Luật này quy định quyền, nghĩa vụ của người lao động.',
      '1. Quy định về hợp đồng lao động và tiền lương.',
      'a) Điểm thứ nhất của khoản một.',
      'b) Điểm thứ hai của khoản một.',
      '2. Quy định về bảo hiểm bắt buộc.',
      'Điều 2. Đối tượng áp dụng',
      'Luật này áp dụng đối với cơ quan, tổ chức, cá nhân.'
    ].join('\n')
  },
  {
    pageNumber: 2,
    text: [
      'CHƯƠNG II',
      'HỢP ĐỒNG LAO ĐỘNG',
      'Điều 3. Nguyên tắc giao kết',
      '1. Các bên tự nguyện giao kết hợp đồng.',
      'a) Không trái pháp luật.',
      'Điều 4. Phụ lục'
    ].join('\n')
  }
]);

assert.equal(sample.stats.page_count, 2);
assert.equal(sample.stats.article_count, 4);
assert.equal(sample.stats.clause_count, 3);
assert.equal(sample.stats.point_count, 3);
assert.equal(sample.stats.has_article_structure, true);

const article1 = sample.sections.find(section => section.section_type === 'article' && section.article_no === '1');
assert.ok(article1);
assert.equal(article1.page_start, 1);
assert.match(article1.heading, /Điều 1\. Phạm vi điều chỉnh/);

const clauses = sample.sections.filter(section => section.section_type === 'clause' && section.article_no === '1');
assert.equal(clauses.length, 2);
assert.equal(clauses[0].clause_no, '1');
assert.equal(clauses[1].clause_no, '2');

const points = sample.sections.filter(section => section.section_type === 'point');
assert.equal(points.length, 3);
assert.deepEqual(points.slice(0, 2).map(section => section.clause_no), ['1', '1']);
assert.deepEqual(points.slice(0, 2).map(section => section.point_ref), ['a', 'b']);

const rows = parser.toDatabaseRows(
  42,
  '123e4567-e89b-42d3-a456-426614174000',
  sample
);
assert.equal(rows.length, sample.sections.length);
assert.ok(rows.every(row => row.law_doc_id === 42));
assert.ok(rows.every(row => row.is_active === false), 'new sections must stay staged until atomic activation');
assert.ok(rows.some(row => row.section_type === 'point' && row.clause_no === '1' && row.point_ref === 'b'));
assert.throws(() => parser.toDatabaseRows(0, 'not-a-uuid', sample), /Invalid legal document id|Invalid ingest id/);

const longPages = [
  {
    pageNumber: 3,
    text: 'Điều 10. Nội dung\\n' + Array.from({ length: 18 }, (_, i) => 'Đoạn nội dung pháp luật số ' + i + ' quy định trách nhiệm và trình tự thực hiện.').join('\\n')
  },
  {
    pageNumber: 4,
    text: Array.from({ length: 30 }, (_, i) => 'Đoạn tiếp theo số ' + (i + 18) + ' quy định nghĩa vụ và căn cứ thực hiện.').join('\\n')
  }
];
const longParsed = parser.parsePages(longPages, { maxSectionChars: 800 });
assert.ok(longParsed.sections.length > 1, 'long content should be split into bounded chunks');
assert.ok(longParsed.sections.every(section => section.content.length <= 800));
assert.ok(longParsed.sections.some(section => section.page_start === 3 && section.page_end === 3));
assert.ok(longParsed.sections.some(section => section.page_start === 4),
  'later chunks must cite the later source page, not the whole article page range');
assert.ok(longParsed.sections.every(section => section.page_end >= section.page_start));

const noStructure = parser.parsePages([{ pageNumber: 1, text: 'Văn bản không nhận diện được số Điều nhưng vẫn có toàn văn hợp lệ và có đủ nội dung để lưu.' }]);
assert.equal(noStructure.stats.has_article_structure, false);
assert.ok(noStructure.sections.length > 0);

assert.match(html, /hr-law-parser\.js/);
assert.match(html, /hr-law-ingestion\.js/);
assert.match(ingestion, /const PDFJS_VERSION = '6\.5\.438'/);
assert.match(ingestion, /storage\.from\('hr-docs'\)\.upload/);
assert.match(ingestion, /law_doc_sections'\)\.select/);
assert.match(ingestion, /law_doc_relations'\)\.select/);
assert.match(ingestion, /migration 26_law_document_fulltext_ingestion\.sql/);
assert.match(ingestion, /hr_activate_law_doc_ingest/);
assert.match(ingestion, /activationAttempted = true/);
assert.match(ingestion, /if \(!activationAttempted\)/);
assert.match(ingestion, /active_ingest_id/);
assert.match(ingestion, /if \(!isHr\(\)\)/);
assert.match(ingestion, /SHA-256/);
assert.doesNotMatch(ingestion, /\bfetch\s*\(/);
assert.doesNotMatch(ingestion, /\bXMLHttpRequest\b|\bWebSocket\b/);
assert.doesNotMatch(ingestion, /service_role|sk-[A-Za-z0-9]{20,}/i);
assert.match(ingestion, /PDF scan.*không tự OCR|PDF scan chưa có lớp chữ sẽ được từ chối, không tự OCR/i);

assert.match(migration, /create table if not exists public\.law_doc_sections/i);
assert.match(migration, /create table if not exists public\.law_doc_relations/i);
assert.match(migration, /enable row level security/i);
assert.match(migration, /to_tsvector\(/i);
assert.match(migration, /security invoker/i);
assert.match(migration, /private\.hx_is_hr\(\)/i);
assert.match(migration, /set is_active = false/i);
assert.match(migration, /set is_active = true/i);
assert.match(migration, /revoke all on function/i);
assert.match(migration, /grant execute on function/i);
assert.match(migration, /unique nulls not distinct/i);
assert.doesNotMatch(migration, /^\s*drop\s+/im);
assert.doesNotMatch(migration, /^\s*delete\s+from\s+/im);
assert.doesNotMatch(migration, /^\s*truncate\b/im);
assert.doesNotMatch(migration, /\bsecurity definer\b/i);

assert.match(agent, /from\('law_doc_sections'\)/);
assert.match(agent, /is_active',true/);
assert.match(agent, /page_start/);
assert.match(agent, /from\('law_doc_relations'\)/);
assert.match(agent, /eq\('verification_status','verified'\)/);
assert.match(agent, /Chuỗi văn bản đã xác minh/);
assert.match(agent, /chưa cài migration nhập toàn văn/i);

console.log(
  'HR Legal Full-text tests passed: Vietnamese article/clause/point parsing, page citations, bounded chunks, staged activation, private file storage contract, HR-only writes, additive RLS schema, version switch, and active-section retrieval.'
);
