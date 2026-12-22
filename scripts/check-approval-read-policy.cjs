#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const assert = require('node:assert/strict');

const sql = fs.readFileSync('14_appr_flows_read_policy_guard.sql', 'utf8');
const normalized = sql.replace(/--.*$/gm, '').replace(/\s+/g, ' ').trim().toLowerCase();

assert.match(normalized, /begin;[\s\S]*alter policy appr_flows_read on public\.appr_flows using \(/);
assert.match(normalized, /case when pg_catalog\.jsonb_typeof\(steps\) = 'array'/);
assert.ok(normalized.includes('then exists ( select 1 from pg_catalog.jsonb_array_elements(steps)'), 'Approval read guard must use a guarded EXISTS lookup');
assert.match(normalized, /else false end/);
assert.match(normalized, /public\.hx_is_hr\(\)/);
assert.match(normalized, /requester = auth\.uid\(\)/);
assert.match(normalized, /s\.value ->> 'user' = auth\.uid\(\)::text/);
assert.match(normalized, /commit;$/);
assert.doesNotMatch(normalized, /drop policy|drop table|truncate|delete from|update public\./);
assert.doesNotMatch(normalized, /create or replace/);
assert.match(sql, /SAFETY-STATUS: BLOCKED.*DO NOT APPLY/i);
assert.match(sql, /Draft only: validate in a non-production project/i);
assert.match(sql, /No synthetic rows are inserted/i);

console.log('Approval SELECT JSONB guard contract passed (static only; database/JWT tests remain required).');
