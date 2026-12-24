#!/usr/bin/env node
'use strict';
const fs=require('node:fs');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const source=fs.readFileSync('hr-intelligence-suite.js','utf8');
const html=fs.readFileSync('index.html','utf8');
new vm.Script(source,{filename:'hr-intelligence-suite.js'});
assert.match(html,/<meta name="hr-build" content="2026-12-24\.17">/);
assert.match(html,/window\.HR_BUILD=['"]2026-12-24\.17['"]/);

function harness(overrides={}) {
  const fields={
    'ai-task-title':{value:'Review next payroll close'},
    'ai-task-owner':{value:'Finance'},
    'ai-task-due':{value:'2026-12-26'},
    'ai-task-priority':{value:'high'}
  };
  const nodes={};
  const document={
    head:{appendChild(node){nodes[node.id]=node;}},
    getElementById(id){return fields[id]||nodes[id]||null;},
    createElement(tag){return {tagName:tag,id:'',textContent:'',download:'',href:'',clicked:false,click(){this.clicked=true;}};}
  };
  const sandbox={
    window:{},document,td:'2026-12-24',LANG:'vi',
    ME:overrides.ME||{id:'hr-user',role:'hr'},
    P:overrides.P||[],L:overrides.L||[],
    DB:overrides.DB||{},
    alerts:[],lastMarkup:'',
    alert(message){this.alerts.push(String(message));},
    confirm(){return true;},
    draw(){if(this.window.HRIntelligenceSuite)this.lastMarkup=this.window.HRIntelligenceSuite.render();},
    Blob,URL:{createObjectURL(){return 'blob:test';},revokeObjectURL(){}},
    setTimeout(){return 1;},console,Date,Math
  };
  vm.createContext(sandbox);
  vm.runInContext(source,sandbox,{filename:'hr-intelligence-suite.js'});
  return {sandbox,fields};
}

const db={
  contracts:[{end_date:'2027-01-02'}],
  employee_documents:[
    {status:'missing'},
    {status:'pending',due_date:'2026-12-27'},
    {status:'verified',due_date:'2026-12-30'}
  ],
  onboarding_tasks:[
    {completed:false,due_date:'2026-12-25'},
    {completed:true,due_date:'2026-12-25'}
  ],
  offboarding_tasks:[
    {status:'blocked',due_date:'2026-12-23',owner_role:'IT'},
    {status:'completed',due_date:'2026-12-23',owner_role:'HR'}
  ],
  tasks:[
    {kind:'tk_onboard',done:false},
    {kind:'tk_offboard',done:true}
  ],
  attendance_adjustments:[{status:'pending'},{status:'approved'}],
  shift_swap_requests:[{status:'pending'}],
  insurance_cases:[{status:'submitted'},{status:'rejected'}],
  interviews:[
    {status:'scheduled',scheduled_at:'2026-12-27T09:00:00'},
    {status:'cancelled',scheduled_at:'2026-12-27T10:00:00'}
  ]
};
const h=harness({
  P:[{id:'p1',name:'PERSONAL_NAME_SHOULD_NOT_RENDER',probation_end:'2026-12-31'},{id:'p2',probation_end:'2027-01-20'}],
  L:[{id:1,user_id:'p1',status:'Cho',created_at:'2026-12-20',reason:'PRIVATE_REASON_SHOULD_NOT_RENDER'},{id:2,user_id:'p2',status:'Duyet'}],
  DB:db
});
let summary=JSON.parse(JSON.stringify(h.sandbox.window.HRIntelligenceSuite.getTaskSummary()));
assert.equal(summary.open,13,'All supported sources should contribute open work items.');
assert.equal(summary.overdue,1,'Only the blocked offboarding task has a past due date.');
assert.equal(summary.today,0);
assert.equal(summary.manualOpen,0);
assert.ok(summary.upcoming>=4);
assert.ok(summary.high>=3);
h.sandbox.window.hx.aiTab('tasks');
assert.match(h.sandbox.lastMarkup,/HR Smart Task Center|Việc đang mở/);
assert.match(h.sandbox.lastMarkup,/Đơn nghỉ phép chờ duyệt/);
assert.match(h.sandbox.lastMarkup,/Checklist nghỉ việc chưa hoàn tất/);
assert.doesNotMatch(h.sandbox.lastMarkup,/PERSONAL_NAME_SHOULD_NOT_RENDER|PRIVATE_REASON_SHOULD_NOT_RENDER/);
assert.match(h.sandbox.lastMarkup,/Mở phân hệ xử lý/);

h.sandbox.window.hx.aiTaskAdd();
summary=JSON.parse(JSON.stringify(h.sandbox.window.HRIntelligenceSuite.getTaskSummary()));
assert.equal(summary.manualOpen,1);
assert.equal(summary.open,14);
assert.match(h.sandbox.lastMarkup,/Review next payroll close/);
const idMatch=h.sandbox.lastMarkup.match(/aiTaskComplete\(&quot;(task-[^&]+)&quot;\)/);
assert.ok(idMatch,'Manual task should expose a completion control.');
h.sandbox.window.hx.aiTaskComplete(idMatch[1]);
summary=JSON.parse(JSON.stringify(h.sandbox.window.HRIntelligenceSuite.getTaskSummary()));
assert.equal(summary.manualOpen,0);
assert.equal(summary.manualDone,1);

h.fields['ai-task-title'].value='Attach CCCD scan';
h.sandbox.window.hx.aiTaskAdd();
summary=JSON.parse(JSON.stringify(h.sandbox.window.HRIntelligenceSuite.getTaskSummary()));
assert.equal(summary.manualTotal,1,'Sensitive-value guard must reject the invalid follow-up title.');
assert.ok(h.sandbox.alerts.some(x=>x.includes('Không nhập dữ liệu cá nhân')));

h.sandbox.window.hx.aiTaskFilter('overdue');
assert.match(h.sandbox.lastMarkup,/Checklist nghỉ việc chưa hoàn tất/);
assert.doesNotMatch(h.sandbox.lastMarkup,/Đơn nghỉ phép chờ duyệt/);
h.sandbox.window.hx.aiTaskAssign('offboarding','Finance');
assert.match(h.sandbox.lastMarkup,/value="Finance" selected/);
h.sandbox.window.hx.aiTaskExport();

const employee=harness({
  ME:{id:'employee-1',role:'employee'},
  P:[{id:'hr-person',name:'PRIVATE_HR_PERSON',probation_end:'2026-12-26'}],
  L:[
    {id:1,user_id:'employee-1',status:'Cho'},
    {id:2,user_id:'other-employee',status:'Cho'}
  ],
  DB:db
});
const employeeSummary=JSON.parse(JSON.stringify(employee.sandbox.window.HRIntelligenceSuite.getTaskSummary()));
assert.equal(employeeSummary.open,1,'Non-HR view must only contain the signed-in user own pending leave request.');
employee.sandbox.window.hx.aiTab('tasks');
assert.doesNotMatch(employee.sandbox.lastMarkup,/PRIVATE_HR_PERSON|Hợp đồng sắp đến hạn|BHXH cần theo dõi/);
console.log('HR Smart Task Center tests passed: source aggregation, date filters, role scoping, privacy, manual follow-ups, session assignment and CSV export.');
