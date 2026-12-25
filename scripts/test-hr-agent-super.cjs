#!/usr/bin/env node
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const src=fs.readFileSync('hr-agent-super.js','utf8');
const base=fs.readFileSync('hr-agent.js','utf8');
new vm.Script(src,{filename:'hr-agent-super.js'});
assert.match(base,/resolveSkill:\(raw,exclude\)/);
assert.match(base,/runSkill:\(id,raw\)/);
assert.match(base,/s\.priority===true/);
assert.doesNotMatch(src,/\b(fetch|XMLHttpRequest|WebSocket)\s*\(/);
assert.doesNotMatch(src,/sk-[A-Za-z0-9]{20,}/);

const normalize=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[đĐ]/g,'d').toLowerCase().replace(/\s+/g,' ').trim();
const definitions=[
 {id:'report',label:'Báo cáo nhân sự',role:'hr',m:q=>/bao cao nhan su|headcount/.test(q)},
 {id:'legal-library-search',label:'Tra cứu pháp luật HR',role:'all',m:q=>/(luat|nghi dinh|thong tu|dieu \d+|bhxh|bhyt|bhtn|tncn)/.test(q)},
 {id:'overtime-preview',label:'Ước tính OT',role:'all',m:q=>/(tinh|uoc tinh).{0,30}(ot|tang ca)|(ot|tang ca).{0,30}(gio|luong)/.test(q)},
 {id:'leave-new',label:'Tạo đơn nghỉ phép',role:'all',m:q=>/(xin|tao|gui).{0,20}(nghi|phep|leave)/.test(q)},
 {id:'approve',label:'Duyệt đơn',role:'manager',m:q=>/cho duyet|can duyet|duyet don|pending approval/.test(q),authorized:false},
 {id:'holiday-2027-preview',label:'Ngày nghỉ lễ 2027',role:'all',m:q=>/(ngay nghi|nghi le|holiday).{0,20}2027/.test(q)}
];
const executed=[],manual=[],writes=[];
const registrations=[];
const api={
 registerSkill(s){registrations.push(s)},
 catalog(){return definitions.filter(x=>x.authorized!==false).map(x=>({id:x.id,label:x.label,description:'test',role:x.role}))},
 resolveSkill(raw,exclude){
  const q=normalize(raw),skip=new Set(Array.isArray(exclude)?exclude:[exclude].filter(Boolean));
  const hit=definitions.find(x=>!skip.has(x.id)&&x.m(q));
  return hit?{id:hit.id,label:hit.label,role:hit.role,authorized:hit.authorized!==false}:null;
 },
 async runSkill(id,raw){
  executed.push({id,raw});
  if(id==='report')return {text:'Đang làm việc: 124',rows:[['Đang làm việc',124]],buttons:[{label:'Mở Dashboard',run(){}}]};
  if(id==='legal-library-search')return {text:'Điều 28: đăng ký BHXH trong 30 ngày'};
  if(id==='overtime-preview')return {text:'Tiền OT ước tính: 681.818 ₫'};
  if(id==='holiday-2027-preview')return {text:'27/07 và 24/11/2027'};
  writes.push(id);
  return {text:'unexpected'};
 },
 ask(q){manual.push(q)}
};
const window={hxAgent:api};
vm.runInNewContext(src,{window,LANG:'vi',Promise,Set,String,Number,Array,Object,RegExp,Math,Error,Date});
const skill=registrations.find(x=>x.id==='super-agent-orchestrate');
assert.ok(skill,'super-agent skill must register');
assert.equal(skill.priority,true);
assert.equal(skill.m('tra cuu dieu 28 luat bhxh nam 2027 va tinh ot 4 gio tren luong 20000000'),true);

(async()=>{
 const compound='Tra cứu Điều 28 Luật BHXH năm 2027 và tính OT 4 giờ ngày thường trên lương 20.000.000 đồng';
 const result=await skill.run(normalize(compound),compound);
 assert.equal(result.rows[0][1],2);
 assert.equal(executed.length,2);
 assert.deepEqual(executed.map(x=>x.id),['legal-library-search','overtime-preview']);
 assert.equal(writes.length,0);
 assert.ok(result.items.some(x=>/Điều 28/.test(x.text)));
 assert.ok(result.items.some(x=>/681\.818/.test(x.text)));

 executed.length=0;
 const mixed='Báo cáo nhân sự và xin nghỉ ngày mai';
 const mixedResult=await skill.run(normalize(mixed),mixed);
 assert.equal(executed.length,1,'only the allowlisted aggregate report should run automatically');
 assert.equal(executed[0].id,'report');
 assert.equal(mixedResult.rows[1][1],1);
 const guarded=mixedResult.items.find(x=>/Tạo đơn nghỉ phép/.test(x.text));
 assert.ok(guarded&&guarded.buttons&&guarded.buttons.length===1,'write workflow must be a separate action');
 guarded.buttons[0].run();
 assert.deepEqual(manual,['xin nghi ngay mai']);

 executed.length=0;manual.length=0;
 const denied='Báo cáo nhân sự và đơn đang chờ duyệt';
 const deniedResult=await skill.run(normalize(denied),denied);
 assert.equal(executed.length,1);
 assert.equal(executed[0].id,'report');
 assert.equal(deniedResult.rows[2][1],1);
 assert.ok(deniedResult.items.some(x=>/không có quyền|not authorized/i.test(x.text)));

 const capabilities=await skill.run('super agent co the lam gi','super agent co the lam gi');
 assert.ok(/điều phối|orchestrates/i.test(capabilities.text));
 assert.ok(capabilities.rows.some(x=>x[0]==='Kỹ năng đang khả dụng'));

 const long='Báo cáo nhân sự; tra cứu Điều 28 Luật BHXH; tính OT 4 giờ ngày thường; ngày nghỉ lễ 2027; tra cứu Luật BHXH; xem thêm headcount';
 const longResult=await skill.run(normalize(long),long);
 assert.equal(longResult.items.length,5,'one request must be capped at five planned steps');
 assert.ok(longResult.buttons.some(x=>/tiếp phần còn lại/i.test(x.label)));
 assert.equal(writes.length,0);
 console.log('HR Super Agent tests passed: compound decomposition, safe read-only execution, mixed approval gating, role enforcement, capability discovery and five-step cap.');
})().catch(error=>{console.error(error);process.exitCode=1});
