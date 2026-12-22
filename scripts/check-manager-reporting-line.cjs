#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const assert = require('node:assert/strict');

const sql = fs.readFileSync('16_manager_reporting_line_read_policies.sql', 'utf8').toLowerCase();
const normalized = sql.replace(/--.*$/gm, '').replace(/\s+/g, ' ').trim();

assert.match(normalized, /create index if not exists profiles_manager_id_idx on public\.profiles\(manager_id\)/);
assert.match(normalized, /create function public\.hr_is_manager_of_v2\(p_employee uuid\)[\s\S]*?security definer[\s\S]*?set search_path = ''/);
assert.match(normalized, /with recursive reporting_line\(employee_id\) as/);
assert.match(normalized, /where p\.manager_id = auth\.uid\(\)/);
assert.match(normalized, /union select child\.id/);
assert.match(normalized, /child\.manager_id = parent\.employee_id/);
assert.match(normalized, /revoke all on function public\.hr_is_manager_of_v2\(uuid\) from public, anon/);
assert.match(normalized, /grant execute on function public\.hr_is_manager_of_v2\(uuid\) to authenticated, service_role/);

for (const [table, column, policy] of [
  ['attendance','user_id','attendance_manager_reporting_line_read_20261222'],
  ['leaves','user_id','leaves_manager_reporting_line_read_20261222'],
  ['overtime_records','user_id','overtime_manager_reporting_line_read_20261222'],
  ['profiles','id','profiles_manager_reporting_line_read_20261222'],
  ['salary_advances','user_id','advances_manager_reporting_line_read_20261222'],
  ['shift_assignments','user_id','shift_assignments_manager_reporting_line_read_20261222'],
  ['training_enrollments','user_id','training_enrollments_manager_reporting_line_read_20261222']
]) {
  assert.ok(normalized.includes('create policy ' + policy), 'Missing manager read policy: ' + table);
  assert.ok(normalized.includes('on public.' + table + ' for select to authenticated'), 'Policy must be SELECT-only: ' + table);
  assert.ok(normalized.includes('using (public.hr_is_manager_of_v2(' + column + '))'), 'Wrong row ownership key: ' + table);
}
assert.doesNotMatch(normalized, /for update|for all|delete from|truncate|drop policy|create or replace/);
assert.match(sql, /Manager approval\/write access is intentionally NOT added/i);

console.log('Manager reporting-line RLS contract passed (static only; synthetic JWT tests remain required).');
