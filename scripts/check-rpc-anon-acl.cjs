#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const assert = require('node:assert/strict');

const migration = fs.readFileSync('22_rpc_helper_anon_acl_guard.sql', 'utf8');
const audit = fs.readFileSync('SECURITY_DEFINER_FUNCTION_AUDIT.md', 'utf8');
const sql = migration.toLowerCase();

const helpers = [
  'hr_is_manager_of(uuid)',
  'hr_is_staff()',
  'hr_portal_is_hr()',
  'hrx_is_hr()',
  'hrx_is_mgr()',
  'hrx_role()',
  'hx_is_hr()',
  'is_mgr()'
];

assert.match(migration, /BEGIN;[\s\S]*COMMIT;/i, 'ACL changes must be transaction-scoped');
assert.equal((migration.match(/\bGRANT\s+EXECUTE\s+ON\s+FUNCTION\b/gi) || []).length, helpers.length,
  'Every approved helper must receive an explicit authenticated/service_role grant');
assert.equal((migration.match(/\bREVOKE\s+EXECUTE\s+ON\s+FUNCTION\b/gi) || []).length, helpers.length,
  'Every approved helper must revoke anon and PUBLIC');
for (const helper of helpers) {
  assert.ok(sql.includes('grant execute on function public.' + helper + ' to authenticated, service_role;'),
    helper + ' must remain callable by authenticated and service_role');
  assert.ok(sql.includes('revoke execute on function public.' + helper + ' from anon, public;'),
    helper + ' must no longer be callable through anon or PUBLIC');
}
assert.doesNotMatch(sql, /\\b(?:grant|revoke)\\s+execute\\s+on\\s+function\\s+public\\.submit_application\\b/i, 'Public recruitment intake ACL must remain untouched');
assert.doesNotMatch(sql, /create\s+or\s+replace|\bdrop\b|\bdelete\s+from\b|\btruncate\b|\binsert\s+into\b|\bupdate\s+public\b|alter\s+policy|create\s+policy|create\s+trigger/i,
  'The migration must only alter function EXECUTE ACLs');
assert.match(audit, /RPC helper ACL follow-up — 2026-12-24/i,
  'The function audit must document why these eight RPC grants can be narrowed');

console.log('RPC helper ACL contract passed: authenticated/service_role preserved; anon/PUBLIC revoked; public intake untouched.');
