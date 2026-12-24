#!/usr/bin/env node
'use strict';
const fs=require('node:fs');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const source=fs.readFileSync('hr-intelligence-suite.js','utf8');
const tables={
 work_items:[
  {id:'task-1',title:'Chốt báo cáo tháng',project:'HR Ops',status:'todo',priority:'urgent',end_date:'2026-12-22',assignee:null,progress:20,note:'PRIVATE NOTE',salary:99999999,email:'private@example.com'},
  {id:'task-2',title:'Rà soát hồ sơ đào tạo',project:'Learning',status:'doing',priority:'normal',end_date:'2026-12-26',assignee:'private-user-1',progress:40,note:'PRIVATE NOTE'},
  {id:'task-3',title:'Hoàn thiện bảng phân ca',project:'Workforce',status:'review',priority:'high',end_date:'2026-12-27',assignee:null,progress:80,note:'PRIVATE NOTE'},
  {id:'task-4',title:'Kiểm tra checklist',project:'HR Ops',status:'paused',priority:'low',end_date:null,assignee:'private-user-2',progress:5,note:'PRIVATE NOTE'},
  {id:'task-5',title:'Việc đã xong',project:'HR Ops',status:'done',priority:'urgent',end_date:'2026-12-20',assignee:null,progress:100},
  {id:'task-6',title:'Việc đã hủy',project:'HR Ops',status:'cancel',priority:'high',end_date:'2026-12-23',assignee:null,progress:0}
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
 constructor(table){this.table=table;this.filters=[];this.options={};this.orderBy=null;this.maxRows=null;this.call=null}
 select(columns,options){this.options=options||{};this.call={table:this.table,columns,options:this.options,filters:[],order:null,limit:null};calls.push(this.call);if(this.options.head){assert.equal(columns,'id');assert.equal(this.options.count,'exact')}else assert.equal(columns,'id,title,project,assignee,status,priority,end_date,progress');return this}
 eq(k,v){this.filters.push(r=>r[k]===v);return this}
 neq(k,v){this.filters.push(r=>r[k]!==null&&r[k]!==undefined&&r[k]!==v);return this}
 in(k,values){this.filters.push(r=>values.includes(r[k]));if(this.call)this.call.filters.push({key:k,values});return this}
 lt(k,v){this.filters.push(r=>r[k]!==null&&r[k]!==undefined&&String(r[k])<String(v));return this}
 gte(k,v){this.filters.push(r=>r[k]!==null&&r[k]!==undefined&&String(r[k])>=String(v));return this}
 lte(k,v){this.filters.push(r=>r[k]!==null&&r[k]!==undefined&&String(r[k])<=String(v));return this}
 is(k,v){this.filters.push(r=>r[k]===v);return this}
 order(key,options){this.orderBy={key,options};if(this.call)this.call.order=this.orderBy;return this}
 limit(n){this.maxRows=n;if(this.call)this.call.limit=n;return this}
 or(expr){this.filters.push(r=>expr==='done.eq.false,done.is.null'?(r.done===false||r.done===null):false);return this}
 then(resolve,reject){
  if(failedTables.has(this.table))return Promise.resolve({count:null,data:null,error:{message:'simulated RLS/table access failure'}}).then(resolve,reject);
  const filtered=(tables[this.table]||[]).filter(r=>this.filters.every(f=>f(r)));
  if(this.options.head)return Promise.resolve({count:filtered.length,data:null,error:null}).then(resolve,reject);
  let rows=filtered.slice();
  if(this.orderBy){const k=this.orderBy.key;rows.sort((a,b)=>String(a[k]||'9999-99-99').localeCompare(String(b[k]||'9999-99-99')))}
  if(this.maxRows!==null)rows=rows.slice(0,this.maxRows);
  const keys=this.call.columns.split(',');
  return Promise.resolve({count:null,data:rows.map(r=>Object.fromEntries(keys.map(k=>[k,r[k]]))),error:null}).then(resolve,reject)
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
 const detail=await api.loadTaskCenterItems('2026-12-24');
 assert.equal(detail.ok,true);
 assert.equal(detail.items.length,4);
 assert.deepEqual(JSON.parse(JSON.stringify(detail.items[0])),{id:'task-1',title:'Chốt báo cáo tháng',project:'HR Ops',assignee:null,status:'todo',priority:'urgent',end_date:'2026-12-22',progress:20});
 const detailCall=calls[calls.length-1];
 assert.equal(detailCall.table,'work_items');
 assert.equal(detailCall.columns,'id,title,project,assignee,status,priority,end_date,progress');
 assert.equal(detailCall.limit,100);
 assert.equal(detailCall.order.key,'end_date');
 assert.deepEqual(detailCall.filters[0],{key:'status',values:['todo','doing','review','paused']});
 assert.ok(!JSON.stringify(detail).includes('PRIVATE NOTE'));
 assert.ok(!JSON.stringify(detail).includes('private@example.com'));
 const itemHtml=api.renderTaskCenterItems({itemsLoaded:true,itemsAvailable:true,items:detail.items,asOf:'2026-12-24'},'all');
 assert.ok(itemHtml.includes('Chốt báo cáo tháng'));
 assert.ok(itemHtml.includes('hx.aiTaskOpen'));
 assert.ok(!itemHtml.includes('private-user-1'));
 assert.ok(!itemHtml.includes('PRIVATE NOTE'));
 failedTables.add('work_items');
 const unavailableItems=await api.loadTaskCenterItems('2026-12-24');
 assert.equal(unavailableItems.ok,false);
 assert.equal(unavailableItems.items.length,0);
 failedTables.delete('work_items');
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
 console.log('HR Smart Task Center tests passed: 17 aggregate filters, RLS-scoped minimal work-item fields, 100-row cap, owner privacy, focused handoff, SLA aging, recommendations and unavailable-source handling.');
})().catch(e=>{console.error(e);process.exitCode=1});
