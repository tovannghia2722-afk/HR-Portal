#!/usr/bin/env node
'use strict';

// Enforce the HR Portal's strict additive-only rule for deployable hardening SQL.
// One historical draft is deliberately quarantined and may remain in the repo,
// but it must never be treated as deployable without an explicit owner decision.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const files = fs.readdirSync(process.cwd())
  .filter(name => ['08_ops.sql', '09_approval_hardening.sql', '10_security_hardening.sql', '11_contracts_additive_guard.sql', '12_work_shifts_rls.sql', '13_approval_rpcs_additive.sql', '14_appr_flows_read_policy_guard.sql', '15_profiles_update_hr_guard.sql', '16_manager_reporting_line_read_policies.sql', '17_hr_task_center_automation_and_rls.sql', '22_rpc_helper_anon_acl_guard.sql', '23_security_definer_helper_isolation.sql', '24_legacy_team_calendar_rpc_lockdown.sql', '25_hr_is_staff_invoker_guard.sql', '26_law_document_fulltext_ingestion.sql'].includes(name))
  .sort();

const quarantined = new Set(['08_ops.sql', '09_approval_hardening.sql', '14_appr_flows_read_policy_guard.sql']);
const forbidden = [
  /^\s*drop\s+(?:policy|trigger|table|view|function|procedure|type|index|sequence|schema|extension)\b/im,
  /^\s*delete\s+from\b/im,
  /^\s*truncate\b/im,
  /^\s*alter\s+\w+[\s\S]{0,300}?\bdrop\s+(?:column|constraint|policy|trigger|default)\b/im,
  /^\s*create\s+or\s+replace\b/im,
  /^\s*rename\s+to\b/im
];

for (const file of files) {
  const sql = fs.readFileSync(path.join(process.cwd(), file), 'utf8');
  const violations = forbidden.filter(pattern => pattern.test(sql));
  if (quarantined.has(file)) {
    assert.match(sql, /SAFETY-STATUS:\s*BLOCKED\s*[—-]\s*DO NOT APPLY/i,
      file + ' contains non-additive SQL and must remain explicitly quarantined');
    console.log('BLOCKED (quarantined; not deployable): ' + file +
      (violations.length ? ' — ' + violations.length + ' non-additive pattern(s)' : ''));
    continue;
  }
  assert.equal(violations.length, 0,
    file + ' violates additive-only policy: ' + violations.map(x => x.toString()).join(', '));
  console.log('PASS (additive-only static scan): ' + file);
}

const approvalReadGuard = fs.readFileSync('14_appr_flows_read_policy_guard.sql', 'utf8');
const approvalReadLower = approvalReadGuard.toLowerCase();
assert.ok(approvalReadLower.includes('alter policy appr_flows_read'), 'Approval read guard must update only the existing SELECT policy');
assert.ok(approvalReadLower.includes("when pg_catalog.jsonb_typeof(steps) = 'array'"), 'Approval read guard must expand steps only when it is a JSON array');
assert.ok(approvalReadLower.includes('from pg_catalog.jsonb_array_elements(steps) as s(value)'), 'Approval read guard must use a guarded EXISTS lookup');
assert.ok(approvalReadLower.includes('else false'), 'Malformed steps values must deny approver visibility rather than raise an exception');
assert.doesNotMatch(approvalReadLower, /drop policy|create or replace|delete from|truncate/, 'Approval read guard must not drop/replace policy objects or mutate rows');
const contractsGuard = fs.readFileSync('11_contracts_additive_guard.sql', 'utf8');
assert.match(contractsGuard, /create\s+policy\s+contracts_deny_anon_20261222[\s\S]*?as\s+restrictive[\s\S]*?for\s+all[\s\S]*?to\s+anon[\s\S]*?using\s*\(false\)[\s\S]*?with\s+check\s*\(false\)/i,
  'Anonymous contract access must be denied for every command');
for (const [policy, command] of [
  ['read', 'select'], ['insert', 'insert'], ['update', 'update'], ['delete', 'delete']
]) {
  const pattern = new RegExp('create\\s+policy\\s+contracts_authenticated_' + policy +
    '_guard_20261222[\\s\\S]*?as\\s+restrictive[\\s\\S]*?for\\s+' +
    command + '[\\s\\S]*?to\\s+authenticated', 'i');
  assert.match(contractsGuard, pattern,
    'Authenticated contract ' + command + ' must have a command-specific restrictive policy');
}

console.log('Additive-only migration safety gate passed. Quarantined drafts are not approved for execution.');
