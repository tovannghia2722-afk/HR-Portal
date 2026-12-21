#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const assert = require('node:assert/strict');
const sql = fs.readFileSync('08_ops.sql', 'utf8');
const html = fs.readFileSync('index.html', 'utf8');
const count = (s, re) => (s.match(re) || []).length;
assert.equal(count(sql, /create or replace function public\.hx_guard_appr_flow_insert\(/gi), 1);
assert.equal(count(sql, /create or replace function public\.hx_approval_submit\(/gi), 1);
assert.equal(count(sql, /create or replace function public\.hx_approval_decide\(/gi), 1);
assert.doesNotMatch(sql, /^\s*then\s*$/m);
assert.doesNotMatch(sql, /with check\s*\(\s*true\s*\)/i);
assert.doesNotMatch(sql, /as \$(?:\r?\n)\s*declare/i);
assert.doesNotMatch(sql, /^\$;$/m);
assert.equal(count(sql, /\\$\\$/g) % 2, 0, 'SQL dollar-quote delimiters must be balanced');
for (const fn of ['hx_guard_appr_flow_insert', 'hx_approval_submit', 'hx_approval_decide']) {
  const start = sql.indexOf('create or replace function public.' + fn + '(');
  const end = sql.indexOf('$$;', start);
  assert.ok(start >= 0 && end > start, fn + ' must have a closed function body');
  assert.match(sql.slice(start, end), /security definer[\\s\\S]*?set search_path = ''/i, fn + ' must pin an empty search_path');
}
assert.match(sql, /create policy appr_flows_update_guard[\s\S]*?as restrictive[\s\S]*?using\s*\(public\.hx_is_hr\(\)\)/i);
assert.match(sql, /from public\.appr_flows[\s\S]*?for update/i);
assert.match(sql, /revoke all on function public\.hx_approval_submit\(text, text, numeric, text\) from public/i);
assert.match(sql, /grant execute on function public\.hx_approval_submit\(text, text, numeric, text\) to authenticated/i);
assert.match(sql, /grant execute on function public\.hx_approval_decide\(bigint, boolean, text\) to authenticated/i);
assert.match(html, /sb\.rpc\('hx_approval_submit'/);
assert.match(html, /sb\.rpc\('hx_approval_decide'/);
assert.doesNotMatch(html, /HXD\.save\('appr_flows'/);
console.log('Approval hardening static checks passed.');
