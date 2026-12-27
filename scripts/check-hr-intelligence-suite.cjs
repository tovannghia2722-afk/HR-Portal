#!/usr/bin/env node
'use strict';
const fs=require('node:fs');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const html=fs.readFileSync('index.html','utf8');
const js=fs.readFileSync('hr-intelligence-suite.js','utf8');
new vm.Script(js,{filename:'hr-intelligence-suite.js'});
assert.match(html,/<meta name="hr-build" content="2026-12-26\.30">/);
assert.match(html,/window\.HR_BUILD=['"]2026-12-26\.30['"]/);
assert.match(html,/\["aiCommand","Trung tâm điều hành HR","HR command center"\]/);
assert.match(html,/addView\(["']aiCommand["']/);
assert.match(html,/src=["']\.\/hr-intelligence-suite\.js["']/);
for(const tab of ['taskcenter','command','workflow','quality','cases','documents','compliance','planning','skills','recruitment','compensation','organization','integrations','roadmap']){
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
assert.match(js,/taskcenter:taskCenter/);
assert.match(js,/employee_code/);
assert.match(js,/duplicateCode/);
assert.match(js,/missingDept/);

const bridgeTargets=['analytics','approvals','emp','integrationHub','onboarding','offboarding','ctFlow','dossierQuality','health','hrAudit','hxTicket','hxIncident','empDocs','docScan','archive','docReg','law','insurance','docPol','recPlan','departments','org','ldComp','training','performance','grades','salaryComponents','pay','empMaster'];
const taskCenterTargets=['tasklist','approvals','leave','ctFlow','dossierQuality'];
assert.match(js,/loadTaskCenterMetrics/);
assert.match(js,/loadTaskCenterWorkItems/);
assert.match(js,/loadTaskCenterDetails/);
assert.match(js,/taskCenterDetailsPanel/);
assert.match(js,/aiTaskDetailsRefresh/);
assert.match(js,/kind,requester,created_at/);
assert.match(js,/user_id,from_date,to_date,created_at/);
assert.match(js,/user_id,due_date,status/);
assert.match(js,/user_id,kind,created_at/);
assert.match(js,/const columns='id,title,project,assignee,status,priority,start_date,end_date,progress'/);
assert.match(js,/\.range\(start,start\+maxRows\)/);
assert.match(js,/taskSearchNormalize/);
assert.match(js,/aiTaskItemsMore/);
assert.match(js,/aiTaskDetailsMore/);
assert.match(js,/function filterTaskCenterItems/);
assert.match(js,/taskCenterItemPanel/);
assert.match(js,/aiTaskItemFilter/);
assert.match(js,/summarizeTaskCenter/);
assert.match(js,/select\('id',\{count:'exact',head:true\}\)/);
assert.match(js,/HR Smart Task Center/);
assert.match(js,/function summarizeRecruitment\\(data,today\\)/);\nassert.match(js,/function recruitment\\(\\)/);\nassert.match(js,/Time to Fill/);\nassert.match(js,/Hiệu quả nguồn tuyển/);\nassert.match(js,/Chỉ hiển thị số liệu tổng hợp/);\nassert.match(js,/function summarizeSkills\(data,people\)/);
assert.match(js,/function summarizeWorkforceScenario\(input\)/);
assert.match(js,/Tỷ lệ nghỉ dự kiến/);
assert.match(js,/Số người dự kiến tuyển mới/);
assert.match(js,/Tăng chi phí bình quân/);
assert.match(js,/Ngân sách năm/);
assert.match(js,/aiPlan:\(k,v\)=>\{const bounds=/);
assert.match(js,/Mức độ bao phủ đánh giá/);
assert.match(js,/khoảng cách năng lực/);
assert.match(js,/Chỉ hiển thị số liệu tổng hợp theo nhóm năng lực/);
assert.ok(js.includes('ldGap'));
assert.ok(js.includes('ldDash'));
assert.match(js,/aiTaskSla/);
assert.match(js,/aiTaskFilter/);

const handoffTargets=['ctFlow','docReg','empDocs','approvals','hrAudit','onboarding','emp','integrationHub','offboarding','pay','insurance','archive','training','analytics','salaryComponents'];
assert.match(js,/workflowHandoffs/);
assert.match(js,/workflowHandoffPanel/);
assert.match(js,/Bản đồ bàn giao đa phân hệ/);

const menu=html.match(/const GR=\[([\s\S]*?)\n\];/);
assert.ok(menu,'Management menu registry must exist');
for(const key of taskCenterTargets) assert.ok(menu[1].includes('["'+key+'"'),'Task Center route must exist in menu: '+key);
for(const key of handoffTargets) assert.ok(menu[1].includes('["'+key+'"'),'Workflow handoff route must exist in menu: '+key);
for(const key of bridgeTargets) assert.ok(menu[1].includes('["'+key+'"'),'Bridge target must exist in menu: '+key);

assert.doesNotMatch(js,/\.from\(['"][^'"]+['"]\)\.(insert|update|upsert|delete)\(/,'Suite must not write to Supabase in this phase');
assert.doesNotMatch(js,/(?:window\.)?(?:localStorage|sessionStorage)\s*\./,'Drafts must not persist sensitive case data in browser storage');
console.log('HR Intelligence Suite contract passed: navigation, 12 sections, build marker and read-only safety.');
