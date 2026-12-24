#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const assert = require('node:assert/strict');

const sql = fs.readFileSync('17_hr_task_center_automation_and_rls.sql', 'utf8');
const s = sql.toLowerCase();

assert.match(s, /create extension if not exists pg_cron\s+with schema pg_catalog/);
assert.match(s, /create table private\.hr_task_notification_queue/);
assert.match(s, /alter table private\.hr_task_notification_queue enable row level security/);
assert.match(s, /revoke all on table private\.hr_task_notification_queue\s+from public, anon, authenticated, service_role/);
assert.match(s, /create function private\.hr_task_center_enqueue_daily_digest\(\)/);
assert.match(s, /create function private\.hr_task_center_dispatch_notification_queue\(\)/);
assert.match(s, /security invoker/);
assert.match(s, /set search_path = ''/);
assert.match(s, /on conflict \(event_key\) do nothing/);
assert.match(s, /for update\s+skip locked/);
assert.match(s, /attempts \+ 1 >= 5/);
assert.match(s, /notification delivery failed \(sqlstate/);
assert.match(s, /insert into public\.notifications\s*\(user_id, title, content, is_read, created_at\)/);
assert.match(s, /lower\(coalesce\(p\.role, ''\)\) = 'hr'/);
assert.match(s, /'hr-task-center-digest:'/);
assert.match(s, /'hr-task-center-daily-digest'[\s\S]*?'0 1 \* \* \*'/);
assert.match(s, /'hr-task-center-queue-dispatch'[\s\S]*?'\*\/5 \* \* \* \*'/);

assert.match(s, /alter policy work_items_read\s+on public\.work_items/);
assert.match(s, /public\.hx_is_hr\(\)/);
assert.match(s, /assignee = \(select auth\.uid\(\)\)/);
assert.match(s, /created_by = \(select auth\.uid\(\)\)/);
assert.match(s, /public\.hr_is_manager_of_v2\(assignee\)/);
assert.match(s, /public\.hr_is_manager_of_v2\(created_by\)/);

assert.doesNotMatch(s, /drop\s+policy|create\s+or\s+replace|security\s+definer/);
assert.doesNotMatch(s, /net\.http_|vault\.decrypted_secrets|service_role key/);
assert.doesNotMatch(s, /select\s+(?:email|phone|birthday|reason|document_name|storage_path|note)\b/i);
console.log('HR Task Center automation contract passed: private RLS outbox, idempotent aggregate digest, bounded retries, scheduled dispatch and scoped work_items reads.');
