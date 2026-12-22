#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const assert = require('node:assert/strict');

const sql = fs.readFileSync('15_profiles_update_hr_guard.sql', 'utf8').toLowerCase();
const html = fs.readFileSync('index.html', 'utf8');

assert.match(sql, /create\s+policy\s+profiles_update_hr_guard_20261222[\s\S]*?as\s+restrictive[\s\S]*?for\s+update[\s\S]*?to\s+authenticated[\s\S]*?using\s*\(public\.hr_is_staff\(\)\)[\s\S]*?with\s+check\s*\(public\.hr_is_staff\(\)\)/i);
assert.match(sql, /update_my_profile\(text,date\)/);
assert.match(sql, /phone\/birthday/i);
assert.match(sql, /Draft only: test all role contexts in non-production/i);
assert.match(sql, /No employee data is read or modified/i);
assert.doesNotMatch(sql, /drop\s+policy|drop\s+table|truncate|delete\s+from|create\s+or\s+replace/i);

assert.match(html, /const saveMe=\(\)=>run\(sb\.rpc\("update_my_profile"/i,
  'Employee self-profile UI must continue using the narrow RPC');
assert.match(html, /from\("profiles"\)\.update\(profilePatch\)/i,
  'HR profile editor must retain its direct update path');

console.log('Profile update RLS guard contract passed (static only; JWT role tests remain required).');
