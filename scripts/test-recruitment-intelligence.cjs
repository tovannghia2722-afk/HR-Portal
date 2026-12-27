'use strict';
const fs=require('node:fs');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const source=fs.readFileSync('hr-intelligence-suite.js','utf8');
const context={window:{},document:{},Date,Math,Map,Set,Object,String,Number,Array,JSON,Promise,console};
vm.runInNewContext(source,context,{filename:'hr-intelligence-suite.js'});
const summarize=context.window.HRIntelligenceSuite.summarizeRecruitment;
assert.equal(typeof summarize,'function');
const result=summarize({
 requisitions:[
  {status:'open',headcount:5,filled_count:2,opened_on:'2026-11-01'},
  {status:'closed',headcount:2,filled_count:2,opened_on:'2026-10-01',closed_on:'2026-10-21'}
 ],
 candidates:[
  {id:1,stage:'rc_new',source:'Job board',created_at:'2026-10-01'},
  {id:2,stage:'rc_interview',source:'Job board',created_at:'2026-10-02'},
  {id:3,stage:'rc_onboard',source:'Referral',created_at:'2026-10-03'},
  {id:4,stage:'rc_reject',source:'Referral',created_at:'2026-10-04'}
 ],
 offers:[{candidate_id:3,status:'accepted',sent_at:'2026-10-10'},{candidate_id:4,status:'rejected',sent_at:'2026-10-11'}],
 interviews:[{candidate_id:2,status:'completed',scheduled_at:'2026-10-08'},{candidate_id:4,status:'no_show',scheduled_at:'2026-10-09'}],
 sources:[{cost:1000000,status:'posted',posting_confirmed:false}],
 scorecards:[],
 plans:[{gap:3}]
},'2026-12-28');
assert.equal(result.requisitions.open,1);
assert.equal(result.requisitions.vacancies,3);
assert.equal(result.requisitions.overdue,1);
assert.equal(result.timeToFill,20);
assert.equal(result.pipeline.rc_onboard,1);
assert.equal(result.offers.acceptance,50);
assert.equal(result.offers.timeToHire,7);
assert.equal(result.interviews.noShowRate,50);
assert.equal(result.interviews.missingScorecards,1);
assert.equal(result.costPerHire,1000000);
assert.equal(result.unconfirmedCampaigns,1);
assert.equal(result.planGap,3);
assert.equal(result.sourcePerformance.find(x=>x.source==='Referral').conversion,50);
assert.ok(!JSON.stringify(result).includes('"email"'));
assert.ok(!JSON.stringify(result).includes('"phone"'));
const empty=summarize({},'2026-12-28');
assert.equal(empty.timeToFill,null);
assert.equal(empty.offers.acceptance,null);
assert.equal(empty.interviews.noShowRate,null);
assert.equal(empty.sourcePerformance.length,0);
console.log('Recruitment Intelligence tests passed: aggregate funnel, source conversion, timing, SLA and empty-state handling.');
