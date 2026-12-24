#!/usr/bin/env node
'use strict';
const fs=require('node:fs');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const source=fs.readFileSync('hr-intelligence-suite.js','utf8');
const tables={
 work_items:[
  {status:'todo',priority:'urgent',end_date:'2026-12-22',assignee:null},
  {status:'doing',priority:'normal',end_date:'2026-12-26',assignee:'private-user-1'},
  {status:'review',priority:'high',end_date:'2026-12-27',assignee:null},
  {status:'paused',priority:'low',end_date:null,assignee:'private-user-2'},
  {status:'done',priority:'urgent',end_date:'2026-12-20',assignee:null},
  {status:'cancel',priority:'high',end_date:'2026-12-23',assignee:null}
 ],
 appr_flows:[
  {status:'pending',created_at:'2026-12-20T06:00:00.000Z'},
  {status:'pending',created_at:'2026-12-23T06:00:00.000Z'},
  {status:'approved',created_at:'2026-12-19T06:00:00.000Z'}
 ],
 leaves:[{status:'Cho'},{status:'Cho'},{status:'Đã duyệt'}],
 contracts:[{end_date:'2026-12-27'},{end_date:'2027-01-05'},{end_date:'2026-12-01'}],
 employee_documents:[
  {status:'missing',due_date:null},
  {status:'expired',due_date:'2026-12-20'},
  {status:'verified',due_date:'2026-12-23'},
  {status:'draft',due_date:'2026-12-30'}
 ],
 tasks:[{done:false},{done:null},{done:true}]
};
const calls=[],failedTables=new Set();
class Query{
 constructor(table){this.table=table;this.filters=[]}
 select(columns,options){calls.push({table:this.table,columns,options});assert.equal(columns,'id');assert.equal(options.head,true);assert.equal(options.count,'exact');return this}
 eq(k,v){this.filters.push(r=>r[k]===v);return this}
 neq(k,v){this.filters.push(r=>r[k]!==null&&r[k]!==undefined&&r[k]!==v);return this}
 in(k,values){this.filters.push(r=>values.includes(r[k]));return this}
 lt(k,v){this.filters.push(r=>r[k]!==null&&r[k]!==undefined&&String(r[k])<String(v));return this}
 gte(k,v){this.filters.push(r=>r[k]!==null&&r[k]!==undefined&&String(r[k])>=String(v));return this}
 lte(k,v){this.filters.push(r=>r[k]!==null&&r[k]!==undefined&&String(r[k])<=String(v));return this}
 is(k,v){this.filters.push(r=>r[k]===v);return this}
 or(expr){this.filters.push(r=>expr==='done.eq.false,done.is.null'?(r.done===false||r.done===null):false);return this}
 then(resolve,reject){
  if(failedTables.has(this.table))return Promise.resolve({count:null,data:null,error:{message:'simulated RLS/table access failure'}}).then(resolve,reject);
  const count=(tables[this.table]||[]).filter(r=>this.filters.every(f=>f(r))).length;
  return Promise.resolve({count,data:null,error:null}).then(resolve,reject);
 }
}
const window={};
const context={window,document:{getElementById:()=>null},sb:{from:t=>new Query(t)},TextEncoder,Date,Math,Map,Set,Object,String,Number,Array,JSON,Promise,console};
vm.runInNewContext(source,context,{filename:'hr-intelligence-suite.js'});
const api=window.HRIntelligenceSuite;
assert.equal(typeof api.loadTaskCenterMetrics,'function');
assert.equal(typeof api.summarizeTaskCenter,'function');
(async()=>{
 const m=await api.loadTaskCenterMetrics(2,'2026-12-24');
 assert.deepEqual(JSON.parse(JSON.stringify(m.work)),{open:4,overdue:1,dueSoon:2,urgent:2,unassigned:2,done:1});
 assert.deepEqual(JSON.parse(JSON.stringify(m.approvals)),{pending:2,overdue:1});
 assert.deepEqual(JSON.parse(JSON.stringify(m.leaves)),{pending:2});
 assert.deepEqual(JSON.parse(JSON.stringify(m.contracts)),{due30:2,due7:1,expired:1});
 assert.deepEqual(JSON.parse(JSON.stringify(m.documents)),{missing:1,expired:1,pastDue:1,dueSoon:1});
 assert.deepEqual(JSON.parse(JSON.stringify(m.employeeTasks)),{open:2});
 assert.equal(m.unavailable.length,0);
 assert.equal(calls.length,17);
 assert.ok(calls.every(c=>c.columns==='id'&&c.options.head===true&&c.options.count==='exact'));
 const model=api.summarizeTaskCenter(m);
 assert.equal(model.kpis.sourcesWithWork,6);
 assert.equal(model.kpis.unassigned,2);
 assert.ok(model.suggestions.some(x=>x.route==='approvals'));
 assert.ok(model.suggestions.some(x=>x.route==='tasklist'));
 assert.ok(!JSON.stringify(model).includes('private-user-1'));
 assert.ok(!JSON.stringify(model).includes('private-user-2'));
 failedTables.add('employee_documents');
 const restricted=await api.loadTaskCenterMetrics(2,'2026-12-24');
 assert.equal(restricted.documents.missing,null);
 assert.ok(restricted.unavailable.includes('documentMissing'));
 console.log('HR Smart Task Center tests passed: aggregate-only counts, 17 source filters, SLA aging, priorities, recommendations, privacy and unavailable-source handling.');
})().catch(e=>{console.error(e);process.exitCode=1});
