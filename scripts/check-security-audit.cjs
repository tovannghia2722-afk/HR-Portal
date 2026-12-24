#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const assert = require('node:assert/strict');
const audit = fs.readFileSync('SECURITY_DEFINER_FUNCTION_AUDIT.md', 'utf8');
const inventory = fs.readFileSync('CURRENT_CAPABILITY_INVENTORY.md', 'utf8');
const sql10 = fs.readFileSync('10_security_hardening.sql', 'utf8');
assert.match(audit, /raw_user_meta_data->>'role'/i, 'Audit must record the untrusted signup role metadata finding');
assert.match(audit, /team_calendar\(\)/i, 'Audit must record the cross-employee leave calendar RPC');
assert.match(audit, /not executable by PUBLIC or anon/i, 'Audit must reflect the latest team_calendar ACL');
assert.match(audit, /non-production/i, 'Audit must require non-production validation');
assert.match(inventory, /27 SECURITY DEFINER functions/i, 'Capability inventory must retain the latest catalog audit');
assert.match(sql10, /revoke\s+all\s+on\s+function\s+public\.handle_new_user\(\)\s+from\s+public,\s*anon,\s*authenticated/i,
  'The confirmed auth.users trigger function must not remain directly callable by client roles');
assert.match(audit, /handle_new_user[\s\S]*?raw_user_meta_data/i,
  'The audit must preserve the untrusted signup metadata finding');
assert.match(audit, /trg_force_signup_role[\s\S]*?force_signup_role/i,
  'The audit must record the existing signup-role guard and require a runtime test');
assert.match(audit, /no longer directly callable by client roles/i,
  'The audit must distinguish direct RPC ACL from trigger execution');
assert.match(audit, /submit_application[\s\S]*?rate-limit or CAPTCHA/i,
  'The audit must track the public recruitment RPC and its abuse-protection gap');
const rpcAclSql = fs.readFileSync('22_rpc_helper_anon_acl_guard.sql', 'utf8');
assert.match(audit, /RPC helper ACL follow-up — 2026-12-24/i, 'Audit must document the live RPC helper ACL review');
assert.match(rpcAclSql, /REVOKE EXECUTE ON FUNCTION public\.hr_is_manager_of\(uuid\) FROM anon, PUBLIC/i);
assert.doesNotMatch(rpcAclSql, /\b(?:grant|revoke)\s+execute\s+on\s+function\s+public\.submit_application\b/i, 'Public intake RPC must remain outside this change');
console.log('Security Definer audit contract passed; high-risk findings remain documented and unmodified pending tests.');
