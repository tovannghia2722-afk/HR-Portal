#!/usr/bin/env node
'use strict';
const fs=require('node:fs');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const html=fs.readFileSync('index.html','utf8');
const js=fs.readFileSync('hr-intelligence-suite.js','utf8');
new vm.Script(js,{filename:'hr-intelligence-suite.js'});
assert.match(html,/<meta name="hr-build" content="2026-12-24\.17">/);
assert.match(html,/window\.HR_BUILD=['"]2026-12-24\.17['"]/);
assert.match(html,/\["aiCommand","Trung tâm điều hành HR","HR command center"\]/);
assert.match(html,/addView\(["']aiCommand["']/);
assert.match(html,/src=["']\.\/hr-intelligence-suite\.js["']/);
for(const tab of ['command','workflow','quality','cases','documents','compliance','planning','skills','compensation','organization','integrations','roadmap']){
  assert.match(js,new RegExp("['\"]"+tab+"['\"]"),'Missing suite section: '+tab);
}
assert.match(js,/window\.HRIntelligenceSuite/);
assert.match(js,/aiCaseAdd/);
assert.match(js,/aiWorkflowDraft/);
assert.match(js,/aiWorkflowSave/);
assert.match(js,/aiWorkflowExport/);

assert.match(js,/aiWorkflowImport/);
assert.match(js,/new TextEncoder\(\)\.encode\(raw\)\.byteLength/);
assert.match(js,/payload\.schema_version!==1/);
assert.match(js,/payload\.execution_enabled!==false/);
assert.match(js,/w\.steps\.length>50/);
assert.match(js,/s\.trim\(\)\.length>160/);
assert.match(js,/WORKFLOW_IMPORT_TRIGGERS/);
assert.match(js,/WORKFLOW_IMPORT_OWNERS/);
assert.match(js,/titleKey/);
assert.match(js,/length>=100/);

assert.match(js,/ai-wf-new-step/);
assert.match(js,/execution_enabled:false/);
assert.match(js,/aiWorkflowAddStep/);
assert.match(js,/aiWorkflowRemoveStep/);
assert.match(js,/aiWorkflowMoveStep/);
assert.match(js,/aiWorkflowDuplicate/);
assert.match(js,/aiWorkflowDelete/);
assert.match(js,/aiWorkflowValidate/);
assert.match(js,/Kết quả kiểm tra bản nháp/);
assert.match(js,/Có bước trùng nội dung/);
assert.doesNotMatch(js,/ai-wf-steps/,'Saving a workflow must preserve its managed step list');
assert.match(js,/Mỗi quy trình tối đa 50 bước/);
assert.match(js,/d\.steps\.length>50/);
assert.match(js,/d\.steps\.some\(x=>!String\(x\)\.trim\(\)\|\|String\(x\)\.length>160\)/);
assert.match(js,/Tên quy trình đã được sử dụng/);

assert.match(js,/aiPlan/);
assert.match(js,/const bridges=\{/);
assert.match(js,/employee_code/);
assert.match(js,/duplicateCode/);
assert.match(js,/missingDept/);

const bridgeTargets=['analytics','approvals','emp','integrationHub','onboarding','offboarding','ctFlow','dossierQuality','health','hrAudit','hxTicket','hxIncident','empDocs','docScan','archive','docReg','law','insurance','docPol','recPlan','departments','org','ldComp','training','performance','grades','salaryComponents','pay','empMaster'];
const handoffTargets=['ctFlow','docReg','empDocs','approvals','hrAudit','onboarding','emp','integrationHub','offboarding','pay','insurance','archive','training','analytics','salaryComponents'];
assert.match(js,/workflowHandoffs/);
assert.match(js,/workflowHandoffPanel/);
assert.match(js,/Bản đồ bàn giao đa phân hệ/);

const menu=html.match(/const GR=\[([\s\S]*?)\n\];/);
assert.ok(menu,'Management menu registry must exist');
for(const key of handoffTargets) assert.ok(menu[1].includes('["'+key+'"'),'Workflow handoff route must exist in menu: '+key);
for(const key of bridgeTargets) assert.ok(menu[1].includes('["'+key+'"'),'Bridge target must exist in menu: '+key);

assert.doesNotMatch(js,/\.from\(['"][^'"]+['"]\)\.(insert|update|upsert|delete)\(/,'Suite must not write to Supabase in phase 1');
assert.doesNotMatch(js,/(?:window\.)?(?:localStorage|sessionStorage)\s*\./,'Drafts must not persist sensitive case data in browser storage');
console.log('HR Intelligence Suite contract passed: navigation, 12 sections, build marker and read-only safety.');


assert.match(js,/\['tasks','Việc cần làm','Task Center'/);
assert.match(js,/tasks:taskCenter/);
assert.match(js,/function collectSmartTasks/);
assert.match(js,/function smartTaskSummary/);
assert.match(js,/aiTaskAdd/);
assert.match(js,/aiTaskComplete/);
assert.match(js,/aiTaskAssign/);
assert.match(js,/aiTaskExport/);
assert.match(js,/Không ghi database hoặc thay đổi quyền/);
const taskRoutes=['leave','ct','emp','empDocs','onboarding','offboarding','tk','attAdjust','shiftSwaps','insurance','interviews'];
for(const key of taskRoutes) assert.ok(menu[1].includes('["'+key+'"'),'Smart Task Center route must exist: '+key);
