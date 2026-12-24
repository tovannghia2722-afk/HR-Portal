#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const assert = require('node:assert/strict');

const migration = fs.readFileSync('23_security_definer_helper_isolation.sql', 'utf8');
const calendarAcl = fs.readFileSync('24_legacy_team_calendar_rpc_lockdown.sql', 'utf8');
const app = fs.readFileSync('index.html', 'utf8');
const audit = fs.readFileSync('SECURITY_DEFINER_FUNCTION_AUDIT.md', 'utf8');

const pinned = [
  'handle_new_user()', 'hrx_touch()', 'log_candidate_change()', 'log_leave_change()',
  'notify_hr_leave()', 'notify_hr_new_leave()', 'update_user_role(uuid, text)', 'wdays(date, date)'
];
for (const fn of pinned) {
  assert.ok(migration.toLowerCase().includes(
    ('alter function public.' + fn + ' set search_path = pg_catalog, public, pg_temp;').toLowerCase()
  ), fn + ' must have a pinned search_path');
}

const privateHelpers = [
  'hr_is_manager_of', 'hr_is_manager_of_v2', 'hr_is_staff', 'hr_portal_is_hr',
  'hrx_role', 'hrx_is_hr', 'hrx_is_mgr', 'hx_is_hr', 'is_hr', 'is_mgr',
  'team_calendar_scoped'
];
for (const fn of privateHelpers) {
  assert.ok(migration.includes('CREATE FUNCTION private.' + fn + '('), fn + ' must be created in private schema');
  assert.ok(migration.includes('GRANT EXECUTE ON FUNCTION private.' + fn + '('), fn + ' needs authenticated execution for policy/RPC use');
}

assert.match(migration, /ALTER FUNCTION public\.update_my_profile\(text, date\) SECURITY INVOKER/i);
assert.match(migration, /REVOKE EXECUTE ON FUNCTION public\.hr_generate_code\(text, timestamptz\) FROM PUBLIC, anon, authenticated/i);
assert.match(migration, /ALTER POLICY %I ON %I\.%I/i);
assert.match(migration, /regexp_replace/i);
assert.match(migration, /GRANT EXECUTE ON FUNCTION public\.hr_is_staff\(\) TO authenticated, service_role/i);
assert.match(migration, /REVOKE EXECUTE ON FUNCTION public\.hr_is_staff\(\) FROM PUBLIC, anon/i);
assert.match(migration, /CREATE FUNCTION public\.team_calendar_scoped\(\)[\s\S]*?SECURITY INVOKER[\s\S]*?private\.team_calendar_scoped\(\)/i);
assert.match(calendarAcl, /REVOKE EXECUTE ON FUNCTION public\.team_calendar\(\) FROM PUBLIC, anon, authenticated/i);
assert.match(calendarAcl, /public\.team_calendar_scoped\(\)/i);
assert.match(app, /sb\.rpc\(["']team_calendar_scoped["']/i);
assert.doesNotMatch(app, /sb\.rpc\(["']team_calendar["']/i);
assert.match(audit, /SECURITY DEFINER helper isolation — 2026-12-24/i);

for (const sql of [migration, calendarAcl]) {
  assert.doesNotMatch(sql, /CREATE\s+OR\s+REPLACE|\bDROP\s+(?:POLICY|TRIGGER|FUNCTION|TABLE)|\bDELETE\s+FROM\b|\bTRUNCATE\b/i,
    'Migrations must not replace/drop objects or mutate rows');
}
assert.match(fs.readFileSync('25_hr_is_staff_invoker_guard.sql','utf8'), /ALTER FUNCTION public\\.hr_is_staff\\(\\) SECURITY INVOKER/i);
assert.match(fs.readFileSync('25_hr_is_staff_invoker_guard.sql','utf8'), /GRANT EXECUTE ON FUNCTION public\\.hr_is_staff\\(\\) TO authenticated, service_role/i);
console.log('SECURITY DEFINER isolation contract passed.');
