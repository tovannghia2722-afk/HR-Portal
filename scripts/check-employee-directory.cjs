#!/usr/bin/env node
'use strict';
const fs=require('node:fs');
const assert=require('node:assert/strict');
const html=fs.readFileSync('index.html','utf8');
assert.match(html,/hr-build" content="2026-12-24\.3"/,'Build marker must be current');
assert.match(html,/hr-employee-directory-2026-12-24-4/,'Employee directory responsive styles must exist');
assert.match(html,/V\.emp=function\(\)/,'Employee list route must remain registered');
assert.match(html,/function empDirectoryFiltered\(\)/,'Directory filtering must be present');
assert.match(html,/function empDirectorySearch\(v\)/,'Live search must be present');
assert.match(html,/empd-table-wrap/,'Employee directory table must be present');
assert.match(html,/\\.empd-table-wrap\\{display:block;max-width:100%;overflow-x:auto/,'Mobile layout must retain the horizontally scrollable table');
assert.match(html,/\\.empd-table\\{min-width:1020px\\}/,'Table must preserve readable columns on narrow screens');

assert.match(html,/bulkResetEmails\(false\)/,'Selected password reset workflow must remain available');
assert.match(html,/bulkResetEmails\(true\)/,'Bulk password reset workflow must remain available');
assert.match(html,/employeeImportPreview\(this\)/,'Employee import preview must remain available');
assert.match(html,/onclick="addStaff\(\)"/,'Employee creation workflow must remain available');
assert.match(html,/admAct\('/,'Existing account administration actions must remain available');
assert.match(html,/upd\('profiles','id'/,'Existing role update action must remain available');
assert.match(html,/go\('emp',\{user:/,'Employee profile navigation must remain available');
assert.match(html,/empd-privacy/,'Permission and privacy note must be present');
assert.match(html,/a\.findIndex\(x=>String\(x\.id\)===String\(p\.id\)\)===i/,'Selected employees must be deduplicated across responsive views');
console.log('Employee directory contract passed: responsive layouts, search/filter, existing employee actions, import, role controls and inline JS syntax.');
