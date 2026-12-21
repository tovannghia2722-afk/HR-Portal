#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const assert = require('node:assert/strict');
const sql = fs.readFileSync('08_ops.sql', 'utf8');
const migration = fs.readFileSync('09_approval_hardening.sql', 'utf8');
const securityMigration = fs.readFileSync('10_security_hardening.sql', 'utf8');
const html = fs.readFileSync('index.html', 'utf8');
const count = (s, re) => (s.match(re) || []).length;
const functions = ['hx_guard_appr_flow_insert', 'hx_approval_submit', 'hx_approval_decide'];

for (const fn of functions) {
  const definition = new RegExp('create or replace function public\\.' + fn + '\\(', 'gi');
  assert.equal(count(sql, definition), 1, fn + ' must be defined exactly once in 08_ops.sql');
  const start = sql.indexOf('create or replace function public.' + fn + '(');
  const end = sql.indexOf('$$;', start);
  assert.ok(start >= 0 && end > start, fn + ' must have a closed function body');
  assert.match(sql.slice(start, end), /security definer[\s\S]*?set search_path = ''/i, fn + ' must pin an empty search_path');

  assert.equal(count(migration, definition), 1, fn + ' must be present exactly once in the deployable migration');
  const migrationStart = migration.indexOf('create or replace function public.' + fn + '(');
  const migrationEnd = migration.indexOf('$$;', migrationStart);
  assert.ok(migrationStart >= 0 && migrationEnd > migrationStart, fn + ' migration body must close');
  assert.match(migration.slice(migrationStart, migrationEnd), /security definer[\s\S]*?set search_path = ''/i);
}
assert.equal(count(sql, /\$\$/g) % 2, 0, '08_ops.sql dollar-quote delimiters must be balanced');
assert.equal(count(migration, /\$\$/g) % 2, 0, 'migration dollar-quote delimiters must be balanced');
assert.doesNotMatch(sql, /^\s*then\s*$/m);
assert.doesNotMatch(sql, /with check\s*\(\s*true\s*\)/i);
assert.doesNotMatch(sql, /as \$(?:\r?\n)\s*declare/i);
assert.doesNotMatch(sql, /^\$;$/m);

assert.match(sql, /create policy appr_flows_update_guard[\s\S]*?as restrictive[\s\S]*?using\s*\(public\.hx_is_hr\(\)\)/i);
assert.match(sql, /from public\.appr_flows[\s\S]*?for update/i);
assert.match(sql, /revoke all on function public\.hx_approval_submit\(text, text, numeric, text\) from public/i);
assert.match(sql, /grant execute on function public\.hx_approval_submit\(text, text, numeric, text\) to authenticated/i);
assert.match(sql, /grant execute on function public\.hx_approval_decide\(bigint, boolean, text\) to authenticated/i);
assert.match(html, /sb\.rpc\('hx_approval_submit'/);
assert.match(html, /sb\.rpc\('hx_approval_decide'/);
assert.doesNotMatch(html, /HXD\.save\('appr_flows'/);

assert.match(migration, /SAFETY-STATUS:\\s*BLOCKED\\s*[—-]\\s*DO NOT APPLY/i, 'non-additive approval migration must remain quarantined');

assert.ok(migration.startsWith('begin;'));
assert.ok(migration.trimEnd().endsWith('commit;'));
assert.doesNotMatch(migration, /create table/i);
assert.match(migration, /create policy appr_flows_update_guard[\s\S]*?as restrictive/i);
assert.ok(migration.includes('drop trigger if exists hx_guard_appr_flow_insert on public.appr_flows'));
assert.match(migration, /create trigger hx_guard_appr_flow_insert[\s\S]*?before insert on public\.appr_flows/i);
assert.match(migration, /create policy appr_flows_read[\s\S]*?case[\s\S]*?jsonb_typeof\(steps\) = 'array'/i);
assert.match(migration, /create policy appr_flows_update[\s\S]*?using\s*\(public\.hx_is_hr\(\)\)[\s\S]*?with check\s*\(public\.hx_is_hr\(\)\)/i);

assert.ok(securityMigration.startsWith('begin;'));
assert.ok(securityMigration.trimEnd().endsWith('commit;'));
assert.ok(securityMigration.includes('revoke all on function public.update_user_role(uuid, text) from authenticated'));
assert.ok(securityMigration.includes('revoke all on function public.maintenance_reset(text[]) from public;'));
assert.ok(securityMigration.includes('revoke all on function public.maintenance_reset(text[]) from anon;'));
for (const fn of ['audit_profiles','audit_salaries','log_candidate_change','log_leave_change','notify_hr_leave','notify_hr_new_leave','prevent_self_role_escalation']) {
  assert.ok(securityMigration.includes('revoke all on function public.' + fn + '() from public, anon, authenticated'), fn + ' trigger function must not be client-callable');
}
console.log('HR Portal approval and security migration checks passed.');
