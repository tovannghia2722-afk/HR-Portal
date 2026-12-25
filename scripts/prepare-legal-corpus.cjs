#!/usr/bin/env node
'use strict';

/**
 * Build a review-only law_docs import package from text extracted from official legal files.
 * No network access, database access, employee data, or automatic production writes.
 *
 * Usage:
 *   node scripts/prepare-legal-corpus.cjs --manifest path/to/manifest.json --out path/to/staging.json
 *
 * Manifest: { "documents": [{ "source_file":"texts/law.txt", "doc_no":"...",
 *   "title":"...", "issuer":"...", "issued_date":"YYYY-MM-DD",
 *   "effective_from":"YYYY-MM-DD|null", "effective_to":"YYYY-MM-DD|null",
 *   "url":"https://vbpl.vn/...", "source_kind":"official-gazette|official-portal",
 *   "verified_by":"HR/legal reviewer", "verified_at":"YYYY-MM-DD" }] }
 */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const MAX_FILE_BYTES = 12 * 1024 * 1024;
const TRUSTED_HOSTS = new Set(['vbpl.vn', 'vanban.chinhphu.vn', 'congbao.chinhphu.vn']);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function fail(message) { throw new Error(message); }
function validDate(value, field, required) {
  if ((value == null || value === '') && !required) return null;
  if (typeof value !== 'string' || !DATE_RE.test(value)) fail(field + ' must be YYYY-MM-DD');
  const date = new Date(value + 'T00:00:00Z');
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) fail(field + ' is not a real calendar date');
  return value;
}
function officialUrl(value) {
  let url;
  try { url = new URL(value); } catch (_) { fail('url must be an absolute HTTPS official-source URL'); }
  if (url.protocol !== 'https:') fail('url must be an HTTPS official-source URL');
  if (!TRUSTED_HOSTS.has(url.hostname.toLowerCase())) fail('url host must be vbpl.vn, vanban.chinhphu.vn or congbao.chinhphu.vn');
  return url.href;
}
function normalizeText(raw) {
  return String(raw).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .split('\n').map(line => line.replace(/[\t ]+/g, ' ').trim()).join('\n')
    .replace(/\n{3,}/g, '\n\n').trim();
}
function extractStructure(text) {
  const lines = text.split('\n');
  const articles = [];
  const articleRe = /^\s*Điều\s+(\d+[a-zA-Z]?)\.?\s*(.*)$/i;
  const clauseRe = /^\s*(\d{1,2}[a-z]?)\.\s+(.+)$/i;
  let current = null, currentClause = null;
  for (const line of lines) {
    const article = line.match(articleRe);
    if (article) {
      current = { article_no: article[1], heading: article[2] || '', text: line, clauses: [] };
      articles.push(current); currentClause = null; continue;
    }
    if (!current) continue;
    const clause = line.match(clauseRe);
    if (clause) {
      currentClause = { clause_no: clause[1], text: line };
      current.clauses.push(currentClause);
    } else if (currentClause) currentClause.text += '\n' + line;
    else current.text += '\n' + line;
  }
  return articles.map(article => ({
    ...article,
    text: article.text.trim(),
    clauses: article.clauses.map(c => ({ ...c, text: c.text.trim() }))
  }));
}
function build(manifestPath, outputPath) {
  const manifestAbs = path.resolve(manifestPath);
  const root = path.dirname(manifestAbs);
  const manifest = JSON.parse(fs.readFileSync(manifestAbs, 'utf8'));
  if (!manifest || !Array.isArray(manifest.documents) || !manifest.documents.length) fail('manifest.documents must be a non-empty array');
  const seen = new Set();
  const documents = manifest.documents.map((entry, index) => {
    const prefix = 'documents[' + index + ']';
    if (!entry || typeof entry !== 'object') fail(prefix + ' must be an object');
    for (const key of ['source_file', 'doc_no', 'title', 'issuer', 'url', 'source_kind', 'verified_by']) {
      if (typeof entry[key] !== 'string' || !entry[key].trim()) fail(prefix + '.' + key + ' is required');
    }
    if (seen.has(entry.doc_no.trim().toLowerCase())) fail('duplicate doc_no: ' + entry.doc_no);
    seen.add(entry.doc_no.trim().toLowerCase());
    const sourcePath = path.resolve(root, entry.source_file);
    if (sourcePath !== root && !sourcePath.startsWith(root + path.sep)) fail(prefix + '.source_file escapes manifest folder');
    if (!/\.txt$/i.test(sourcePath)) fail(prefix + '.source_file must be extracted UTF-8 .txt; preserve the signed PDF separately');
    const stat = fs.statSync(sourcePath);
    if (!stat.isFile() || stat.size < 80 || stat.size > MAX_FILE_BYTES) fail(prefix + '.source_file must be a non-empty text file under 12 MiB');
    const raw = fs.readFileSync(sourcePath);
    const text = normalizeText(raw.toString('utf8'));
    if (text.length < 80 || text.includes('\uFFFD')) fail(prefix + '.source_file is not valid UTF-8 text or is too short');
    if (!/^(?:Luật|Bộ luật|Nghị định|Thông tư|Nghị quyết|Quyết định|Pháp lệnh)\b/i.test(entry.title.trim())) {
      fail(prefix + '.title must identify a legal instrument type');
    }
    const issued = validDate(entry.issued_date, prefix + '.issued_date', true);
    const effectiveFrom = validDate(entry.effective_from, prefix + '.effective_from', false);
    const effectiveTo = validDate(entry.effective_to, prefix + '.effective_to', false);
    const verifiedAt = validDate(entry.verified_at, prefix + '.verified_at', true);
    if (effectiveFrom && effectiveTo && effectiveTo < effectiveFrom) fail(prefix + ' effective_to precedes effective_from');
    if (!['official-gazette', 'official-portal'].includes(entry.source_kind)) fail(prefix + '.source_kind must be official-gazette or official-portal');
    const url = officialUrl(entry.url);
    const digest = crypto.createHash('sha256').update(raw).digest('hex');
    const articles = extractStructure(text);
    if (!articles.length) fail(prefix + '.source_file contains no detectable Điều headings; verify extraction and layout');
    return {
      doc_type: entry.doc_type || 'Văn bản quy phạm pháp luật',
      doc_no: entry.doc_no.trim(),
      title: entry.title.trim(),
      issuer: entry.issuer.trim(),
      issued_date: issued,
      effective_from: effectiveFrom,
      effective_to: effectiveTo,
      status: entry.status || null,
      url,
      group_key: entry.group_key || 'hr_legal_corpus',
      tags: 'corpus:full-text;source:' + entry.source_kind + ';verification:reviewed;sha256:' + digest,
      summary: entry.summary || '',
      hr_impact: entry.hr_impact || '',
      content: text,
      content_sha256: digest,
      source_kind: entry.source_kind,
      verified_by: entry.verified_by.trim(),
      verified_at: verifiedAt,
      article_index: articles.map(a => ({ article_no: a.article_no, heading: a.heading, clauses: a.clauses.map(c => c.clause_no) })),
      article_count: articles.length,
      _review: 'STAGING ONLY — HR/legal reviewer must compare with the signed Gazette/source before import.'
    };
  });
  const out = {
    schema_version: 1,
    generated_at: new Date().toISOString(),
    source_policy: 'Official Vietnamese legal source only; source PDF must be retained and independently checked.',
    import_mode: 'manual-review-only',
    documents
  };
  fs.mkdirSync(path.dirname(path.resolve(outputPath)), { recursive: true });
  fs.writeFileSync(outputPath, JSON.stringify(out, null, 2) + '\n', { flag: 'w' });
  return { count: documents.length, output: path.resolve(outputPath), articles: documents.reduce((n, d) => n + d.article_count, 0) };
}

if (require.main === module) {
  try {
    const args = process.argv.slice(2);
    const get = key => { const i = args.indexOf(key); return i >= 0 ? args[i + 1] : null; };
    if (!get('--manifest') || !get('--out')) fail('usage: node scripts/prepare-legal-corpus.cjs --manifest <manifest.json> --out <staging.json>');
    const result = build(get('--manifest'), get('--out'));
    process.stdout.write('Prepared ' + result.count + ' legal documents / ' + result.articles + ' articles for review: ' + result.output + '\n');
  } catch (error) {
    process.stderr.write('Legal corpus preparation failed: ' + error.message + '\n');
    process.exitCode = 1;
  }
}
module.exports = { build, extractStructure, normalizeText, officialUrl };
