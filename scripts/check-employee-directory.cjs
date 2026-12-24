#!/usr/bin/env node
'use strict';
const fs=require('node:fs');
const assert=require('node:assert/strict');
const html=fs.readFileSync('index.html','utf8');
const mustHave=[
  'content="2026-12-24.20"',
  'hr-employee-directory-2026-12-24-5',
  'V.emp=function()',
  'const HR_EMPLOYEE_DIRECTORY_ENTERPRISE=V.emp;',
  'V.emp=HR_EMPLOYEE_DIRECTORY_ENTERPRISE;',
  'empDirectoryExport()',
  'function empDirectoryFiltered()',
  'function empDirectorySearch(v)',
  'empd-table-wrap',
  '.empd-table-wrap{display:block;max-width:100%;overflow-x:auto',
  '.empd-table{min-width:1020px}',
  'bulkResetEmails(false)',
  'bulkResetEmails(true)',
  'employeeImportPreview(this)',
  'onclick="addStaff()"',
  "admAct('",
  "upd('profiles','id'",
  "go('emp',{user:",
  'empd-privacy'
];
for(const fragment of mustHave) assert.ok(html.includes(fragment),'Missing employee directory contract: '+fragment);
console.log('Employee directory contract passed: active enterprise renderer, responsive table, search/filter, export, employee actions, import and role controls.');
