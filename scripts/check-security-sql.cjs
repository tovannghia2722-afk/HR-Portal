#!/usr/bin/env node
'use strict';

const fs = require('node:fs');

const file = process.argv[2] || '09_security_definer_acl.sql';
const sql = fs.readFileSync(file, 'utf8');
const normalize = value => value.replace(/\s+/g, ' ').trim().toLowerCase();

const triggerFunctions = [
  'audit_leaves()', 'audit_profiles()', 'audit_salaries()', 'check_leave_quota()',
  'handle_new_user()', 'hr_sync_employee_code_registry()', 'log_candidate_change()',
  'log_leave_change()', 'notify_hr_leave()', 'notify_hr_new_leave()',
  'prevent_self_role_escalation()'
];
const helperFunctions = [
  'hr_is_manager_of(uuid)', 'hr_is_staff()', 'hr_portal_is_hr()', 'hrx_is_hr()',
  'hrx_is_mgr()', 'hrx_role()', 'hx_is_hr()', 'is_mgr()'
];

const statements = sql.split(';').map(normalize).filter(Boolean);
const exactStatement = expected => statements.includes(normalize(expected));
const failures = [];

for (const signature of triggerFunctions) {
  const fn = `public.${signature}`;
  if (!exactStatement(`revoke execute on function ${fn} from public, anon, authenticated`)) {
    failures.push(`Missing trigger-function revoke: ${fn}`);
  }
}
for (const signature of helperFunctions) {
  const fn = `public.${signature}`;
  if (!exactStatement(`revoke execute on function ${fn} from public, anon`)) {
    failures.push(`Missing helper revoke: ${fn}`);
  }
  if (!exactStatement(`grant execute on function ${fn} to authenticated, service_role`)) {
    failures.push(`Missing helper grant: ${fn}`);
  }
}
if (!exactStatement('revoke execute on function public.maintenance_reset(text[]) from public, anon')) {
  failures.push('Missing maintenance_reset revoke');
}
if (!exactStatement('grant execute on function public.maintenance_reset(text[]) to authenticated, service_role')) {
  failures.push('Missing maintenance_reset grant');
}
if (!/^begin;/im.test(sql) || !/commit;\s*$/im.test(sql)) {
  failures.push('Migration must be wrapped in BEGIN/COMMIT');
}
if (/\b(drop\s+table|drop\s+schema|truncate|delete\s+from|update\s+public\.|alter\s+table)\b/i.test(sql)) {
  failures.push('Unexpected data/schema mutation found in privilege-only migration');
}
if (/\bgrant\s+execute\b[^;]*\b(public|anon)\b/i.test(sql)) {
  failures.push('Migration must never grant EXECUTE to PUBLIC or anon');
}

if (failures.length) {
  console.error(failures.map(item => '- ' + item).join('\n'));
  process.exitCode = 1;
} else {
  console.log(`Security ACL migration manifest validated (${triggerFunctions.length} trigger functions, ${helperFunctions.length} caller-scoped helpers, maintenance_reset).`);
  console.log('Static check only; PostgreSQL execution and role-matrix tests remain required.');
}
