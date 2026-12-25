#!/usr/bin/env node
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const agentSource = fs.readFileSync('hr-agent.js', 'utf8');
const extensionSource = fs.readFileSync('hr-agent-legal.js', 'utf8');
const html = fs.readFileSync('index.html', 'utf8');

new vm.Script(agentSource, { filename: 'hr-agent.js' });
new vm.Script(extensionSource, { filename: 'hr-agent-legal.js' });
assert.match(html, /<script\s+src=["']\.\/hr-agent\.js\?v=/);
assert.match(agentSource, /hr-agent-legal\.js\?v=/);
assert.match(agentSource, /respond:v=>bot/);
assert.doesNotMatch(extensionSource, /\b(fetch|XMLHttpRequest|WebSocket)\s*\(/);
assert.doesNotMatch(extensionSource, /sk-[A-Za-z0-9]{20,}/);

const skills = [];
const writes = [];
const cache = { law_docs: [], payroll_rules: [] };
const rule = (rule_key, numeric_value, effective_from) => ({
  rule_key, numeric_value, effective_from, active: true
});
const DB = {
  payroll_rules: [
    rule('reference_salary', 2530000, '2026-07-01'),
    rule('bh_cap_multiplier', 20, '2024-07-01'),
    rule('bhxh_employee_pct', 8, '2025-07-01'),
    rule('bhyt_employee_pct', 1.5, '2025-07-01'),
    rule('bhtn_employee_pct', 1, '2026-01-01'),
    rule('bhxh_employer_pct', 17.5, '2025-07-01'),
    rule('bhyt_employer_pct', 3, '2025-07-01'),
    rule('bhtn_employer_pct', 1, '2026-01-01'),
    rule('region_min_wage_2', 4730000, '2026-01-01'),
    rule('pit_personal_deduction', 15500000, '2026-07-01'),
    rule('pit_dependent_deduction', 6200000, '2026-07-01')
  ]
};
const HXD = {
  c: cache,
  err: {},
  rows(table) { return this.c[table] || []; },
  async load(table) { this.c[table] ||= []; return this.c[table]; },
  async save(table, row) {
    const saved = { id: 'test-' + writes.length, ...row };
    writes.push({ table, row: saved });
    (this.c[table] ||= []).push(saved);
    return saved;
  }
};
const P = [{ id: 'employee-1', name: 'Nguyen Van A' }];
const calc = () => ({
  name: 'Nguyen Van A', sal: 10000000, al: 1000000,
  gross: 11000000, b: 1050000, tax: 100000, net: 9850000
});
const window = {
  LANG: 'vi', DB, HXD, P, calc,
  hxPit: amount => amount * 0.05,
  go() {}, draw() {},
  hxAgent: {
    registerSkill(skill) { skills.push(skill); },
    respond(message) { window.lastResponse = message; }
  }
};

vm.runInNewContext(extensionSource, {
  window, DB, HXD, P, calc, LANG: 'vi', PM: '2026-12',
  Date, Map, Set, Math, Number, String, Array, Object, RegExp, Promise, Error
}, { filename: 'hr-agent-legal.js' });

const get = id => {
  const skill = skills.find(item => item.id === id);
  assert.ok(skill, 'missing skill: ' + id);
  return skill;
};

assert.deepEqual(
  skills.map(s => s.id),
  ['legal-library-search', 'social-insurance-preview', 'pit-preview', 'payroll-preview', 'legal-2027-package']
);
assert.equal(get('legal-library-search').m('tra cuu luat bhxh'), true);
assert.equal(get('social-insurance-preview').m('tinh bhxh tren muc luong dong 15000000 vung ii'), true);
assert.equal(get('pit-preview').m('tinh thue tncn 25000000'), true);
assert.equal(get('payroll-preview').m('tinh thu luong cho nhan vien nguyen van a thang 12/2026'), true);
assert.equal(get('legal-2027-package').m('cap nhat bo du lieu phap luat hr 2027'), true);

const pit = get('pit-preview').run('tinh thue tncn voi thu nhap chiu thue 25000000 va 1 nguoi phu thuoc thang 12/2026');
assert.equal(pit.rows.find(r => r[0] === 'Thu nhập tính thuế')[1], '3.300.000 ₫');
assert.equal(pit.rows.find(r => r[0] === 'Thuế TNCN ước tính')[1], '165.000 ₫');

const payroll = get('payroll-preview').run('tinh thu luong cho nhan vien nguyen van a');
assert.equal(payroll.rows.find(r => r[0] === 'Thực lĩnh dự kiến')[1], '9.850.000 ₫');

const preview = get('legal-2027-package').run();
assert.equal(preview.rows.find(r => r[0] === 'Văn bản')[1], 4);
assert.equal(preview.rows.find(r => r[0] === 'Tham số')[1], 6);
assert.equal(writes.length, 0, 'preview must not write before confirmation');

(async () => {
  await preview.buttons[0].run();
  assert.equal(writes.filter(x => x.table === 'law_docs').length, 4);
  assert.equal(writes.filter(x => x.table === 'payroll_rules').length, 6);
  assert.match(window.lastResponse, /Đã nạp 4 văn bản và 6 tham số mới/);

  const social = get('social-insurance-preview').run(
    'tinh bhxh tren muc luong dong 120000000 vung ii thang 1/2027'
  );
  assert.equal(social.rows.find(r => r[0] === 'Căn cứ sau trần BHXH/BHYT')[1], '50.600.000 ₫');
  assert.equal(social.rows.find(r => r[0] === 'Căn cứ BHTN theo vùng 2')[1], '101.600.000 ₫');
  assert.equal(social.rows.find(r => r[0] === 'Tổng NLĐ (chỉ các mức đã cấu hình)')[1], '5.823.000 ₫');

  const beforeRepeat = writes.length;
  await get('legal-2027-package').run().buttons[0].run();
  assert.equal(writes.length, beforeRepeat, 'repeated import must be idempotent');

  const legal = get('legal-library-search').run('tra cuu nghi dinh 399 2026');
  assert.ok(legal.items.some(x => x.text.includes('399/2026/NĐ-CP')));

  console.log('HR Agent legal/payroll tests passed: 5 skills, PIT, payroll preview, 2027 import, BHXH/BHYT/BHTN caps, legal search, idempotent import.');
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
