#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const assert = require('node:assert/strict');
const html = fs.readFileSync('index.html', 'utf8');
const start = html.indexOf('/* ═══════════ CHẤT LƯỢNG HỒ SƠ NHÂN SỰ · READ ONLY ═══════════');
const registration = html.indexOf("addView('dossierQuality'", start);
assert.ok(start >= 0 && registration > start, 'Dossier quality module must be registered');
const binding = html.indexOf('Object.assign(window.hx,{', registration);
const close = html.indexOf('});', binding);
assert.ok(binding > registration && close > binding, 'Dossier quality controls must be registered');
const moduleSource = html.slice(start, close + 3);
assert.match(html, /\["dossierQuality","Chất lượng hồ sơ","Dossier quality"\]/, 'People menu must expose the new view');
assert.match(html, /addView\('dossierQuality','Chất lượng hồ sơ','Dossier quality'/, 'New view must be registered');
assert.match(moduleSource, /employee_code/);
assert.match(moduleSource, /employee_documents/);
assert.match(moduleSource, /duplicate/);
assert.match(moduleSource, /dueSoon/);
assert.match(moduleSource, /Không tự sửa dữ liệu|không tự sửa dữ liệu/i);
assert.doesNotMatch(moduleSource, /HXD\.save|HXD\.del|\.insert\s*\(|\.update\s*\(|\.delete\s*\(/i,
  'Dossier quality module must remain strictly read-only');
assert.match(html, /dqSearch:v=>\{DQ\.q=v;[\s\S]*?draw\(\)/);
console.log('Dossier quality read-only contract passed.');
