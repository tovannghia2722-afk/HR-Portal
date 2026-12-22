#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const assert = require('node:assert/strict');

const sql = fs.readFileSync('13_approval_rpcs_additive.sql', 'utf8');
const html = fs.readFileSync('index.html', 'utf8');

const submit = sql.slice(sql.indexOf('create function public.hx_approval_submit'), sql.indexOf('$fn$;', sql.indexOf('create function public.hx_approval_submit')) + 4);
const decideStart = sql.indexOf('create function public.hx_approval_decide');
const decide = sql.slice(decideStart, sql.indexOf('$fn$;', decideStart) + 4);

assert.match(submit, /returns jsonb[\s\S]*?security definer[\s\S]*?set search_path = ''/i);
assert.match(submit, /auth\.uid\(\)/i);
assert.match(submit, /manager_id/i);
assert.match(submit, /lower\(coalesce\(p\.role, ''\)\) = 'hr'/i);
assert.match(submit, /insert into public\.appr_flows/i);
assert.match(submit, /pg_catalog\.jsonb_array_length\(v_steps\) = 0/i);

assert.match(decide, /returns jsonb[\s\S]*?security definer[\s\S]*?set search_path = ''/i);
assert.match(decide, /for update/i);
assert.match(decide, /v_row\.requester = v_uid/i);
assert.match(decide, /v_step->>'user' is distinct from v_uid::text/i);
assert.match(decide, /p_approve = false and v_note is null/i);
assert.match(decide, /update public\.appr_flows/i);

assert.match(sql, /revoke all on function public\.hx_approval_submit\(text, text, numeric, text\) from public, anon/i);
assert.match(sql, /grant execute on function public\.hx_approval_submit\(text, text, numeric, text\) to authenticated/i);
assert.match(sql, /revoke all on function public\.hx_approval_decide\(bigint, boolean, text\) from public, anon/i);
assert.match(sql, /grant execute on function public\.hx_approval_decide\(bigint, boolean, text\) to authenticated/i);

assert.match(sql, /create policy appr_flows_submit_hr_guard_20261222[\s\S]*?as restrictive[\s\S]*?for insert[\s\S]*?with check\s*\(public\.hx_is_hr\(\)\)/i);
assert.match(sql, /create policy appr_flows_update_hr_guard_20261222[\s\S]*?as restrictive[\s\S]*?for update[\s\S]*?using\s*\(public\.hx_is_hr\(\)\)[\s\S]*?with check\s*\(public\.hx_is_hr\(\)\)/i);

assert.match(html, /sb\.rpc\('hx_approval_submit'/i);
assert.match(html, /sb\.rpc\('hx_approval_decide'/i);
assert.match(sql, /\bbegin;/i);
assert.match(sql.trimEnd(), /commit;$/i);
assert.doesNotMatch(sql, /^\s*(drop|delete\s+from|truncate|create\s+or\s+replace|alter\s+.*drop)\b/im);

console.log('Approval RPC additive migration static checks passed; SQL remains unexecuted.');
