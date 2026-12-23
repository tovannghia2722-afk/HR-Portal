#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const assert = require('node:assert/strict');

const sql = fs.readFileSync('12_work_shifts_rls.sql', 'utf8');
const html = fs.readFileSync('index.html', 'utf8');
const audit = fs.readFileSync('LIVE_RLS_CATALOG_AUDIT.md', 'utf8');

assert.match(sql, /create\s+policy\s+work_shifts_read_authenticated_20261222[\s\S]*?as\s+permissive[\s\S]*?for\s+select[\s\S]*?to\s+authenticated[\s\S]*?using\s*\(true\)/i);
assert.match(sql, /create\s+policy\s+work_shifts_hr_manage_20261222[\s\S]*?as\s+permissive[\s\S]*?for\s+all[\s\S]*?to\s+authenticated[\s\S]*?using\s*\(public\.hr_is_staff\(\)\)[\s\S]*?with check\s*\(public\.hr_is_staff\(\)\)/i);
assert.doesNotMatch(sql, /to\s+anon/i, 'No anonymous access policy may be added');
assert.match(sql, /\bbegin;/i);
assert.match(sql.trimEnd(), /commit;$/i);
assert.doesNotMatch(sql, /^\s*(drop|delete\s+from|truncate|create\s+or\s+replace|alter\s+.*drop)\b/im);

assert.match(html, /work_shifts/);
assert.match(html, /tb:"work_shifts"/);
assert.match(audit, /work_shifts[\s\S]*?work_shifts_read_authenticated_20261222/i);
assert.match(audit, /work_shifts_hr_manage_20261222/i);
assert.match(audit, /only HR\/Admin can manage them/i);

console.log('Work-shifts RLS contract passed; static source checks and live catalog documentation are aligned.');
