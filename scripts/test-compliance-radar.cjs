'use strict';
const fs=require('node:fs');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const source=fs.readFileSync('hr-intelligence-suite.js','utf8');
const context={window:{},document:{},Date,Math,Map,Set,Object,String,Number,Array,JSON,Promise,console};
vm.runInNewContext(source,context,{filename:'hr-intelligence-suite.js'});
const summarize=context.window.HRIntelligenceSuite.summarizeCompliance;
assert.equal(typeof summarize,'function');
const result=summarize({
 documents:[
  {user_id:'private-1',status:'missing',due_date:null,document_name:'PRIVATE'},
  {user_id:'private-2',status:'expired',due_date:'2026-12-29'},
  {user_id:'private-3',status:'pending',due_date:'2027-01-06'},
  {user_id:'private-4',status:'verified',due_date:'2027-01-02'},
  {user_id:'private-5',status:'pending',due_date:'2027-01-29'},
  {user_id:'private-6',status:'pending',due_date:'2027-01-30'},
  {user_id:'private-7',status:'pending',due_date:null},
  {user_id:'private-8',status:'pending',due_date:'not-a-date'}
 ],
 contracts:[
  {user_id:'private-1',status:'Active',end_date:'2026-12-29'},
  {user_id:'private-2',status:'Active',end_date:'2027-01-06'},
  {user_id:'private-3',status:'Active',end_date:'2027-01-29'},
  {user_id:'private-4',status:'Active',end_date:'2027-01-30'},
  {user_id:'private-5',status:'Terminated',end_date:'2026-12-20'},
  {user_id:'private-6',status:'Active',end_date:null}
 ]
},'2026-12-30');
assert.deepEqual(JSON.parse(JSON.stringify(result.documents)),{
 total:8,missing:1,expired:1,due7:1,due30:2,verified:1,pending:5,unknownDue:2
});
assert.deepEqual(JSON.parse(JSON.stringify(result.contracts)),{
 total:6,expired:1,due7:1,due30:1,withoutDate:1
});
assert.ok(!JSON.stringify(result).includes('private-'));
assert.ok(!JSON.stringify(result).includes('PRIVATE'));
const empty=summarize({},'2026-12-30');
assert.equal(empty.documents.total,0);
assert.equal(empty.documents.due30,0);
assert.equal(empty.contracts.expired,0);
console.log('Compliance Radar tests passed: document and contract expiry windows, missing/verified/pending states, invalid dates, cancelled relationships, empty state and aggregate-only output.');
