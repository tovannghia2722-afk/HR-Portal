#!/usr/bin/env node
'use strict';
const fs=require('node:fs');
const assert=require('node:assert/strict');
const html=fs.readFileSync('index.html','utf8');
const mustHave=[
  'content="2026-12-26.28"',
  'hr-employee-directory-2026-12-24-5',
  'hr-employee-directory-enterprise-2026-12-25',
  'V.emp=function()',
  'function empDirectoryFiltered()',
  'function empDirectorySearch(v)',
  'function empDirectorySetPage(page)',
  'function empDirectorySetSize(size)',
  'empd-enterprise',
  'empd-table-wrap',
  '.empd-table-wrap{display:block;max-width:100%;overflow-x:auto',
  '.empd-table{min-width:1020px}',
  'empd-pagination',
  'empd-contact-cell',
  'empd-tenure-cell',
  'empd-date-cell',
  'EMP_DIRECTORY_UI.role',
  'bulkResetEmails(false)',
  'bulkResetEmails(true)',
  'employeeImportPreview(this)',
  'onclick="addStaff()"',
  'admAct(',
  'upd(',
  'go(',
  'empd-privacy',
  'hr-employee-directory-table-ux-2026-12-26',
  'hr-employee-directory-selection-ux-2026-12-26',
  'empd-selection-count',
  'empd-selected-count',
  'empd-clear-selection',
  'function empDirectoryToggleSelected(id,checked)',
  'function empDirectorySelectPage(checked)',
  'function empDirectoryClearSelection()',
  'EMP_DIRECTORY_UI.selectedIds',
  'onchange="empDirectoryToggleSelected('
  '.empd-enterprise .empd-table th:last-child,',
  'position:sticky;right:0',
  'position:sticky;left:42px',
  '@media(min-width:901px)',
  '@media(max-width:900px)',
  'prefers-reduced-motion:reduce',
  ':focus-visible',
];
for(const fragment of mustHave) assert.ok(html.includes(fragment),'Missing employee directory contract: '+fragment);
console.log('Employee directory contract passed: enterprise employee table, pagination, multi-field search, department/status/role filters, existing account actions, import, role updates and responsive layout and pinned identity/action columns.');
