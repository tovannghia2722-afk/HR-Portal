#!/usr/bin/env node
'use strict';
const fs=require('node:fs');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const source=fs.readFileSync('hr-intelligence-suite.js','utf8');
const source=fs.readFileSync('hr-intelligence-suite.js','utf8');
// Regression guard: detail loaders normalize user IDs into privacy-minimal owner
// labels, and every detail renderer must consume that normalized field.
for(const key of ['contractsExpired','contractsDue','documents','employeeTasks']){
  assert.match(source,new RegExp(key+":safe\\('"+key+"',x=>\\(\\{owner:taskCenterOwner\\(x\\.user_id\\)"));
}
assert.match(source,/const contracts=rows=>arr\(rows\)\.map\(x=>[\s\S]*?esc\(x\.owner\|\|'Người được giao'\)/);
assert.match(source,/const docs=arr\(d\.documents\)\.map\(x=>[\s\S]*?esc\(x\.owner\|\|'Người được giao'\)/);
assert.match(source,/const tasks=arr\(d\.employeeTasks\)\.map\(x=>[\s\S]*?esc\(x\.owner\|\|'Người được giao'\)/);

const tables={
 work_items:[
  {id:1,title:'Đối chiếu công tháng',project:'C&B',status:'todo',priority:'urgent',end_date:'2026-12-22',start_date:'2026-12-20',progress:20,assignee:null,note:'PRIVATE NOTE',tags:'PRIVATE TAG'},
  {id:2,title:'Chuẩn bị báo cáo nhân sự',project:'HR',status:'doing',priority:'normal',end_date:'2026-12-26',start_date:'2026-12-23',progress:60,assignee:'private-user-1',note:'PRIVATE NOTE'},
  {id:3,title:'Rà soát hồ sơ',project:'People',status:'review',priority:'high',end_date:'2026-12-27',start_date:'2026-12-21',progress:80,assignee:null,note:'PRIVATE NOTE'},
  {id:4,title:'Cập nhật quy trình',project:'Operations',status:'paused',priority:'low',end_date:null,start_date:null,progress:0,assignee:'private-user-2',note:'PRIVATE NOTE'},
  {id:5,title:'Việc đã xong',project:'HR',status:'done',priority:'urgent',end_date:'2026-12-20',progress:100,assignee:null},
  {id:6,title:'Việc đã hủy',project:'HR',status:'cancel',priority:'high',end_date:'2026-12-23',progress:0,assignee:null}
 ],
 appr_flows:[
  {id:11,kind:'leave',requester:'private-user-1',status:'pending',created_at:'2026-12-20T06:00:00.000Z',step_idx:0,title:'PRIVATE APPROVAL TITLE',amount:999,data:{secret:true},steps:[{user:'x'}]},
  {id:12,kind:'other',requester:'private-user-2',status:'pending',created_at:'2026-12-23T06:00:00.000Z',step_idx:1,title:'PRIVATE APPROVAL TITLE',amount:999,data:{secret:true},steps:[{user:'x'}]},
  {id:13,kind:'other',requester:'private-user-2',status:'approved',created_at:'2026-12-19T06:00:00.000Z',step_idx:0}
 ],
 leaves:[{id:21,user_id:'private-user-1',from_date:'2026-12-25',to_date:'2026-12-26',status:'Cho',created_at:'2026-12-20T00:00:00Z',reason:'PRIVATE LEAVE REASON',reject_reason:'PRIVATE',attachment_url:'private-url'},{id:22,user_id:'private-user-2',from_date:'2026-12-28',to_date:'2026-12-29',status:'Cho',created_at:'2026-12-21T00:00:00Z',reason:'PRIVATE LEAVE REASON'},{id:23,user_id:'private-user-2',from_date:'2026-12-01',to_date:'2026-12-01',status:'Đã duyệt'}],
 contracts:[{id:31,user_id:'private-user-1',type:'Thử việc',end_date:'2026-12-27',status:'Active'},{id:32,user_id:'private-user-2',type:'Xác định thời hạn',end_date:'2027-01-05',status:'Active'},{id:33,user_id:'private-user-1',type:'Cộng tác viên',end_date:'2026-12-01',status:'Expired'}],
 employee_documents:[
  {id:41,user_id:'private-user-1',status:'missing',due_date:null,document_name:'PRIVATE DOCUMENT NAME',storage_path:'private/path',note:'PRIVATE DOC NOTE'},
  {id:42,user_id:'private-user-2',status:'expired',due_date:'2026-12-20',document_name:'PRIVATE DOCUMENT NAME',storage_path:'private/path',note:'PRIVATE DOC NOTE'},
  {id:43,user_id:'private-user-1',status:'verified',due_date:'2026-12-23'},
  {id:44,user_id:'private-user-2',status:'pending',due_date:'2026-12-30',document_name:'PRIVATE DOCUMENT NAME'}
 ],
 tasks:[{id:51,user_id:'private-user-1',kind:'Nhận việc',done:false,created_at:'2026-12-20T00:00:00Z',title:'PRIVATE TASK TITLE',note:'PRIVATE TASK NOTE'},{id:52,user_id:'private-user-2',kind:'Nghỉ việc',done:null,created_at:'2026-12-21T00:00:00Z',title:'PRIVATE TASK TITLE'},{id:53,user_id:'private-user-2',kind:'Nhận việc',done:true,created_at:'2026-12-19T00:00:00Z'}]
};
const calls=[],failedTables=new Set();
class Query{
 constructor(table){this.table=table;this.filters=[];this.columns='';this.options=null;this.maxRows=null;this.orderBy=[];this.rangeStart=0;this.rangeEnd=null}
 select(columns,options){this.columns=columns;this.options=options||null;calls.push({table:this.table,columns,options:options||null,limit:null,range:null});if(options){assert.equal(columns,'id');assert.equal(options.head,true);assert.equal(options.count,'exact')}return this}
 eq(k,v){this.filters.push(r=>r[k]===v);return this}
 neq(k,v){this.filters.push(r=>r[k]!==null&&r[k]!==undefined&&r[k]!==v);return this}
 in(k,values){this.filters.push(r=>values.includes(r[k]));return this}
 lt(k,v){this.filters.push(r=>r[k]!==null&&r[k]!==undefined&&String(r[k])<String(v));return this}
 gte(k,v){this.filters.push(r=>r[k]!==null&&r[k]!==undefined&&String(r[k])>=String(v));return this}
 lte(k,v){this.filters.push(r=>r[k]!==null&&r[k]!==undefined&&String(r[k])<=String(v));return this}
 is(k,v){this.filters.push(r=>r[k]===v);return this}
 not(k,op,v){this.filters.push(r=>op==='is'&&v===null?r[k]!==null&&r[k]!==undefined:r[k]!==v);return this}
 or(expr){this.filters.push(r=>expr==='done.eq.false,done.is.null'?(r.done===false||r.done===null):false);return this}
 order(k,opts){this.orderBy.push({key:k,ascending:opts&&opts.ascending!==false,nullsFirst:!!(opts&&opts.nullsFirst)});return this}
 range(start,end){this.rangeStart=start;this.rangeEnd=end;const last=calls[calls.length-1];if(last&&last.table===this.table)last.range=[start,end];return this}
 limit(n){this.maxRows=n;const last=calls[calls.length-1];if(last&&last.table===this.table)last.limit=n;return this}
 then(resolve,reject){
  if(failedTables.has(this.table))return Promise.resolve({count:null,data:null,error:{message:'simulated RLS/table access failure'}}).then(resolve,reject);
  let rows=(tables[this.table]||[]).filter(r=>this.filters.every(f=>f(r)));
  if(this.options&&this.options.head)return Promise.resolve({count:rows.length,data:null,error:null}).then(resolve,reject);
  if(this.orderBy.length){rows=rows.slice().sort((a,b)=>{for(const rule of this.orderBy){const {key,ascending,nullsFirst}=rule,av=a[key],bv=b[key];if(av==null&&bv==null)continue;if(av==null)return nullsFirst?-1:1;if(bv==null)return nullsFirst?1:-1;const cmp=String(av)<String(bv)?-1:String(av)>String(bv)?1:0;if(cmp)return cmp*(ascending?1:-1)}return 0})}
  if(this.maxRows!==null)rows=rows.slice(0,this.maxRows);
  if(this.rangeEnd!==null)rows=rows.slice(this.rangeStart,this.rangeEnd+1);
  const fields=this.columns.split(',').map(x=>x.trim()).filter(Boolean);
  const data=rows.map(row=>Object.fromEntries(fields.map(k=>[k,row[k]])));
  return Promise.resolve({count:null,data,error:null}).then(resolve,reject);
 }
}
const window={};
const P=[{id:'private-user-1',name:'HR Tester One'},{id:'private-user-2',name:'HR Tester Two'}];
const context={window,document:{getElementById:()=>null},sb:{from:t=>new Query(t)},P,TextEncoder,Date,Math,Map,Set,Object,String,Number,Array,JSON,Promise,console};
vm.runInNewContext(source,context,{filename:'hr-intelligence-suite.js'});
const api=window.HRIntelligenceSuite;
assert.equal(typeof api.loadTaskCenterMetrics,'function');
assert.equal(typeof api.loadTaskCenterWorkItems,'function');
assert.equal(typeof api.filterTaskCenterItems,'function');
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
 assert.ok(calls.every(c=>c.columns==='id'&&c.options&&c.options.head===true&&c.options.count==='exact'));
 const model=api.summarizeTaskCenter(m);
 assert.equal(model.kpis.sourcesWithWork,6);
 assert.equal(model.kpis.unassigned,2);
 assert.ok(model.suggestions.some(x=>x.route==='approvals'));
 assert.ok(model.suggestions.some(x=>x.route==='tasklist'));
 assert.ok(!JSON.stringify(model).includes('private-user-1'));
 assert.ok(!JSON.stringify(model).includes('private-user-2'));

 const list=await api.loadTaskCenterWorkItems('2026-12-24');
 assert.equal(list.ok,true);
 assert.equal(list.items.length,4);
 assert.equal(list.items[0].title,'Đối chiếu công tháng');
 assert.equal(list.items[0].progress,20);
 assert.ok(list.items.every(x=>!Object.hasOwn(x,'note')&&!Object.hasOwn(x,'tags')&&!Object.hasOwn(x,'created_by')));
 const detailCall=calls[calls.length-1];
 assert.equal(detailCall.table,'work_items');
 assert.equal(detailCall.columns,'id,title,project,assignee,status,priority,start_date,end_date,progress');
 assert.deepEqual(detailCall.range,[0,100]);
 assert.equal(list.hasMore,false);
 assert.equal(list.nextOffset,4);
 assert.ok(!/note|tags|created_by|email|phone|salary/i.test(detailCall.columns));
 assert.equal(api.filterTaskCenterItems(list.items,'mine','private-user-1','2026-12-24').length,1);
 assert.equal(api.filterTaskCenterItems(list.items,'unassigned',null,'2026-12-24').length,2);
 assert.equal(api.filterTaskCenterItems(list.items,'overdue',null,'2026-12-24').length,1);
 assert.equal(api.filterTaskCenterItems(list.items,'dueSoon',null,'2026-12-24').length,2);
 assert.equal(api.filterTaskCenterItems(list.items,'urgent',null,'2026-12-24').length,2);
 assert.equal(api.filterTaskCenterItems(list.items,'all',null,'2026-12-24').length,4);
 assert.equal(api.filterTaskCenterItems(list.items,'all',null,'2026-12-24','bao cao').length,1);
 assert.equal(api.filterTaskCenterItems(list.items,'all',null,'2026-12-24','c&b').length,1);

 failedTables.add('employee_documents');
 const restricted=await api.loadTaskCenterMetrics(2,'2026-12-24');
 assert.equal(restricted.documents.missing,null);
 assert.ok(restricted.unavailable.includes('documentMissing'));
 failedTables.add('work_items');
 const privateFailure=await api.loadTaskCenterWorkItems('2026-12-24');
 assert.equal(privateFailure.ok,false);
 assert.deepEqual(JSON.parse(JSON.stringify(privateFailure.items)),[]);
 failedTables.delete('employee_documents');
 failedTables.delete('work_items');
 const details=await api.loadTaskCenterDetails('2026-12-24');
 assert.equal(details.ok,true);
 assert.equal(details.unavailable.length,0);
 assert.equal(details.approvals.length,2);
 assert.ok(!JSON.stringify(details).includes('private-user-1'));
 assert.ok(!JSON.stringify(details).includes('private-user-2'));
 assert.equal(details.leaves.length,2);
 assert.equal(details.contractsExpired.length,1);
 assert.equal(details.contractsDue.length,2);
 assert.equal(details.documents.length,3);
 assert.equal(details.employeeTasks.length,2);
 assert.ok(details.approvals.some(x=>x.owner==='HR Tester One'));
 assert.ok(details.leaves.some(x=>x.owner==='HR Tester Two'));
 assert.ok(!JSON.stringify(details).includes('PRIVATE'));
 assert.ok(!JSON.stringify(details).includes('999'));
 const detailCalls=calls.slice(-6);
 assert.deepEqual(detailCalls.map(x=>x.table).sort(),['appr_flows','contracts','contracts','employee_documents','leaves','tasks'].sort());
 const allowed={
  appr_flows:'kind,requester,created_at',
  leaves:'user_id,from_date,to_date,created_at',
  contracts:'user_id,type,end_date,status',
  employee_documents:'user_id,due_date,status',
  tasks:'user_id,kind,created_at'
 };
 assert.ok(detailCalls.every(c=>c.columns===allowed[c.table]&&JSON.stringify(c.range)==='[0,50]'));
 assert.ok(!Object.values(details.hasMore).some(Boolean));
 assert.ok(detailCalls.every(c=>!/reason|reject_reason|attachment_url|document_name|storage_path|note|title|amount|steps|data|salary|phone/i.test(c.columns)));
 failedTables.add('leaves');
 const partial=await api.loadTaskCenterDetails('2026-12-24');
 assert.ok(partial.unavailable.includes('leaves'));
 assert.equal(partial.leaves.length,0);

 const savedWorkItems=tables.work_items;
 tables.work_items=Array.from({length:205},(_,i)=>({id:1000+i,title:'Task '+i,project:'Ops',assignee:null,status:'todo',priority:'normal',end_date:'2026-12-30',start_date:'2026-12-24',progress:0}));
 const page1=await api.loadTaskCenterWorkItems('2026-12-24',100,0);
 const page2=await api.loadTaskCenterWorkItems('2026-12-24',100,100);
 const page3=await api.loadTaskCenterWorkItems('2026-12-24',100,200);
 assert.equal(page1.items.length,100);assert.equal(page1.hasMore,true);assert.equal(page1.nextOffset,100);
 assert.equal(page2.items.length,100);assert.equal(page2.hasMore,true);assert.equal(page2.nextOffset,200);
 assert.equal(page3.items.length,5);assert.equal(page3.hasMore,false);assert.equal(page3.nextOffset,205);
 assert.equal(new Set(page1.items.concat(page2.items,page3.items).map(x=>x.id)).size,205);
 tables.work_items=savedWorkItems;
 const savedApprovals=tables.appr_flows;
 tables.appr_flows=savedApprovals.concat(Array.from({length:55},(_,i)=>({id:100+i,kind:'other',requester:'private-user-1',status:'pending',created_at:'2026-12-24T12:00:00.000Z',title:'PRIVATE PAGED TITLE',amount:12345,data:{secret:true}})));
 const firstApprovalPage=await api.loadTaskCenterDetails('2026-12-24');
 assert.equal(firstApprovalPage.approvals.length,50);assert.equal(firstApprovalPage.hasMore.approvals,true);assert.equal(firstApprovalPage.nextOffsets.approvals,50);
 const secondApprovalPage=await api.loadTaskCenterDetails('2026-12-24',firstApprovalPage.nextOffsets,['approvals']);
 assert.equal(secondApprovalPage.approvals.length,7);assert.equal(secondApprovalPage.hasMore.approvals,false);assert.equal(secondApprovalPage.nextOffsets.approvals,57);
 assert.ok(!JSON.stringify(secondApprovalPage).includes('PRIVATE'));
 tables.appr_flows=savedApprovals;

 console.log('HR Smart Task Center tests passed: aggregate counts, searchable and paginated task lists, paginated RLS-scoped detail queues, minimal projections, filters, privacy and unavailable-source handling.');
})().catch(e=>{console.error(e);process.exitCode=1});
