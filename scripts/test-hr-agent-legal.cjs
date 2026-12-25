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
assert.match(html, /ncPreview:\(v\)=>/);
assert.doesNotMatch(extensionSource, /\b(fetch|XMLHttpRequest|WebSocket)\s*\(/);
assert.doesNotMatch(extensionSource, /sk-[A-Za-z0-9]{20,}/);
assert.match(extensionSource, /timeZone:\s*['"]Asia\/Ho_Chi_Minh['"]/);
assert.doesNotMatch(extensionSource, /const today=\(\)=>new Date\(\)\.toISOString\(\)\.slice\(0,10\)/);

const skills = [];
const writes = [];
const cache = {
  law_docs: [{
    id: 'existing-399',
    doc_no: '399/2026/NĐ-CP',
    title: 'Nghị định 399/2026/NĐ-CP',
    summary: 'Tóm tắt do HR biên tập, phải được giữ nguyên.',
    content: null
  }],
  payroll_rules: []
};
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
    rule('bhtn_cap_multiplier', 20, '2026-01-01'),
    rule('region_min_wage_2', 4730000, '2026-01-01'),
    rule('pit_personal_deduction', 15500000, '2026-07-01'),
    rule('pit_dependent_deduction', 6200000, '2026-07-01'),
    rule('standard_work_days', 22, '2020-01-01'),
    rule('standard_work_hours', 8, '2020-01-01'),
    rule('ot_weekday_multiplier', 1.5, '2020-01-01')
  ]
};
const fixedNow = Date.parse('2026-12-25T18:30:00.000Z'); // 01:30 on 26 Dec in Asia/Ho_Chi_Minh
class FixedDate extends Date {
  constructor(...args) { super(...(args.length ? args : [fixedNow])); }
  static now() { return fixedNow; }
}
const loadCalls = [];
const HXD = {
  c: cache,
  err: {},
  rows(table) { return this.c[table] || []; },
  async load(table, force) {
    loadCalls.push({ table, force: !!force });
    this.c[table] ||= [];
    return this.c[table];
  },
  async save(table, row) {
    const rows = this.c[table] ||= [];
    let saved;
    if (row.id != null) {
      const index = rows.findIndex(item => String(item.id) === String(row.id));
      assert.notEqual(index, -1, 'update must target an existing cached record');
      saved = { ...rows[index], ...row };
      rows[index] = saved;
    } else {
      saved = { id: 'test-' + writes.length, ...row };
      rows.push(saved);
    }
    writes.push({ table, row: { ...saved } });
    return saved;
  }
};
const P = [{ id: 'employee-1', name: 'Nguyen Van A' }];
const calc = () => ({
  name: 'Nguyen Van A', sal: 10000000, al: 1000000,
  gross: 11000000, b: 1050000, tax: 100000, net: 9850000
});
const netCalls = [];
const window = {
  LANG: 'vi', DB, HXD, P, calc,
  hxPit: amount => amount * 0.05,
  hx: {
    ncPreview(options) {
      netCalls.push({ ...options });
      const gross = options.mode === 'n2g' ? 22000000 : options.sal;
      return {
        mode: options.mode, ym: options.ym, region: options.region,
        taxMode: options.tax, sal: gross, al: options.al, bonus: options.bonus,
        gross: gross + options.al + options.bonus, xh: 1760000, yt: 330000,
        tn: 220000, taxable_income: 18000000, pers_ded: 15500000,
        dep_ded: options.dep * 6200000, ttax: 0, tax: 125000,
        net: 19800000, er: 4500000, kpcd: 440000, total_cost: 27500000
      };
    }
  },
  go() {}, draw() {},
  open() {},
  hxAgent: {
    registerSkill(skill) { skills.push(skill); },
    respond(message) { window.lastResponse = message; }
  }
};

vm.runInNewContext(extensionSource, {
  window, DB, HXD, P, calc, LANG: 'vi', PM: '2026-12',
  Date: FixedDate, Intl, Map, Set, Math, Number, String, Array, Object, RegExp, Promise, Error, URL
}, { filename: 'hr-agent-legal.js' });

const get = id => {
  const skill = skills.find(item => item.id === id);
  assert.ok(skill, 'missing skill: ' + id);
  return skill;
};

const expectedSkills = [
  'legal-library-search',
  'social-insurance-preview',
  'pit-preview',
  'payroll-preview',
  'gross-net-preview',
  'overtime-preview',
  'bhxh-registration-deadline',
  'hr-2027-readiness',
  'holiday-2027-preview',
  'legal-2027-package'
];
assert.deepEqual(skills.map(s => s.id), expectedSkills);

assert.equal(get('legal-library-search').m('tra cuu luat bhxh'), true);
assert.equal(get('social-insurance-preview').m('tinh bhxh tren muc luong dong 15000000 vung ii'), true);
assert.equal(get('pit-preview').m('tinh thue tncn 25000000'), true);
assert.equal(get('payroll-preview').m('tinh thu luong cho nhan vien nguyen van a thang 12/2026'), true);
assert.equal(get('gross-net-preview').m('gross sang net 20000000'), true);
assert.equal(get('overtime-preview').m('tinh ot 4 gio ngay thuong'), true);
assert.equal(get('bhxh-registration-deadline').m('tinh moc 30 ngay bao tang bhxh tu ngay 10/03/2027'), true);
assert.equal(get('hr-2027-readiness').m('lap checklist hr can chuan bi cho nam 2027'), true);
assert.equal(get('holiday-2027-preview').m('nam 2027 co ngay nghi le moi nao'), true);
assert.equal(get('legal-2027-package').m('cap nhat bo du lieu phap luat hr 2027'), true);

const pit = get('pit-preview').run(
  'tinh thue tncn voi thu nhap sau bh bat buoc 25000000 va 1 nguoi phu thuoc thang 12/2026'
);
assert.equal(pit.rows.find(r => r[0] === 'Thu nhập tính thuế sau giảm trừ gia cảnh')[1], '3.300.000 ₫');
assert.equal(pit.rows.find(r => r[0] === 'Thu nhập sau BH bắt buộc, trước giảm trừ gia cảnh')[1], '25.000.000 ₫');
assert.equal(pit.rows.find(r => r[0] === 'Thuế TNCN ước tính')[1], '165.000 ₫');
const grossPit = get('pit-preview').run('tinh thue tncn gross 25000000');
assert.match(grossPit.text, /Bạn đang nhập lương Gross/);
assert.ok(grossPit.buttons.some(b => b.label === 'Mở máy tính Gross ↔ Net'));

const payroll = get('payroll-preview').run(
  'tinh thu luong cho nhan vien nguyen van a thang 12/2026'
);
assert.equal(payroll.rows.find(r => r[0] === 'Thực lĩnh dự kiến')[1], '9.850.000 ₫');

const grossNet = get('gross-net-preview').run(
  'gross sang net 20.000.000 dong, phu cap 2.000.000, thuong 1.000.000, 1 nguoi phu thuoc, vung II, thang 01/2027'
);
assert.equal(grossNet.rows.find(r => r[0] === 'Thực nhận Net')[1], '19.800.000 ₫');
assert.deepEqual(
  { mode: netCalls[0].mode, ym: netCalls[0].ym, sal: netCalls[0].sal, al: netCalls[0].al, bonus: netCalls[0].bonus, dep: netCalls[0].dep, region: netCalls[0].region },
  { mode: 'g2n', ym: '2027-01', sal: 20000000, al: 2000000, bonus: 1000000, dep: 1, region: 2 }
);

const overtime = get('overtime-preview').run(
  'tinh OT 4 gio ngay thuong tren luong lam can cu 20.000.000 dong'
);
assert.equal(overtime.rows.find(r => r[0] === 'Hệ số áp dụng')[1], '1.5x');
assert.equal(overtime.rows.find(r => r[0] === 'Tiền OT ước tính')[1], '681.818 ₫');
const nightOvertime = get('overtime-preview').run(
  'tinh OT 4 gio ban dem tren luong lam can cu 20.000.000 dong'
);
assert.match(nightOvertime.text, /chưa tự ước tính|does not estimate/i);

const preview = get('legal-2027-package').run();
assert.equal(preview.rows.find(r => r[0] === 'Văn bản trọng tâm')[1], 24);
assert.equal(preview.rows.find(r => r[0] === 'Tham số bảo hiểm/lương')[1], 6);
assert.equal(writes.length, 0, 'preview must not write before confirmation');

(async () => {
  await preview.buttons[0].run();
  const docWrites = writes.filter(x => x.table === 'law_docs');
  const ruleWrites = writes.filter(x => x.table === 'payroll_rules');
  assert.equal(docWrites.filter(x => x.row.doc_no !== '399/2026/NĐ-CP').length, 23);
  assert.equal(docWrites.filter(x => x.row.doc_no === '399/2026/NĐ-CP').length, 1);
  assert.equal(ruleWrites.length, 6);
  assert.equal(cache.law_docs.length, 24);
  const kept = cache.law_docs.find(x => x.doc_no === '399/2026/NĐ-CP');
  assert.equal(kept.summary, 'Tóm tắt do HR biên tập, phải được giữ nguyên.');
  assert.match(kept.content, /Điều 3 khoản 1/);
  assert.match(window.lastResponse, /Đã thêm 23 văn bản, bổ sung 1 văn bản đã có và nạp 6 tham số/);
  assert.ok(loadCalls.some(x => x.table === 'law_docs' && x.force));
  assert.ok(loadCalls.some(x => x.table === 'payroll_rules' && x.force));

  const social = get('social-insurance-preview').run(
    'tinh bhxh tren muc luong dong 120000000 vung ii thang 1/2027'
  );
  assert.equal(social.rows.find(r => r[0] === 'Căn cứ BHXH/BHYT sau trần')[1], '50.600.000 ₫');
  assert.equal(social.rows.find(r => r[0] === 'Căn cứ BHTN theo vùng 2')[1], '101.600.000 ₫');
  assert.equal(social.rows.find(r => r[0] === 'Tổng NLĐ')[1], '5.823.000 ₫');
  assert.equal(social.rows.find(r => r[0] === 'Tổng NSDLĐ')[1], '11.389.000 ₫');
  assert.equal(social.rows.find(r => r[0] === 'Tổng đóng')[1], '17.212.000 ₫');

  const withoutRegion = get('social-insurance-preview').run(
    'tinh bhxh tren muc luong dong 120000000 thang 1/2027'
  );
  assert.equal(withoutRegion.rows.length, 0, 'no combined estimate without a declared region');
  assert.match(withoutRegion.text, /vùng lương/);

  const fullRules = DB.payroll_rules;
  DB.payroll_rules = fullRules.filter(x => x.rule_key !== 'bhtn_employee_pct');
  const missingBhtnRate = get('social-insurance-preview').run(
    'tinh bhxh tren muc luong dong 120000000 vung ii thang 1/2027'
  );
  assert.equal(missingBhtnRate.rows.length, 0, 'no partial totals when a contribution rate is missing');
  assert.match(missingBhtnRate.text, /bhtn_employee_pct/);
  DB.payroll_rules = fullRules;

  const exactDate = get('social-insurance-preview').run(
    'tinh bhxh tren muc luong dong 15000000 vung ii ngay 10/03/2027'
  );
  assert.match(exactDate.text, /2027-03-10/, 'explicit day/month/year must set the legal effective date');

  const beforeRepeat = writes.length;
  await get('legal-2027-package').run().buttons[0].run();
  assert.equal(writes.length, beforeRepeat, 'repeated import must be idempotent');

  const legal = await get('legal-library-search').run('tra cuu nghi dinh 399 2026');
  assert.ok(legal.items.some(x => x.text.includes('399/2026/NĐ-CP')));
  assert.ok(legal.items.find(x => x.text.includes('399/2026/NĐ-CP')).buttons.some(b => b.label === 'Mở nguồn chính thức'));

  const law54 = await get('legal-library-search').run('tra cuu luat 54 2026 bhyt');
  assert.ok(law54.items.some(x => x.text.includes('54/2026/QH16')));
  const vbhnBhyT = await get('legal-library-search').run('tra cuu 212 2026 bao hiem y te');
  assert.ok(vbhnBhyT.items.some(x => x.text.includes('212/2026/VBHN-LQ-VPQH')));
  const vbhnKhamBenh = await get('legal-library-search').run('tra cuu 214 2026 kham benh chua benh');
  assert.ok(vbhnKhamBenh.items.some(x => x.text.includes('214/2026/VBHN-LQ-VPQH')));
  const labourComplaints = await get('legal-library-search').run('tra cuu 451 2026 khieu nai lao dong');
  assert.ok(labourComplaints.items.some(x => x.text.includes('451/2026/NĐ-CP')));
  const implementPlan = await get('legal-library-search').run('tra cuu 2565 2026 trien khai luat 54');
  assert.ok(implementPlan.items.some(x => x.text.includes('2565/QĐ-TTg')));

  const law33 = await get('legal-library-search').run('tra cuu dieu 5 khoan 5a luat 33 2026');
  const law33Item = law33.items.find(x => x.text.includes('33/2026/QH16'));
  assert.ok(law33Item, 'Law 33/2026 must be findable by its number');
  assert.match(law33Item.text, /khoản 5a/);
  assert.match(law33Item.text, /suất ăn/i);
  assert.ok(law33Item.buttons.some(b => b.label === 'Mở nguồn chính thức'));

  const pitArticle = await get('legal-library-search').run('tra cuu dieu 9 luat tncn 192 2026');
  const pitArticleItem = pitArticle.items.find(x => x.text.includes('192/2026/VBHN-LQ-VPQH'));
  assert.ok(pitArticleItem, 'consolidated PIT law must be findable by article number');
  assert.match(pitArticleItem.text, /Điều 9/);
  assert.match(pitArticleItem.text, /thuế lũy tiến|biểu thuế/i);

  const resolution43 = await get('legal-library-search').run('tra cuu dieu 1 khoan 1 nghi quyet 43 2026');
  const resolution43Item = resolution43.items.find(x => x.text.includes('43/2026/QH16'));
  assert.ok(resolution43Item, 'Resolution 43/2026 must be findable by its number');
  assert.match(resolution43Item.text, /30%/);
  assert.match(resolution43Item.text, /thu nhập từ kinh doanh/i);

  const decree398 = await get('legal-library-search').run('tra cuu dieu 2 khoan 1 nghi dinh 398 2026');
  const decree398Item = decree398.items.find(x => x.text.includes('398/2026/NĐ-CP'));
  assert.ok(decree398Item, 'Decree 398/2026 must be findable by its number');
  assert.match(decree398Item.text, /giảm 30%/);
  assert.match(decree398Item.text, /doanh thu.*10 tỷ|10 tỷ đồng/i);
  assert.ok(decree398Item.buttons.some(b => b.label === 'Mở nguồn chính thức'));

  const law33Official = await get('legal-library-search').run('tra cuu dieu 5 khoan 5a luat 33 2026');
  const law33OfficialItem = law33Official.items.find(x => x.text.includes('33/2026/QH16'));
  assert.ok(law33OfficialItem, 'Law 33 should continue to resolve from official Gazette source');
  assert.ok(law33OfficialItem.buttons.some(b => b.label === 'Mở nguồn chính thức'));

  const businessPit = get('pit-preview').run(
    'tinh thue tncn tu kinh doanh doanh thu 5 ty'
  );
  assert.match(businessPit.text, /thu nhập từ kinh doanh|business income/i);

  const deadline = get('bhxh-registration-deadline').run('tinh moc 30 ngay bao tang bhxh tu ngay 10/03/2027');
  assert.equal(deadline.rows[0][1], '10/03/2027');
  assert.equal(deadline.rows[1][1], '09/04/2027');

  const readiness = get('hr-2027-readiness').run();
  assert.equal(readiness.items.length, 9);
  assert.ok(readiness.items.some(x => x.text.includes('54/2026/QH16')));
  assert.ok(readiness.items.some(x => x.text.includes('451/2026/NĐ-CP')));
  const holidays = get('holiday-2027-preview').run();
  assert.equal(holidays.rows[0][1], '27/07/2027 · Thứ ba');
  assert.equal(holidays.rows[1][1], '24/11/2027 · Thứ tư');

  // A boundary-time check: 18:30 UTC on 25 Dec is already 01:30 on 26 Dec in Vietnam.
  cache.law_docs.push({
    id: 'local-date-test', doc_no: 'LOCAL-DATE-2026-12-26',
    title: 'Vietnam timezone effective date check', tags: 'Vietnam timezone effective date',
    summary: 'A test-only record that becomes effective on 26 December 2026.',
    effective_from: '2026-12-26', url: 'https://vanban.chinhphu.vn/'
  });
  const localDate = await get('legal-library-search').run('Vietnam timezone effective date');
  const localDateItem = localDate.items.find(x => x.text.includes('LOCAL-DATE-2026-12-26'));
  assert.ok(localDateItem);
  assert.match(localDateItem.text, /Còn hiệu lực theo ngày đã lưu/,
    'Vietnam local date, not the previous UTC date, must control effective status');

  const officialUrl = get('legal-library-search').run;
  assert.ok(officialUrl);
  console.log('HR Agent tests passed: 10 skills, Vietnam-local effective dates, full-rate/cap/region insurance guard, PIT input semantics and Gross routing, 24-document legal pack, BHYT and healthcare law updates, labor-complaint law, article-level search, HR-field preservation, and idempotent import.');
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
