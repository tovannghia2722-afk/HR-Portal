#!/usr/bin/env node
'use strict';
const fs=require('node:fs');
const assert=require('node:assert/strict');
const agent=fs.readFileSync('hr-agent.js','utf8');
const sql=fs.readFileSync('26_hr_legal_payroll_intelligence.sql','utf8');
const doc=fs.readFileSync('HR_LEGAL_PAYROLL_INTELLIGENCE.md','utf8');
assert.match(agent,/hrLegalSearch/,'agent has local legal search adapter');
assert.match(agent,/hrLegalCalculate/,'agent has deterministic calculation adapter');
assert.match(agent,/legal-search-local/,'agent includes legal knowledge skill');
assert.match(agent,/payroll-calc-local/,'agent includes payroll calculation skill');
assert.match(sql,/enable row level security/i);
assert.match(sql,/verification_status = 'verified'/i);
assert.match(sql,/2027-03-01/);
assert.match(sql,/on conflict \(document_no\) do update/i);
assert.match(doc,/does not call an external AI provider/i);
console.log('HR Legal & Payroll Intelligence contract: PASS');
