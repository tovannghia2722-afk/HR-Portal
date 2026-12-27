'use strict';
const fs=require('node:fs');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const source=fs.readFileSync('hr-intelligence-suite.js','utf8');
const context={window:{},document:{},Date,Math,Map,Set,Object,String,Number,Array,JSON,Promise,console};
vm.runInNewContext(source,context,{filename:'hr-intelligence-suite.js'});
const summarize=context.window.HRIntelligenceSuite.summarizeSkills;
assert.equal(typeof summarize,'function');
const result=summarize({
 competencies:[{id:1,name:'Excel',active:true},{id:2,name:'Pháp luật lao động',active:true},{id:3,name:'Quản lý ca',active:true},{id:4,name:'Ẩn',active:false}],
 requirements:[
  {job_title:'Chuyên viên HR',competency_id:1,required_level:3},
  {job_title:'Chuyên viên HR',competency_id:2,required_level:2},
  {job_title:'Điều dưỡng',competency_id:1,required_level:4},
  {job_title:'Điều dưỡng',competency_id:3,required_level:2}
 ],
 assessments:[
  {user_id:'u1',competency_id:1,level:2,assessed_on:'2026-01-01'},
  {user_id:'u1',competency_id:2,level:3,assessed_on:'2026-01-02'},
  {user_id:'u2',competency_id:1,level:4,assessed_on:'2026-01-03'}
 ],
 enrollments:[
  {status:'completed'},{status:'completed'},{status:'failed'},{status:'in_progress'},{status:'withdrawn'}
 ]
},[{id:'u1',pos:'Chuyên viên HR'},{id:'u2',pos:'Điều dưỡng'}]);
assert.equal(result.competencies,3);
assert.equal(result.mappedRequirements,4);
assert.equal(result.required,4);
assert.equal(result.assessed,3);
assert.equal(result.below,1);
assert.equal(result.unassessed,1);
assert.equal(result.coverage,75);
assert.deepEqual(JSON.parse(JSON.stringify(result.training)),{total:4,completed:2,failed:1,ongoing:1,completion:50});
assert.equal(result.topGaps.length,3);
assert.ok(result.topGaps.some(x=>x.name==='Excel'&&x.gaps===1));
assert.ok(result.topGaps.some(x=>x.name==='Quản lý ca'&&x.missing===1));
assert.ok(!JSON.stringify(result).includes('u1'));
assert.ok(!JSON.stringify(result).includes('u2'));
assert.ok(!JSON.stringify(result).includes('evidence'));
const empty=summarize({},[]);
assert.equal(empty.coverage,null);
assert.equal(empty.training.completion,null);
console.log('HR Skills Intelligence tests passed: aggregate-only competency coverage, gaps, training outcomes and empty-state handling.');
