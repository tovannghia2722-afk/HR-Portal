#!/usr/bin/env node
'use strict';
const fs=require('node:fs');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const source=fs.readFileSync('hr-intelligence-suite.js','utf8');
function harness(raw){
  const input={value:raw};
  const alerts=[];
  let draws=0;
  const window={hx:{}};
  const document={getElementById:id=>id==='ai-wf-import-json'?input:null};
  const context={window,document,alert:message=>alerts.push(String(message)),draw:()=>{draws++},TextEncoder,Date,Math,console,setTimeout:()=>0};
  vm.runInNewContext(source,context,{filename:'hr-intelligence-suite.js'});
  return {window,input,alerts,get draws(){return draws}};
}
function payload(overrides={}){
  const workflow={id:'exported-id',title:'Kiểm tra hợp đồng',trigger:'Hàng ngày',owner:'HR',sla:2,steps:['Tiếp nhận yêu cầu','HR kiểm tra hồ sơ']};
  return JSON.stringify({schema_version:1,workflow:{...workflow,...overrides},exported_at:'2026-12-24T00:00:00.000Z',execution_enabled:false});
}
function rejected(raw,expected,seed=false){
  const h=harness(raw);
  if(seed)h.window.hx.aiWorkflowDraft('contract');
  const before=h.draws;
  h.window.hx.aiWorkflowImport();
  assert.ok(h.alerts.length,'Expected an import feedback message');
  assert.ok(h.alerts[0].includes(expected),h.alerts[0]+' did not include '+expected);
  assert.equal(h.draws,before,'Rejected imports must not redraw or mutate the workflow draft list');
}
{
  const h=harness(payload());
  h.window.hx.aiWorkflowImport();
  assert.equal(h.draws,1,'A valid workflow is added once');
  assert.ok(h.alerts[0].includes('Đã nhập bản nháp'),'Valid workflow import should succeed');
  h.input.value=payload();
  h.window.hx.aiWorkflowImport();
  assert.ok(h.alerts[1].includes('đã tồn tại'),'Duplicate draft names must be rejected');
  assert.equal(h.draws,1,'Duplicate imports must not mutate the draft list');
}
rejected('{bad json','JSON không hợp lệ');
rejected(payload().replace('"schema_version":1','"schema_version":2'),'Sai phiên bản');
rejected(payload().replace('"execution_enabled":false','"execution_enabled":true'),'cờ thực thi');
rejected(payload({trigger:'Unknown'}),'Điều kiện kích hoạt');
rejected(payload({owner:'SuperAdmin'}),'Vai trò phụ trách');
rejected(payload({sla:'2'}),'SLA phải');
rejected(payload({steps:[]}),'từ 1 đến 50 bước');
rejected(payload({steps:Array.from({length:51},(_,i)=>'Bước '+i)}),'từ 1 đến 50 bước');
rejected(payload({steps:['x'.repeat(161)]}),'160 ký tự');
rejected(payload({steps:['  ']}),'160 ký tự');
rejected(payload({extra:'not-allowed'}),'trường không được hỗ trợ');
rejected(JSON.stringify({schema_version:1,workflow:{title:'x'},execution_enabled:false})+' '.repeat(65537),'64 KB');
const unicode='ế'.repeat(33000);
rejected(JSON.stringify({schema_version:1,workflow:{title:'x'},execution_enabled:false,exported_at:unicode}),'64 KB');
rejected(payload({title:'Nhắc hợp đồng sắp hết hạn'}),'đã tồn tại',true);
console.log('Workflow JSON import tests passed: valid import, duplicate protection, schema/flag, type/range/size checks and no mutation on rejection.');
