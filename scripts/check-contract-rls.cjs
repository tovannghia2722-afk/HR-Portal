#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const assert = require('node:assert/strict');

const sql = fs.readFileSync('11_contracts_additive_guard.sql', 'utf8');
const audit = fs.readFileSync('SECURITY_DEFINER_FUNCTION_AUDIT.md', 'utf8');

const policy = name => {
  const start = sql.toLowerCase().indexOf('create policy ' + name.toLowerCase());
  assert.ok(start >= 0, 'Missing policy: ' + name);
  const end = sql.indexOf(';', start);
  assert.ok(end > start, 'Policy statement must terminate: ' + name);
  return sql.slice(start, end + 1);
};

const anon = policy('contracts_deny_anon_20261222');
assert.match(anon, /as restrictive[\\s\\S]*?for all[\\s\\S]*?to anon[\\s\\S]*?using\\s*\\(false\\)[\\s\\S]*?with check\\s*\\(false\\)/i);

const read = policy('contracts_authenticated_read_guard_20261222');
assert.match(read, /as restrictive[\\s\\S]*?for select[\\s\\S]*?to authenticated/i);
assert.match(read, /user_id\\s*=\\s*auth\\.uid\\(\\)/i);
assert.match(read, /role[\\s\\S]*?hr/i);

const insert = policy('contracts_authenticated_insert_guard_20261222');
assert.match(insert, /as restrictive[\\s\\S]*?for insert[\\s\\S]*?to authenticated/i);
assert.match(insert, /with check[\\s\\S]*?role[\\s\\S]*?hr/i);

const update = policy('contracts_authenticated_update_guard_20261222');
assert.match(update, /as restrictive[\\s\\S]*?for update[\\s\\S]*?to authenticated/i);
assert.match(update, /using[\\s\\S]*?role[\\s\\S]*?hr[\\s\\S]*?with check[\\s\\S]*?role[\\s\\S]*?hr/i);

const remove = policy('contracts_authenticated_delete_guard_20261222');
assert.match(remove, /as restrictive[\\s\\S]*?for delete[\\s\\S]*?to authenticated/i);
assert.match(remove, /using[\\s\\S]*?role[\\s\\S]*?hr/i);
assert.doesNotMatch(remove, /user_id\\s*=\\s*auth\\.uid\\(\\)/i,
  'Employees must not receive owner-based DELETE access');

assert.match(audit, /owner.*delete|delete.*owner/i,
  'Security audit must document why contract read and write policies are split');
assert.match(audit, /non-production/i,
  'The proposed contract guard must remain subject to non-production role tests');

assert.match(sql, /^begin;/i);
assert.match(sql.trimEnd(), /commit;$/i);
assert.doesNotMatch(sql, /^\\s*(drop|delete\\s+from|truncate|create\\s+or\\s+replace|alter\\s+.*drop)\\b/im);

console.log('Contract RLS command-scope static checks passed; SQL remains an unexecuted draft.');
