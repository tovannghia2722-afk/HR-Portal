#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const assert = require('node:assert/strict');

const sql = fs.readFileSync('10_security_hardening.sql', 'utf8').toLowerCase();
const audit = fs.readFileSync('SECURITY_DEFINER_FUNCTION_AUDIT.md', 'utf8').toLowerCase();
const triggerOnly = [
  'audit_profiles', 'audit_salaries', 'log_candidate_change', 'log_leave_change',
  'notify_hr_leave', 'notify_hr_new_leave', 'prevent_self_role_escalation',
  'audit_leaves', 'check_leave_quota', 'hr_sync_employee_code_registry', 'handle_new_user'
];

for (const fn of triggerOnly) {
  assert.ok(sql.includes('revoke all on function public.' + fn + '() from public, anon, authenticated'),
    'Missing client EXECUTE revoke for trigger-only function ' + fn);
  assert.ok(audit.includes(fn), 'Audit must document trigger-only function ' + fn);
}

assert.ok(sql.includes('revoke all on function public.update_user_role(uuid, text) from authenticated'));
assert.ok(sql.includes('revoke all on function public.maintenance_reset(text[]) from anon'));
assert.match(sql, /\bbegin;/i);
assert.match(sql.trimEnd(), /commit;$/i);
assert.doesNotMatch(sql, /^\s*(drop|delete\s+from|truncate|create\s+or\s+replace|alter\s+.*drop)\b/im);

console.log('Trigger-only function ACL draft checks passed; SQL remains unexecuted.');
