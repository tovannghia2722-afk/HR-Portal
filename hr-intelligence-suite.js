(function(){
'use strict';
const state={tab:'command',cases:[],caseCenter:{loading:false,loaded:false,error:null,items:[],filter:'all',search:''},workflowDrafts:[],activeWorkflowId:null,workflowPreview:null,planning:{headcount:100,cost:12000000,growth:5},taskCenter:{loading:false,loaded:false,metrics:null,filter:'all',slaApprovals:2,updatedAt:null,items:[],itemsOk:false,itemsLoading:false,itemFilter:'all',details:null,detailsLoading:false,detailsLoaded:false,itemsOffset:0,itemsHasMore:false,itemsLoadingMore:false,itemSearch:''}};
const $=id=>document.getElementById(id), esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const arr=x=>Array.isArray(x)?x:[];
const countProfiles=()=>{try{return typeof P!=='undefined'&&Array.isArray(P)?P.length:null}catch(_){return null}};
const pending=()=>{try{return typeof L!=='undefined'&&Array.isArray(L)?L.filter(x=>x&&x.status==='Cho').length:null}catch(_){return null}};
const tabs=[['taskcenter','Việc cần làm','Task Center','ti-clipboard-check'],['command','Điều hành','Command','ti-dashboard'],['workflow','Tự động hóa','Automation','ti-route'],['quality','Chất lượng dữ liệu','Data quality','ti-shield-check'],['cases','Vụ việc HR','HR cases','ti-inbox'],['documents','Tài liệu','Documents','ti-file-search'],['compliance','Tuân thủ','Compliance','ti-scale'],['planning','Hoạch định','Workforce','ti-chart-bar'],['skills','Năng lực','Skills','ti-brain'],['recruitment','Tuyển dụng','Recruitment','ti-user-search'],['compensation','Lương & phúc lợi','Compensation','ti-wallet'],['organization','Tổ chức','Organization','ti-sitemap'],['integrations','Kết nối','Integrations','ti-plug-connected'],['roadmap','Lộ trình','Roadmap','ti-map-2']];
const flows=[['contract','Nhắc hợp đồng sắp hết hạn','Rà soát hạn hợp đồng; HR xác nhận trước khi gửi thông báo.','Hàng ngày'],['onboard','Tiếp nhận nhân viên mới','Checklist hồ sơ, tài khoản, thiết bị và hội nhập.','Khi có nhân viên mới'],['offboard','Quy trình nghỉ việc','Checklist bàn giao, tài sản, chốt công/lương và lưu hồ sơ.','Khi có yêu cầu nghỉ việc'],['credential','Nhắc chứng chỉ/giấy phép','Theo dõi ngày hiệu lực và người phụ trách xác minh.','Hàng tuần'],['payroll','Kiểm tra trước khi chốt lương','Checklist công, phụ cấp, khấu trừ, BHXH, PIT và phê duyệt.','Trước kỳ chốt lương']];

const workflowHandoffs=[
 {id:'contract',title:'Vòng đời hợp đồng',description:'Từ rà soát thời hạn đến phê duyệt, hồ sơ và nhật ký.',routes:[['ctFlow','Vòng đời hợp đồng'],['docReg','Sổ hợp đồng'],['empDocs','Hồ sơ nhân sự'],['approvals','Phê duyệt'],['hrAudit','Nhật ký HR']]},
 {id:'onboard',title:'Tiếp nhận nhân sự',description:'Bàn giao tuyển dụng, tiếp nhận, hồ sơ và yêu cầu liên quan.',routes:[['onboarding','Checklist nhận việc'],['emp','Danh sách nhân sự'],['empDocs','Hồ sơ nhân sự'],['approvals','Phê duyệt'],['integrationHub','Trung tâm kết nối']]},
 {id:'offboard',title:'Nghỉ việc & bàn giao',description:'Kết nối nghỉ việc với lương, BHXH, lưu trữ và kiểm soát.',routes:[['offboarding','Quy trình nghỉ việc'],['approvals','Phê duyệt'],['pay','Bảng lương'],['insurance','BHXH'],['archive','Lưu trữ hồ sơ'],['hrAudit','Nhật ký HR']]},
 {id:'credential',title:'Chứng chỉ & giấy phép',description:'Theo dõi hồ sơ, đào tạo, phê duyệt và dấu vết kiểm tra.',routes:[['empDocs','Hồ sơ nhân sự'],['training','Đào tạo'],['approvals','Phê duyệt'],['hrAudit','Nhật ký HR']]},
 {id:'payroll',title:'Kiểm tra trước kỳ lương',description:'Rà soát dữ liệu liên quan trước khi chuyển sang quy trình chốt lương hiện có.',routes:[['analytics','Dashboard'],['pay','Bảng lương'],['salaryComponents','Cấu trúc lương'],['insurance','BHXH'],['approvals','Phê duyệt']]}
];
function workflowHandoffPanel(){
 const cards=workflowHandoffs.map(w=>panel(esc(w.title),'<p>'+esc(w.description)+'</p><div class="hr-intel-actions">'+w.routes.map(r=>'<button class="hr-intel-btn" onclick="go(&quot;'+r[0]+'&quot;)">'+esc(r[1])+'</button>').join('')+'</div>')).join('');
 return panel('Bản đồ bàn giao đa phân hệ','<p>Mỗi nút mở màn hình nghiệp vụ hiện có. Đây là liên kết điều hướng có kiểm soát, không phải đồng bộ dữ liệu hoặc tự chạy tác vụ.</p><div class="hr-intel-grid" style="grid-template-columns:repeat(auto-fit,minmax(235px,1fr))">'+cards+'</div>');
}


const WORKFLOW_IMPORT_TRIGGERS=['Khi phát sinh yêu cầu','Hàng ngày','Hàng tuần','Hàng tháng','Trước kỳ chốt lương'];
const WORKFLOW_IMPORT_OWNERS=['HR','Manager','IT','Finance'];
function parseWorkflowImport(raw,drafts){
 if(typeof raw!=='string'||!raw.trim())return {ok:false,error:'Dán nội dung JSON trước khi nhập.'};
 let byteLength;
 try{byteLength=new TextEncoder().encode(raw).byteLength}catch(_){return {ok:false,error:'Không thể kiểm tra kích thước JSON trong trình duyệt này.'}}
 if(byteLength>65536)return {ok:false,error:'JSON vượt giới hạn 64 KB.'};
 let payload;
 try{payload=JSON.parse(raw)}catch(_){return {ok:false,error:'JSON không hợp lệ. Vui lòng kiểm tra cú pháp.'}}
 if(!payload||typeof payload!=='object'||Array.isArray(payload))return {ok:false,error:'Nội dung JSON phải là một object.'};
 const topKeys=new Set(['schema_version','workflow','exported_at','execution_enabled']);
 if(Object.keys(payload).some(k=>!topKeys.has(k)))return {ok:false,error:'JSON chứa trường ngoài định dạng Workflow v1.'};
 if(payload.schema_version!==1||payload.execution_enabled!==false)return {ok:false,error:'Sai phiên bản hoặc bản thiết kế có cờ thực thi. Chỉ chấp nhận Workflow schema v1 chưa kích hoạt.'};
 if(payload.exported_at!==undefined&&(typeof payload.exported_at!=='string'||!Number.isFinite(Date.parse(payload.exported_at))))return {ok:false,error:'Thời điểm xuất JSON không hợp lệ.'};
 const w=payload.workflow;
 if(!w||typeof w!=='object'||Array.isArray(w))return {ok:false,error:'Không tìm thấy object workflow trong JSON.'};
 const workflowKeys=new Set(['id','title','trigger','owner','sla','steps']);
 if(Object.keys(w).some(k=>!workflowKeys.has(k)))return {ok:false,error:'Workflow chứa trường không được hỗ trợ.'};
 const title=typeof w.title==='string'?w.title.trim():'';
 const trigger=typeof w.trigger==='string'?w.trigger:'';
 const owner=typeof w.owner==='string'?w.owner:'';
 const sla=w.sla;
 if(!title||title.length>100)return {ok:false,error:'Tên quy trình phải có từ 1 đến 100 ký tự.'};
 if(!WORKFLOW_IMPORT_TRIGGERS.includes(trigger))return {ok:false,error:'Điều kiện kích hoạt không nằm trong danh mục được hỗ trợ.'};
 if(!WORKFLOW_IMPORT_OWNERS.includes(owner))return {ok:false,error:'Vai trò phụ trách không hợp lệ.'};
 if(typeof sla!=='number'||!Number.isInteger(sla)||sla<1||sla>365)return {ok:false,error:'SLA phải là số nguyên từ 1 đến 365 ngày.'};
 if(!Array.isArray(w.steps)||w.steps.length<1||w.steps.length>50)return {ok:false,error:'Quy trình phải có từ 1 đến 50 bước.'};
 if(w.steps.some(s=>typeof s!=='string'||!s.trim()||s.trim().length>160))return {ok:false,error:'Mỗi bước phải là văn bản không rỗng và không vượt quá 160 ký tự.'};
 const titleKey=title.normalize('NFKC').toLocaleLowerCase();
 if((drafts||[]).some(d=>String(d&&d.title||'').trim().normalize('NFKC').toLocaleLowerCase()===titleKey))return {ok:false,error:'Tên quy trình đã tồn tại trong danh sách bản nháp. Hãy đổi tên file nguồn rồi xuất lại.'};
 if((drafts||[]).length>=100)return {ok:false,error:'Đã đạt giới hạn 100 bản nháp trong phiên. Hãy xóa bản nháp không còn dùng.'};
 const used=new Set((drafts||[]).map(d=>String(d&&d.id||'')));
 let id='import-'+(typeof crypto!=='undefined'&&crypto&&typeof crypto.randomUUID==='function'?crypto.randomUUID():Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,12));
 let suffix=1,base=id;
 while(used.has(id))id=base+'-'+suffix++;
 return {ok:true,draft:{id,title,trigger,owner,sla,steps:w.steps.map(s=>s.trim())}};
}

const road=[['AI HR Command Center','Đang hoạt động','KPI tổng hợp, ưu tiên xử lý, truy cập nhanh.'],['Workflow Automation','Mẫu quy trình','Bản nháp, chưa tự chạy tác vụ máy chủ.'],['Data Quality Guardian','Kiểm tra cục bộ','Đếm lỗi định danh, không xuất dữ liệu cá nhân.'],['HR Case Management','Đã liên kết','Dùng chung hàng đợi hxTicket và RLS hiện có.'],['Document Intelligence','Checklist','OCR cần dịch vụ được cấp quyền.'],['Compliance Radar','Checklist','Cần HR xác minh văn bản và phạm vi áp dụng.'],['Workforce Planning','Mô phỏng','Định biên và ngân sách giả định.'],['Skills Intelligence','Khung năng lực','Chưa chấm điểm hồ sơ cá nhân.'],['Compensation Intelligence','Mô phỏng','Không đọc phiếu lương hoặc thay công thức.'],['Organization Intelligence','Khung thiết kế','Không sửa sơ đồ tổ chức thật.'],['Integration Marketplace','Nền tảng có sẵn','Mở Universal Integration Hub.']];
function css(){if(document.getElementById('hr-intel-style'))return;const s=document.createElement('style');s.id='hr-intel-style';s.textContent='.hr-intel{display:grid;gap:15px;color:var(--tx)}.hr-intel-hero{position:relative;overflow:hidden;border-radius:20px;padding:22px;background:linear-gradient(120deg,#0759b7,#147fe8 65%,#5b73df);color:#fff}.hr-intel-hero h2{color:#fff!important;border:0;padding:0;margin:0 0 8px;font-size:22px}.hr-intel-hero h2:before{display:none}.hr-intel-hero p{margin:0;color:#e9f3ff;font-size:12px;max-width:750px}.hr-intel-tabs{display:flex;gap:7px;overflow:auto;padding:2px 0 8px}.hr-intel-tab{white-space:nowrap;border:1px solid var(--bd);background:var(--cd-solid);color:var(--mu);border-radius:99px;padding:8px 12px;font-size:11px}.hr-intel-tab.active{background:var(--ac-soft);border-color:#1479e855;color:var(--ac);font-weight:700}.hr-intel-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}.hr-intel-kpi,.hr-intel-panel{background:var(--cd-solid);border:1px solid var(--bd);border-radius:15px;padding:15px;min-width:0}.hr-intel-kpi span{display:block;color:var(--mu);font-size:11px;font-weight:600}.hr-intel-kpi b{display:block;font-size:24px;margin:7px 0 3px}.hr-intel-kpi small,.hr-intel-row small,.hr-intel-panel p{color:var(--mu);font-size:11px}.hr-intel-panel h3{font-size:14px;margin:0 0 10px}.hr-intel-row{display:flex;justify-content:space-between;gap:10px;padding:10px 0;border-bottom:1px solid var(--bd)}.hr-intel-row:last-child{border:0}.hr-intel-row b{font-size:11px}.hr-intel-row small{display:block;margin-top:3px;line-height:1.45}.hr-intel-pill{white-space:nowrap;border-radius:99px;background:var(--ac-soft);color:var(--ac);font-size:11px;font-weight:700;padding:4px 8px;height:max-content}.hr-intel-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}.hr-intel-btn{border:1px solid var(--bd-strong);border-radius:9px;background:var(--cd-solid);padding:8px 11px;font-size:11px}.hr-intel-btn.primary{background:var(--ac);color:#fff;border-color:var(--ac)}.hr-intel-form{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:12px 0}.hr-intel-form label{display:grid;gap:5px;color:var(--mu);font-size:11px}.hr-intel-form input,.hr-intel-form select,.hr-intel-form textarea{width:100%;font-size:12px}.hr-intel-note{border-left:3px solid #d99a2b;background:rgba(217,154,43,.08);padding:10px 12px;border-radius:8px;color:var(--mu);font-size:11px;line-height:1.5}.hr-intel-table{width:100%;border-collapse:collapse}.hr-intel-table th,.hr-intel-table td{padding:9px;border-bottom:1px solid var(--bd);font-size:11px;text-align:left;white-space:normal}.hr-intel-table th{background:var(--ac-soft)!important;color:var(--tx)!important;text-transform:none}@media(max-width:800px){.hr-intel-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.hr-intel-form{grid-template-columns:1fr 1fr}}@media(max-width:480px){.hr-intel-grid{gap:7px}.hr-intel-kpi{padding:10px}.hr-intel-kpi b{font-size:20px}.hr-intel-form{grid-template-columns:1fr}.hr-intel-panel{padding:13px}}';document.head.appendChild(s)}
const panel=(title,body,extra='')=>'<div class="hr-intel-panel"><h3>'+title+'</h3>'+body+extra+'</div>';
const row=(title,desc,pill='')=>'<div class="hr-intel-row"><div><b>'+esc(title)+'</b><small>'+esc(desc)+'</small></div>'+(pill?'<span class="hr-intel-pill">'+esc(pill)+'</span>':'')+'</div>';
function command(){const n=countProfiles(),a=pending();return '<div class="hr-intel-grid"><div class="hr-intel-kpi"><span>Nhân sự đã nạp</span><b>'+(n==null?'—':n.toLocaleString('vi-VN'))+'</b><small>Chỉ số tổng hợp trong phiên</small></div><div class="hr-intel-kpi"><span>Yêu cầu đang chờ</span><b>'+(a==null?'—':a.toLocaleString('vi-VN'))+'</b><small>Trạng thái chờ trong danh sách hiện có</small></div><div class="hr-intel-kpi"><span>Yêu cầu hỗ trợ đã nạp</span><b>'+(state.caseCenter.loaded?state.caseCenter.items.length:'—')+'</b><small>Đọc theo quyền RLS hiện có</small></div><div class="hr-intel-kpi"><span>Mẫu quy trình</span><b>'+flows.length+'</b><small>Chưa kích hoạt tự động</small></div></div><div class="hr-intel-grid" style="grid-template-columns:repeat(auto-fit,minmax(250px,1fr))">'+panel('Ưu tiên xử lý',row('Rà soát yêu cầu chờ','Mở hàng đợi phê duyệt, xác minh người duyệt và hạn xử lý.','HR xác nhận')+row('Kiểm tra dữ liệu nền','Chạy kiểm tra tổng hợp, không xuất hồ sơ cá nhân.','Read-only')+row('Rà soát quy trình','Hợp đồng, onboarding, offboarding và chứng chỉ.','Checklist'))+panel('Truy cập nhanh',row('Phê duyệt nhiều cấp','Mở màn hình hiện có.','Liên kết')+row('Danh sách nhân sự','Mở danh sách hiện có.','Liên kết')+row('Trung tâm kết nối','Quản lý connector và nhập/xuất preview.','Liên kết'),'<div class="hr-intel-actions"><button class="hr-intel-btn" onclick="go(\'approvals\')">Phê duyệt</button><button class="hr-intel-btn" onclick="go(\'emp\')">Nhân sự</button><button class="hr-intel-btn primary" onclick="go(\'integrationHub\')">Kết nối</button></div>')+'</div><div class="hr-intel-note">Chỉ số phản ánh dữ liệu ứng dụng đã nạp trong phiên. Không tự ra quyết định nhân sự, lương hoặc pháp lý.</div>'}
function workflow(){const cards=flows.map((w,i)=>panel(esc(w[1]),'<p>'+esc(w[2])+'</p>'+row('Kích hoạt',w[3],'Mẫu')+row('Kiểm soát','Mọi bước nhạy cảm cần HR xác nhận.','Human-in-loop'),'<div class="hr-intel-actions"><button class="hr-intel-btn primary" onclick="hx.aiWorkflowDraftIndex('+i+')">Tạo bản nháp</button></div>')).join('');const active=state.workflowDrafts.find(w=>w.id===state.activeWorkflowId);const draftList=state.workflowDrafts.length?state.workflowDrafts.map((w,i)=>'<div class="hr-intel-row"><div><b>'+esc(w.title)+'</b><small>'+esc(w.trigger)+' · '+esc(w.owner)+' · SLA '+w.sla+' ngày · '+w.steps.length+' bước</small></div><div class="hr-intel-actions"><button class="hr-intel-btn" onclick="hx.aiWorkflowEditIndex('+i+')">Sửa</button><button class="hr-intel-btn" onclick="hx.aiWorkflowDuplicateIndex('+i+')">Nhân bản</button><button class="hr-intel-btn" onclick="hx.aiWorkflowDeleteIndex('+i+')">Xóa</button></div></div>').join(''):'<p>Chưa tạo bản nháp.</p>';const steps=active?active.steps.map((s,i)=>'<div class="hr-intel-row"><div><b>'+String(i+1)+'. '+esc(s)+'</b></div><div class="hr-intel-actions"><button class="hr-intel-btn" '+(i===0?'disabled':'')+' onclick="hx.aiWorkflowMoveStep('+i+',-1)">↑</button><button class="hr-intel-btn" '+(i===active.steps.length-1?'disabled':'')+' onclick="hx.aiWorkflowMoveStep('+i+',1)">↓</button><button class="hr-intel-btn" onclick="hx.aiWorkflowRemoveStep('+i+')">Xóa</button></div></div>').join(''):'';const editor=active?panel('Thiết kế quy trình – '+esc(active.title),'<div class="hr-intel-form"><label>Tên quy trình<input id="ai-wf-title" maxlength="100" value="'+esc(active.title)+'"></label><label>Kích hoạt<select id="ai-wf-trigger">'+['Khi phát sinh yêu cầu','Hàng ngày','Hàng tuần','Hàng tháng','Trước kỳ chốt lương'].map(x=>'<option '+(active.trigger===x?'selected':'')+'>'+x+'</option>').join('')+'</select></label><label>Chủ sở hữu<select id="ai-wf-owner">'+['HR','Manager','IT','Finance'].map(x=>'<option '+(active.owner===x?'selected':'')+'>'+x+'</option>').join('')+'</select></label><label>SLA (ngày)<input id="ai-wf-sla" type="number" min="1" max="365" value="'+active.sla+'"></label></div><h4>Các bước xử lý ('+active.steps.length+'/50)</h4>'+(steps||'<p>Chưa có bước xử lý.</p>')+'<div class="hr-intel-actions"><input id="ai-wf-new-step" maxlength="160" placeholder="Nhập bước xử lý mới"><button class="hr-intel-btn" onclick="hx.aiWorkflowAddStep()">Thêm bước</button></div><div class="hr-intel-actions"><button class="hr-intel-btn primary" onclick="hx.aiWorkflowSave()">Lưu bản nháp</button><button class="hr-intel-btn" onclick="hx.aiWorkflowValidate()">Kiểm tra & xem trước</button><button class="hr-intel-btn" onclick="hx.aiWorkflowExport()">Xuất JSON</button><button class="hr-intel-btn" onclick="hx.aiWorkflowClose()">Đóng trình thiết kế</button></div>'):'<div class="hr-intel-note">Chọn “Tạo bản nháp” để cấu hình trigger, chủ sở hữu, SLA và thứ tự từng bước. Có thể nhân bản hoặc xóa bản nháp.</div>';const importer=panel('Nhập bản thiết kế JSON','<p>Dán JSON đã xuất từ HR Portal. Chỉ nhập bản nháp đã kiểm tra; không kích hoạt quy trình hoặc ghi dữ liệu nghiệp vụ.</p><textarea id="ai-wf-import-json" rows="6" maxlength="65536" aria-label="JSON workflow import" placeholder="Dán nội dung JSON schema v1 tại đây"></textarea><div class="hr-intel-actions"><button class="hr-intel-btn primary" onclick="hx.aiWorkflowImport()">Kiểm tra và nhập bản nháp</button></div><p>Giới hạn 64 KB theo kích thước UTF-8; 1–50 bước, tối đa 160 ký tự mỗi bước. Tên bản nháp phải chưa tồn tại.</p>');return '<div class="hr-intel-grid" style="grid-template-columns:repeat(auto-fit,minmax(245px,1fr))">'+cards+'</div>'+workflowHandoffPanel()+panel('Bản nháp trong phiên ('+state.workflowDrafts.length+')',draftList)+editor+importer+(state.workflowPreview&&state.workflowPreview.id===state.activeWorkflowId?panel('Kết quả kiểm tra bản nháp','<div class="hr-intel-grid"><div class="hr-intel-kpi"><span>Trạng thái</span><b>'+(state.workflowPreview.errors.length?'Cần sửa':'Hợp lệ')+'</b><small>'+state.workflowPreview.errors.length+' lỗi · '+state.workflowPreview.warnings.length+' lưu ý</small></div><div class="hr-intel-kpi"><span>SLA</span><b>'+state.workflowPreview.sla+'</b><small>Ngày</small></div></div>'+(state.workflowPreview.errors.map(x=>row(x,'Không thể thông qua kiểm tra','Lỗi')).join('')||'<div class="hr-intel-note">Cấu trúc cơ bản hợp lệ; vẫn cần HR rà soát quyền và điều kiện vận hành.</div>')+state.workflowPreview.warnings.map(x=>row(x,'Cần HR rà soát trước khi triển khai','Lưu ý')).join('')+'<h4>Luồng mô phỏng (không thực thi)</h4>'+state.workflowPreview.steps.map((x,i)=>row((i+1)+'. '+x,'Bước '+(i+1),'Mô phỏng')).join('')+'<div class="hr-intel-note">Không gửi thông báo, tạo phê duyệt, ghi database hoặc kích hoạt lịch chạy.</div>'):'')+'<div class="hr-intel-note">Bản nháp chỉ nằm trong bộ nhớ phiên. Xuất JSON để review; chưa kích hoạt scheduler, gửi thông báo, phê duyệt hoặc ghi dữ liệu nghiệp vụ.</div>'}
function quality(){let total=countProfiles(),missing=0,dupes=0,missingCode=0,duplicateCode=0,missingDept=0;try{if(typeof P!=='undefined'&&Array.isArray(P)){const ids=new Set(),codes=new Set();for(const x of P){if(!x||!x.id){missing++;continue}const id=String(x.id);if(ids.has(id))dupes++;ids.add(id);const code=String(x.employee_code||'').trim().toUpperCase();if(!code)missingCode++;else{if(codes.has(code))duplicateCode++;codes.add(code)}if(!String(x.dept||'').trim())missingDept++}}}catch(_){}return '<div class="hr-intel-grid"><div class="hr-intel-kpi"><span>Bản ghi đã nạp</span><b>'+(total==null?'—':total)+'</b><small>Không hiển thị danh tính</small></div><div class="hr-intel-kpi"><span>ID thiếu / trùng</span><b>'+missing+' / '+dupes+'</b><small>Định danh cơ bản</small></div><div class="hr-intel-kpi"><span>Mã nhân viên thiếu</span><b>'+missingCode+'</b><small>Không hiển thị mã cụ thể</small></div><div class="hr-intel-kpi"><span>Mã nhân viên trùng</span><b>'+duplicateCode+'</b><small>Đối chiếu trong phiên</small></div><div class="hr-intel-kpi"><span>Thiếu phòng ban</span><b>'+missingDept+'</b><small>Metadata hồ sơ</small></div><div class="hr-intel-kpi"><span>Chế độ</span><b>Read-only</b><small>Không cập nhật dữ liệu</small></div></div>'+panel('Quy tắc kiểm tra tiếp theo',row('Hợp đồng và vị trí','Kiểm tra ngày hiệu lực, chồng lấn và trạng thái.','Kế hoạch')+row('Chấm công và lương','Đối chiếu kỳ, tổng công và phiên bản công thức.','Kế hoạch')+row('BHXH và PIT','Đối chiếu kỳ khai báo theo phân quyền.','Kế hoạch')+row('Chứng chỉ và hồ sơ','Kiểm tra trạng thái, ngày hết hạn và tính đầy đủ.','Kế hoạch'))+'<div class="hr-intel-note">Chỉ tính số lượng tổng hợp trên metadata đã có trong phiên; không hiển thị tên, mã hoặc xuất hồ sơ. Đây chưa thay thế audit database, constraints và RLS.</div>'}
async function loadCaseCenter(){
 try{
  if(typeof sb==='undefined'||!sb||typeof sb.from!=='function')return {ok:false,items:[]};
  const r=await sb.from('hx_records').select('id,data,created_at').eq('kind','ticket').order('created_at',{ascending:false}).limit(100);
  if(!r||r.error||!Array.isArray(r.data))return {ok:false,items:[]};
  return {ok:true,items:r.data.map(x=>({id:String(x.id),data:x.data&&typeof x.data==='object'&&!Array.isArray(x.data)?x.data:{},createdAt:x.created_at||null}))};
 }catch(_){return {ok:false,items:[]}}
}
function startCaseCenterLoad(force){
 const cc=state.caseCenter;if(cc.loading||(!force&&cc.loaded))return;
 cc.loading=true;cc.error=null;
 loadCaseCenter().then(r=>{cc.items=r.items;cc.loaded=true;cc.error=r.ok?null:'Không thể đọc hàng đợi theo quyền hiện tại. Hãy mở phân hệ Yêu cầu hỗ trợ để kiểm tra.'})
 .catch(()=>{cc.loaded=true;cc.error='Không thể tải hàng đợi. Hãy thử cập nhật hoặc mở phân hệ gốc.'})
 .finally(()=>{cc.loading=false;if(state.tab==='cases')draw()});
}
function cases(){
 const cc=state.caseCenter;if(!cc.loaded&&!cc.loading)startCaseCenterLoad();
 const status={new:'Mới',doing:'Đang xử lý',done:'Hoàn tất',no:'Từ chối'};
 const filters=[['all','Tất cả'],['new','Mới'],['doing','Đang xử lý'],['done','Hoàn tất'],['no','Từ chối']];
 const needle=taskSearchNormalize(cc.search);
 const filtered=cc.items.filter(x=>{
  const st=String(x.data.st||'new');
  const hay=taskSearchNormalize([x.data.type,st].join(' '));
  return (cc.filter==='all'||st===cc.filter)&&(!needle||hay.includes(needle));
 });
 const counts={all:cc.items.length,new:0,doing:0,done:0,no:0};
 cc.items.forEach(x=>{const st=String(x.data.st||'new');if(Object.prototype.hasOwnProperty.call(counts,st))counts[st]++});
 const list=filtered.map(x=>{
  const d=x.data,st=String(d.st||'new'),date=x.createdAt?new Date(x.createdAt).toLocaleString('vi-VN'):'';
  return row(d.type||'Yêu cầu hỗ trợ','Mã nội bộ #'+x.id+(date?' · '+date:''),status[st]||'Chờ xác minh');
 }).join('')||'<div class="hr-intel-note">'+(cc.loading?'Đang tải hàng đợi…':'Không có yêu cầu phù hợp bộ lọc.')+'</div>';
 return '<div class="hr-intel-grid" style="grid-template-columns:repeat(auto-fit,minmax(130px,1fr))">'+
 '<div class="hr-intel-kpi"><span>Tổng yêu cầu đã nạp</span><b>'+(cc.loaded?cc.items.length:'—')+'</b><small>Tối đa 100 bản ghi gần nhất</small></div>'+
 '<div class="hr-intel-kpi"><span>Mới</span><b>'+(cc.loaded?counts.new:'—')+'</b><small>Chờ tiếp nhận</small></div>'+
 '<div class="hr-intel-kpi"><span>Đang xử lý</span><b>'+(cc.loaded?counts.doing:'—')+'</b><small>Đang thực hiện</small></div>'+
 '<div class="hr-intel-kpi"><span>Đã hoàn tất / từ chối</span><b>'+(cc.loaded?counts.done+counts.no:'—')+'</b><small>Theo trạng thái nguồn</small></div></div>'+
 panel('Trung tâm yêu cầu hỗ trợ','<p>Dùng chung dữ liệu với phân hệ Yêu cầu hỗ trợ hiện tại. Nhân viên chỉ xem yêu cầu của mình; HR xem theo chính sách RLS. Nội dung chi tiết và thao tác cập nhật trạng thái vẫn xử lý tại màn hình nguồn.</p><div class="hr-intel-actions"><button class="hr-intel-btn primary" onclick="go(&quot;hxTicket&quot;)">Tạo / xử lý yêu cầu</button><button class="hr-intel-btn" onclick="go(&quot;hxIncident&quot;)">Báo cáo sự cố</button><button class="hr-intel-btn" onclick="hx.aiCaseRefresh()">Làm mới</button></div>')+
 panel('Hàng đợi yêu cầu','<div class="hr-intel-actions">'+filters.map(f=>'<button class="hr-intel-btn '+(cc.filter===f[0]?'primary':'')+'" onclick="hx.aiCaseFilter(&quot;'+f[0]+'&quot;)">'+f[1]+' ('+(cc.loaded?counts[f[0]]:'—')+')</button>').join('')+'</div><div class="hr-intel-form"><label style="grid-column:1/-1">Tìm theo nội dung / bộ phận<input type="search" maxlength="100" value="'+esc(cc.search)+'" placeholder="Nhập từ khóa rồi nhấn Enter" onchange="hx.aiCaseSearch(this.value)"></label></div>'+list)+
 (cc.error?'<div class="hr-intel-note">'+esc(cc.error)+'</div>':'')+
 '<div class="hr-intel-note">Chỉ đọc metadata tối thiểu (mã nội bộ, bộ phận, trạng thái, ngày tạo); không tải nội dung mô tả, hồ sơ nhân sự, lương hoặc giấy tờ đính kèm. Thay đổi trạng thái dùng RPC và quyền của phân hệ gốc.</div>';
}
function documents(){return '<div class="hr-intel-grid" style="grid-template-columns:repeat(auto-fit,minmax(230px,1fr))">'+panel('Checklist hồ sơ',row('Tính đầy đủ','Danh mục giấy tờ theo loại hồ sơ và đối tượng.','Kiểm tra')+row('Tính nhất quán','Tên trường, ngày tháng và mã tham chiếu.','Kiểm tra')+row('Tính hiệu lực','Ngày hết hạn giấy phép, chứng chỉ và văn bản.','Nhắc hạn'))+panel('Luồng tài liệu',row('Tiếp nhận','Nguồn, người gửi và ngày tiếp nhận.','Bước 1')+row('Trích xuất','OCR chỉ khi có dịch vụ được cấp quyền.','Bước 2')+row('Xác minh','HR đối chiếu bản gốc.','Bước 3')+row('Lưu trữ','Kho tài liệu đúng phân quyền.','Bước 4'))+'</div><div class="hr-intel-note">Chưa tải tài liệu lên dịch vụ OCR hoặc bên thứ ba.</div>'}
function summarizeCompliance(data,today){
 const d=data&&typeof data==='object'?data:{},documents=arr(d.documents),contracts=arr(d.contracts);
 const day=s=>{const v=String(s||'').slice(0,10);return /^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00:00Z'))?v:''};
 const base=day(today)||new Date().toISOString().slice(0,10),stamp=Date.parse(base+'T00:00:00Z');
 const delta=s=>{const v=day(s);return v?Math.round((Date.parse(v+'T00:00:00Z')-stamp)/86400000):null};
 const verified=s=>['verified','approved','complete','completed','valid'].includes(String(s||'').trim().toLowerCase());
 const missingStatus=s=>['missing','absent','required','thiếu','chưa có'].includes(String(s||'').trim().toLowerCase());
 const pendingStatus=s=>['pending','review','submitted','chờ xác minh','đang xử lý'].includes(String(s||'').trim().toLowerCase());
 let missing=0,expired=0,due7=0,due30=0,verifiedCount=0,pending=0,unknownDue=0;
 documents.forEach(x=>{
  const status=String(x&&x.status||'').trim().toLowerCase(),days=delta(x&&x.due_date);
  if(missingStatus(status))missing++;
  if(verified(status))verifiedCount++;
  if(pendingStatus(status))pending++;
  if(status==='expired'||(days!==null&&days<0&&!verified(status)))expired++;
  if(days===null&&!verified(status)&&!missingStatus(status))unknownDue++;
  if(days!==null&&days>=0&&days<=7&&!verified(status)&&status!=='expired'&&!missingStatus(status))due7++;
  if(days!==null&&days>=0&&days<=30&&!verified(status)&&status!=='expired'&&!missingStatus(status))due30++;
 });
 let contractExpired=0,contractDue7=0,contractDue30=0,contractWithoutDate=0;
 contracts.forEach(x=>{
  const status=String(x&&x.status||'').trim().toLowerCase(),days=delta(x&&x.end_date);
  if(['cancelled','terminated','inactive','đã thanh lý','đã chấm dứt'].includes(status))return;
  if(status==='expired'||(days!==null&&days<0))contractExpired++;
  else if(days===null)contractWithoutDate++;
  else if(days<=7)contractDue7++;
  else if(days<=30)contractDue30++;
 });
 return {documents:{total:documents.length,missing,expired,due7,due30,verified:verifiedCount,pending,unknownDue},contracts:{total:contracts.length,expired:contractExpired,due7:contractDue7,due30:contractDue30,withoutDate:contractWithoutDate}};
}
function compliance(){
 let data={documents:[],contracts:[]};
 try{data={documents:Array.isArray(DB.employee_documents)?DB.employee_documents:[],contracts:Array.isArray(DB.contracts)?DB.contracts:[]}}catch(_){}
 const m=summarizeCompliance(data,typeof todayISO==='function'?todayISO():new Date().toISOString().slice(0,10));
 const pct=n=>Number(n||0).toLocaleString('vi-VN');
 const kpis=[['Hồ sơ cần bổ sung',m.documents.missing],['Hồ sơ đã hết hạn',m.documents.expired],['Hồ sơ đến hạn 7 ngày',m.documents.due7],['Hồ sơ đến hạn 30 ngày',m.documents.due30],['Hợp đồng hết hạn',m.contracts.expired],['Hợp đồng đến hạn 7 ngày',m.contracts.due7],['Hợp đồng đến hạn 30 ngày',m.contracts.due30],['Hồ sơ chờ xác minh',m.documents.pending]];
 const grid='<div class="hr-intel-grid">'+kpis.map(x=>'<div class="hr-intel-kpi"><span>'+esc(x[0])+'</span><b>'+pct(x[1])+'</b><small>Số liệu tổng hợp</small></div>').join('')+'</div>';
 const details=panel('Chất lượng dữ liệu tuân thủ',row('Tổng hồ sơ tài liệu',pct(m.documents.total),'Đã nạp')+row('Hồ sơ đã xác minh',pct(m.documents.verified),'Đã xác minh')+row('Thiếu ngày hạn',pct(m.documents.unknownDue),'Cần rà soát')+row('Hợp đồng thiếu ngày kết thúc',pct(m.contracts.withoutDate),'Cần rà soát'));
 const checklist=panel('Danh mục kiểm soát bắt buộc',row('Hợp đồng lao động','Ngày ký, hiệu lực, loại hợp đồng và phụ lục.','HR kiểm tra')+row('BHXH/BHYT/BHTN','Mốc tăng giảm, mức đóng và hồ sơ chế độ.','HR kiểm tra')+row('Thuế TNCN','MST, người phụ thuộc, khấu trừ và quyết toán.','HR kiểm tra')+row('Bảo vệ dữ liệu','Phân quyền, thời hạn lưu và nhật ký truy cập.','Bảo mật')+row('Văn bản pháp luật','Phiên bản, hiệu lực, văn bản thay thế và nguồn.','Xác minh'));
 return grid+'<div class="hr-intel-grid" style="grid-template-columns:repeat(auto-fit,minmax(260px,1fr))">'+details+checklist+'</div><div class="hr-intel-actions"><button class="hr-intel-btn primary" onclick="go(\'dossierQuality\')">Mở chất lượng hồ sơ</button><button class="hr-intel-btn" onclick="go(\'ctFlow\')">Mở vòng đời hợp đồng</button><button class="hr-intel-btn" onclick="go(\'insurance\')">Mở BHXH</button><button class="hr-intel-btn" onclick="go(\'docReg\')">Mở sổ tài liệu</button></div><div class="hr-intel-note">Radar chỉ đếm trạng thái và ngày hạn từ dữ liệu đã nạp; không hiển thị mã nhân viên, tên, giấy tờ hoặc nội dung hồ sơ. Số liệu có thể trùng giữa trạng thái và hạn; HR phải mở phân hệ gốc để xác minh trước khi kết luận tuân thủ. Không có dữ liệu được sửa hoặc tự động phê duyệt.</div>';
}
function summarizeWorkforceScenario(input){
 const p=input&&typeof input==='object'?input:{},headcount=Math.max(0,Math.round(Number(p.headcount)||0)),cost=Math.max(0,Number(p.cost)||0),growth=Number(p.growth)||0,attrition=Math.max(0,Number(p.attrition)||0),hiring=Math.max(0,Math.round(Number(p.hiring)||0)),costIncrease=Number(p.costIncrease)||0;
 const growthDelta=Math.round(headcount*growth/100),expectedLeavers=Math.min(headcount+growthDelta,Math.round(headcount*attrition/100)),beforeHiring=Math.max(0,headcount+growthDelta-expectedLeavers),endingHeadcount=beforeHiring+hiring,forecastUnitCost=cost*(1+costIncrease/100),baselineMonthly=headcount*cost,monthlyBudget=endingHeadcount*forecastUnitCost;
 return {headcount,growthDelta,expectedLeavers,hiring,endingHeadcount,netChange:endingHeadcount-headcount,cost,forecastUnitCost,baselineMonthly,monthlyBudget,annualBudget:monthlyBudget*12,monthlyDelta:monthlyBudget-baselineMonthly,annualDelta:(monthlyBudget-baselineMonthly)*12};
}
function planning(){
 const p=state.planning,m=summarizeWorkforceScenario(p),money=n=>Math.round(n).toLocaleString('vi-VN')+' ₫',signed=n=>(n>0?'+':'')+Math.round(n).toLocaleString('vi-VN');
 const fields=[['Nhân sự hiện tại','headcount',0,100000],['Chi phí bình quân/người/tháng (VNĐ)','cost',0,1000000000],['Tăng/giảm nhu cầu nhân lực (%)','growth',-100,300],['Tỷ lệ nghỉ dự kiến (%)','attrition',0,100],['Số người dự kiến tuyển mới','hiring',0,100000],['Tăng chi phí bình quân (%)','costIncrease',-50,200]];
 const form='<div class="hr-intel-form">'+fields.map(x=>'<label>'+x[0]+'<input type="number" min="'+x[2]+'" max="'+x[3]+'" value="'+p[x[1]]+'" data-key="'+x[1]+'" oninput="hx.aiPlan(this.dataset.key,this.value)"></label>').join('')+'</div>';
 const cards=[['Quy mô cuối kỳ',m.endingHeadcount,signed(m.netChange)+' người so với hiện tại'],['Dự kiến nghỉ',m.expectedLeavers,'Người theo tỷ lệ giả định'],['Kế hoạch tuyển mới',m.hiring,'Người bổ sung'],['Ngân sách tháng',money(m.monthlyBudget),signed(m.monthlyDelta)+' ₫ so với hiện tại'],['Ngân sách năm',money(m.annualBudget),signed(m.annualDelta)+' ₫ so với hiện tại'],['Chi phí/người dự báo',money(m.forecastUnitCost),'Sau điều chỉnh chi phí']];
 const grid='<div class="hr-intel-grid">'+cards.map(x=>'<div class="hr-intel-kpi"><span>'+x[0]+'</span><b>'+x[1]+'</b><small>'+x[2]+'</small></div>').join('')+'</div>';
 const breakdown=panel('Bảng cân đối kịch bản',row('Nhân sự hiện tại',m.headcount,'Cơ sở')+row('Điều chỉnh nhu cầu',signed(m.growthDelta)+' người','Tăng/giảm')+row('Trừ nghỉ dự kiến','−'+m.expectedLeavers+' người','Giả định')+row('Cộng tuyển mới','+'+m.hiring+' người','Kế hoạch')+row('Định biên cuối kỳ',m.endingHeadcount,'Kết quả')+row('Chi phí tháng hiện tại',money(m.baselineMonthly),'Cơ sở')+row('Chi phí tháng dự báo',money(m.monthlyBudget),'Kịch bản'));
 return panel('Mô phỏng định biên và ngân sách đa biến',form)+grid+breakdown+'<div class="hr-intel-note">Mô hình dùng hoàn toàn số liệu giả định do HR nhập; không đọc hồ sơ nhân viên, phiếu lương hoặc dữ liệu cá nhân. Tỷ lệ nghỉ, tăng trưởng, tuyển mới và chi phí là giả định độc lập; kết quả chỉ hỗ trợ lập kế hoạch, không phải quỹ lương chính thức hoặc cam kết tuyển dụng.</div>';
}

function summarizeRecruitment(data,today){
 const d=data&&typeof data==='object'?data:{},reqs=arr(d.requisitions),candidates=arr(d.candidates),offers=arr(d.offers),interviews=arr(d.interviews),sources=arr(d.sources),plans=arr(d.plans);
 const day=s=>{const v=String(s||'').slice(0,10);return /^\d{4}-\d{2}-\d{2}$/.test(v)?v:''};
 const diff=(a,b)=>{const x=day(a),y=day(b);if(!x||!y)return null;const n=(Date.parse(y+'T00:00:00Z')-Date.parse(x+'T00:00:00Z'))/86400000;return Number.isFinite(n)&&n>=0?Math.round(n):null};
 const stageOf=c=>String(c&&c.stage||'').toLowerCase();
 const stageKeys=['rc_new','rc_interview','rc_offer','rc_onboard','rc_reject'];
 const pipeline=Object.fromEntries(stageKeys.map(k=>[k,candidates.filter(c=>stageOf(c)===k).length]));
 const open=reqs.filter(r=>['approved','open'].includes(String(r&&r.status||'').toLowerCase()));
 const closed=reqs.filter(r=>String(r&&r.status||'').toLowerCase()==='closed'&&Number(r.filled_count)>0);
 const ttf=closed.map(r=>diff(r.opened_on,r.closed_on)).filter(v=>v!==null);
 const accepted=offers.filter(o=>String(o&&o.status||'').toLowerCase()==='accepted');
 const decided=offers.filter(o=>['accepted','rejected','expired'].includes(String(o&&o.status||'').toLowerCase()));
 const tth=accepted.map(o=>{const c=candidates.find(x=>String(x&&x.id)===String(o&&o.candidate_id));return c?diff(c.created_at||c.created_on,o.sent_at):null}).filter(v=>v!==null);
 const past=interviews.filter(i=>day(i&&i.scheduled_at)&&day(i.scheduled_at)<=day(today)&&['completed','no_show'].includes(String(i&&i.status||'').toLowerCase()));
 const noShow=past.filter(i=>String(i.status).toLowerCase()==='no_show').length;
 const openAging=open.map(r=>diff(r.opened_on,today)).filter(v=>v!==null);
 const overdue=openAging.filter(v=>v>30).length;
 const vacancies=open.reduce((n,r)=>n+Math.max(0,(Number(r.headcount)||0)-(Number(r.filled_count)||0)),0);
 const hired=pipeline.rc_onboard||reqs.reduce((n,r)=>n+(Number(r.filled_count)||0),0);
 const campaignCost=sources.reduce((n,s)=>n+Math.max(0,Number(s&&s.cost)||0),0);
 const sourceMap=new Map();
 candidates.forEach(c=>{const raw=String(c&&c.source||'').trim(),key=raw?raw.slice(0,60):'Chưa ghi nguồn';const x=sourceMap.get(key)||{candidates:0,hired:0};x.candidates++;if(stageOf(c)==='rc_onboard')x.hired++;sourceMap.set(key,x)});
 const sourcePerformance=[...sourceMap.entries()].map(([source,x])=>({source,candidates:x.candidates,hired:x.hired,conversion:x.candidates?Math.round(x.hired/x.candidates*100):0})).sort((a,b)=>b.candidates-a.candidates).slice(0,8);
 const completed=past.filter(i=>String(i.status).toLowerCase()==='completed');
 const scorecards=arr(d.scorecards),missingScorecards=completed.filter(i=>!scorecards.some(s=>String(s&&s.candidate_id)===String(i&&i.candidate_id))).length;
 const unconfirmedCampaigns=sources.filter(s=>String(s&&s.status||'')==='posted'&&!s.posting_confirmed).length;
 const planGap=plans.reduce((n,p)=>n+Math.max(0,Number(p&&p.gap)||0),0);
 return {requisitions:{total:reqs.length,open:open.length,closed:closed.length,vacancies,overdue},pipeline,offers:{accepted:accepted.length,decided:decided.length,acceptance:decided.length?Math.round(accepted.length/decided.length*100):null,timeToHire:tth.length?Math.round(tth.reduce((a,b)=>a+b,0)/tth.length):null},timeToFill:ttf.length?Math.round(ttf.reduce((a,b)=>a+b,0)/ttf.length):null,interviews:{past:past.length,noShow,completed:completed.length,noShowRate:past.length?Math.round(noShow/past.length*100):null,missingScorecards},hired,campaignCost,costPerHire:hired&&campaignCost?Math.round(campaignCost/hired):null,sourcePerformance,planGap,unconfirmedCampaigns};
}
function summarizeSkills(data,people){
 const d=data&&typeof data==='object'?data:{},ps=arr(people),comps=arr(d.competencies).filter(c=>c&&c.active!==false),reqs=arr(d.requirements),assessments=arr(d.assessments),enrollments=arr(d.enrollments);
 const latest=new Map();assessments.forEach(a=>{if(!a||a.user_id==null||a.competency_id==null)return;const k=String(a.user_id)+'|'+String(a.competency_id),old=latest.get(k);if(!old||String(a.assessed_on||'')>String(old.assessed_on||''))latest.set(k,a)});
 let required=0,assessed=0,below=0,unassessed=0;const byComp=new Map();
 ps.forEach(p=>{const job=String(p&& (p.pos||p.title)||'').trim().toLowerCase();if(!job)return;reqs.filter(r=>r&&String(r.job_title||'').trim().toLowerCase()===job).forEach(r=>{required++;const cid=String(r.competency_id),cm=comps.find(c=>String(c.id)===cid),label=String(cm&&(cm.name||cm.code)||'Năng lực chưa phân loại');const stat=byComp.get(cid)||{name:label,required:0,assessed:0,gaps:0,missing:0};stat.required++;const a=latest.get(String(p.id)+'|'+cid),level=a&&a.level!==null&&a.level!==undefined&&a.level!==''&&Number.isFinite(Number(a.level))?Number(a.level):null,need=Number(r.required_level)||0;if(level===null){unassessed++;stat.missing++}else{assessed++;stat.assessed++;if(level<need){below++;stat.gaps++}}byComp.set(cid,stat)})});
 const validEnroll=enrollments.filter(e=>e&&e.status!=='withdrawn'),completed=validEnroll.filter(e=>e.status==='completed').length,failed=validEnroll.filter(e=>e.status==='failed').length,ongoing=validEnroll.filter(e=>!['completed','failed','cancelled','withdrawn'].includes(String(e.status||'').toLowerCase())).length;
 return {competencies:comps.length,mappedRequirements:reqs.length,assessments:assessments.length,people:ps.length,required,assessed,below,unassessed,coverage:required?Math.round(assessed/required*100):null,training:{total:validEnroll.length,completed,failed,ongoing,completion:validEnroll.length?Math.round(completed/validEnroll.length*100):null},topGaps:[...byComp.values()].sort((a,b)=>(b.gaps+b.missing)-(a.gaps+a.missing)||b.required-a.required).slice(0,8)};
}
function skills(){
 let d={},people=[];try{d={competencies:DB.ld_competencies||[],requirements:DB.ld_job_competencies||[],assessments:DB.ld_assessments||[],enrollments:DB.training_enrollments||[]};people=typeof P!=='undefined'&&Array.isArray(P)?P.filter(p=>typeof isActive!=='function'||isActive(p)):[]}catch(_){}
 const m=summarizeSkills(d,people),pct=m.coverage===null?'—':m.coverage+'%',trainPct=m.training.completion===null?'—':m.training.completion+'%';
 const kpis=[['Năng lực đang hoạt động',m.competencies],['Yêu cầu theo vị trí',m.mappedRequirements],['Mức độ bao phủ đánh giá',pct],['Khoảng thiếu đã ghi nhận',m.below],['Chưa có đánh giá',m.unassessed],['Hoàn thành đào tạo',trainPct]];
 const grid='<div class="hr-intel-grid">'+kpis.map(x=>'<div class="hr-intel-kpi"><span>'+esc(x[0])+'</span><b>'+esc(x[1])+'</b><small>Thống kê tổng hợp</small></div>').join('')+'</div>';
 const rows=m.topGaps.length?m.topGaps.map(x=>'<tr><td>'+esc(x.name)+'</td><td>'+x.required+'</td><td>'+x.assessed+'</td><td>'+x.gaps+'</td><td>'+x.missing+'</td></tr>').join(''):'<tr><td colspan="5">Chưa có dữ liệu yêu cầu năng lực theo vị trí hoặc chưa có hồ sơ đánh giá.</td></tr>';
 const table='<div class="hr-intel-panel"><h3>Ma trận khoảng cách năng lực</h3><div style="overflow:auto"><table class="hr-intel-table"><thead><tr><th>Năng lực</th><th>Yêu cầu</th><th>Đã đánh giá</th><th>Dưới chuẩn</th><th>Chưa đánh giá</th></tr></thead><tbody>'+rows+'</tbody></table></div><p class="hr-intel-note">Chỉ hiển thị số liệu tổng hợp theo nhóm năng lực; không hiển thị tên nhân viên, điểm cá nhân hoặc bằng chứng đánh giá.</p></div>';
 const training=panel('Hiệu quả đào tạo',row('Đăng ký hợp lệ',m.training.total,'Tổng')+row('Đã hoàn thành',m.training.completed,'Hoàn thành')+row('Đang học',m.training.ongoing,'Đang triển khai')+row('Không đạt',m.training.failed,'Cần xem xét'));
 return grid+table+training+panel('Thao tác chuyên sâu','<p>Mở các phân hệ nguồn để xem chi tiết theo đúng quyền hiện có.</p>','<div class="hr-intel-actions"><button class="hr-intel-btn primary" onclick="go(\'ldGap\')">Mở ma trận năng lực</button><button class="hr-intel-btn" onclick="go(\'ldDash\')">Mở dashboard đào tạo</button><button class="hr-intel-btn" onclick="go(\'training\')">Danh mục đào tạo</button></div>')+'<div class="hr-intel-note">Tỷ lệ bao phủ = số yêu cầu vị trí có đánh giá / tổng yêu cầu vị trí khớp hồ sơ đang hoạt động. Đây là chỉ số quản trị nội bộ, không phải kết luận về năng lực hay căn cứ tự động cho quyết định nhân sự.</div>';
}

function recruitment(){
 let d={};try{d={requisitions:DB.recruitment_requests||[],candidates:DB.candidates||[],offers:DB.candidate_offers||[],interviews:DB.interviews||[],sources:DB.rec_sources||[],scorecards:DB.rec_scorecards||[],plans:(DB.rec_workforce_plans||[]).filter(p=>String(p.plan_year||'')===String(new Date().getFullYear()))}}catch(_){}
 const today=typeof todayISO==='function'?todayISO():(typeof td==='string'?td:new Date().toISOString().slice(0,10));
 const m=summarizeRecruitment(d,today),pct=v=>v===null?'—':v+'%',kpis=[['Yêu cầu đang mở',m.requisitions.open],['Vị trí còn thiếu',m.requisitions.vacancies],['Yêu cầu quá 30 ngày',m.requisitions.overdue],['Time to Fill',m.timeToFill===null?'—':m.timeToFill+' ngày'],['Time to Hire',m.offers.timeToHire===null?'—':m.offers.timeToHire+' ngày'],['Tỷ lệ nhận offer',pct(m.offers.acceptance)],['Tỷ lệ vắng phỏng vấn',pct(m.interviews.noShowRate)],['Chi phí/nhân sự tuyển',m.costPerHire===null?'—':Math.round(m.costPerHire).toLocaleString('vi-VN')+' ₫']];
 const grid='<div class="hr-intel-grid">'+kpis.map(x=>'<div class="hr-intel-kpi"><span>'+esc(x[0])+'</span><b>'+esc(x[1])+'</b><small>Chỉ số tổng hợp</small></div>').join('')+'</div>';
 const labels=[['rc_new','Mới'],['rc_interview','Phỏng vấn'],['rc_offer','Offer'],['rc_onboard','Đã nhận việc'],['rc_reject','Từ chối']];
 const rows=labels.map(x=>'<tr><td>'+x[1]+'</td><td>'+m.pipeline[x[0]]+'</td></tr>').join('');
 const pipeline=panel('Phễu tuyển dụng hiện tại','<div style="overflow:auto"><table class="hr-intel-table"><thead><tr><th>Giai đoạn</th><th>Số ứng viên</th></tr></thead><tbody>'+rows+'</tbody></table></div><p>Đây là phân bố trạng thái hiện tại, không phải cohort chuyển đổi theo từng thời điểm.</p>');
 const sourceRows=m.sourcePerformance.map(x=>'<tr><td>'+esc(x.source)+'</td><td>'+x.candidates+'</td><td>'+x.hired+'</td><td>'+x.conversion+'%</td></tr>').join('')||'<tr><td colspan="4">Chưa có dữ liệu nguồn tuyển dụng.</td></tr>';
 const source=panel('Hiệu quả nguồn tuyển','<div style="overflow:auto"><table class="hr-intel-table"><thead><tr><th>Nguồn</th><th>Ứng viên</th><th>Nhận việc</th><th>Tỷ lệ</th></tr></thead><tbody>'+sourceRows+'</tbody></table></div>');
 const controls=panel('Kiểm soát chất lượng tuyển dụng',row('Phỏng vấn thiếu thẻ điểm',m.interviews.missingScorecards,'Cần hoàn thiện')+row('Chiến dịch chưa xác nhận đăng',m.unconfirmedCampaigns,'Cần xác minh')+row('Ngân sách chiến dịch',Math.round(m.campaignCost).toLocaleString('vi-VN')+' ₫','Tổng chi phí đã nhập')+row('Thiếu hụt theo kế hoạch',m.planGap,'Theo kế hoạch năm'),'');
 return grid+'<div class="hr-intel-grid" style="grid-template-columns:repeat(auto-fit,minmax(260px,1fr))">'+pipeline+source+'</div>'+controls+panel('Mở nghiệp vụ tuyển dụng','<p>Đi sâu vào phân hệ gốc để xử lý hồ sơ, yêu cầu, lịch phỏng vấn và thư mời theo đúng quyền hiện có.</p>','<div class="hr-intel-actions"><button class="hr-intel-btn primary" onclick="go(\'recDash\')">Dashboard tuyển dụng</button><button class="hr-intel-btn" onclick="go(\'reqs\')">Yêu cầu tuyển dụng</button><button class="hr-intel-btn" onclick="go(\'rc\')">Ứng viên</button><button class="hr-intel-btn" onclick="go(\'interviews\')">Lịch phỏng vấn</button><button class="hr-intel-btn" onclick="go(\'offers\')">Thư mời</button></div>')+'<div class="hr-intel-note">Chỉ hiển thị số liệu tổng hợp; không hiển thị tên, email, số điện thoại, ID ứng viên hoặc điểm phỏng vấn cá nhân. Tỷ lệ nguồn là số ứng viên hiện ở trạng thái đã nhận việc chia tổng ứng viên của nguồn, không thay thế phân tích cohort. Các chỉ số thời gian chỉ tính bản ghi có đủ ngày hợp lệ.</div>';
}
function compensation(){return panel('Phân tích đãi ngộ',row('Quỹ lương','Theo định biên, ngạch/bậc và chính sách đã duyệt.','Kế hoạch')+row('Phụ cấp/phúc lợi','Điều kiện hưởng và ngày hiệu lực.','Kế hoạch')+row('BHXH và thuế','Đối soát nghĩa vụ theo kỳ.','Kế hoạch')+row('Chốt lương','Đối chiếu nguồn, công thức và phê duyệt.','Human-in-loop'))+'<div class="hr-intel-note">Không tính lương thực tế tại đây; tiếp tục dùng phân hệ payroll hiện có.</div>'}
function organization(){return panel('Quản trị tổ chức',row('Cơ cấu','Đơn vị, khoa/phòng, bộ phận và quan hệ báo cáo.','Thiết kế')+row('Danh mục vị trí','Mã vị trí, chức danh, mô tả và năng lực.','Thiết kế')+row('Định biên','Số lượng duyệt, sử dụng và còn trống.','Kiểm soát')+row('Lịch sử','Phiên bản sơ đồ và quyết định điều chỉnh.','Kiểm soát'))}
function integrations(){return panel('Kết nối hệ thống',row('Universal Integration Hub','17 mẫu hệ thống và luồng import/export preview.','Đã có')+row('Integration Gateway','Cổng HR-only và kiểm tra connector.','Nền tảng')+row('Nhà cung cấp','Cần API docs, credentials, scopes và tài khoản thử nghiệm.','Chờ cấu hình'),'<div class="hr-intel-actions"><button class="hr-intel-btn primary" onclick="go(\'integrationHub\')">Mở Trung tâm kết nối</button></div>')+'<div class="hr-intel-note">Mẫu connector không đồng nghĩa đã có đồng bộ trực tiếp.</div>'}
function roadmapView(){return '<div class="hr-intel-panel"><h3>Danh mục triển khai</h3><div style="overflow:auto"><table class="hr-intel-table"><thead><tr><th>Phân hệ</th><th>Trạng thái</th><th>Phạm vi</th></tr></thead><tbody>'+road.map(r=>'<tr><td><b>'+esc(r[0])+'</b></td><td><span class="hr-intel-pill">'+esc(r[1])+'</span></td><td>'+esc(r[2])+'</td></tr>').join('')+'</tbody></table></div></div>'}

const TASK_ACTIVE_STATUSES=['todo','doing','review','paused'];
function taskShiftDate(date,delta){
 const d=new Date(String(date)+'T12:00:00');
 if(!Number.isFinite(d.getTime()))return String(date||'');
 d.setDate(d.getDate()+delta);
 return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
}
function taskStartOfDay(date){
 const p=String(date).slice(0,10).split('-').map(Number);
 return new Date(p[0],p[1]-1,p[2],0,0,0,0).toISOString();
}
async function taskCountOnly(table,filter){
 try{
  if(typeof sb==='undefined'||!sb||typeof sb.from!=='function')return {ok:false,count:null};
  let q=sb.from(table).select('id',{count:'exact',head:true});
  if(filter)q=filter(q)||q;
  const r=await q;
  if(!r||r.error)return {ok:false,count:null};
  return {ok:true,count:Number.isFinite(Number(r.count))?Number(r.count):0};
 }catch(_){return {ok:false,count:null}}
}
async function loadTaskCenterWorkItems(today,limit,offset){
 try{
  if(typeof sb==='undefined'||!sb||typeof sb.from!=='function')return {ok:false,items:[],hasMore:false,nextOffset:0};
  const maxRows=Math.max(1,Math.min(100,Number.isInteger(Number(limit))?Number(limit):100)),start=Math.max(0,Number.isInteger(Number(offset))?Number(offset):0);
  const columns='id,title,project,assignee,status,priority,start_date,end_date,progress';
  const r=await sb.from('work_items').select(columns).in('status',TASK_ACTIVE_STATUSES).order('end_date',{ascending:true,nullsFirst:false}).order('id',{ascending:true}).range(start,start+maxRows);
  if(!r||r.error||!Array.isArray(r.data))return {ok:false,items:[],hasMore:false,nextOffset:start};
  const page=r.data.slice(0,maxRows),hasMore=r.data.length>maxRows;
  const items=page.map(x=>({
   id:x&&x.id!=null?String(x.id):'',title:String(x&&x.title||'').trim().slice(0,200),
   project:String(x&&x.project||'').trim().slice(0,100),
   assignee:x&&x.assignee!=null&&String(x.assignee).trim()?String(x.assignee):null,
   status:String(x&&x.status||'todo'),priority:String(x&&x.priority||'normal'),
   startDate:x&&x.start_date?String(x.start_date).slice(0,10):'',
   endDate:x&&x.end_date?String(x.end_date).slice(0,10):'',
   progress:Number.isFinite(Number(x&&x.progress))?Math.max(0,Math.min(100,Math.round(Number(x.progress)))):0
  })).filter(x=>x.id&&x.title);
  return {ok:true,items,hasMore,nextOffset:start+page.length};
 }catch(_){return {ok:false,items:[],hasMore:false,nextOffset:Math.max(0,Number(offset)||0)}}
}
function taskSearchNormalize(value){
 return String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D').toLocaleLowerCase().trim();
}
function filterTaskCenterItems(items,filter,currentUserId,today,search){
 const day=String(today||((typeof td==='string'&&td)||new Date().toISOString().slice(0,10))).slice(0,10),soon=taskShiftDate(day,3),uid=String(currentUserId||''),needle=taskSearchNormalize(search);
 return arr(items).filter(x=>{
  if(filter==='mine'&&(!uid||String(x.assignee||'')!==uid))return false;
  if(filter==='unassigned'&&x.assignee)return false;
  if(filter==='overdue'&&(!x.endDate||x.endDate>=day))return false;
  if(filter==='dueSoon'&&(!x.endDate||x.endDate<day||x.endDate>soon))return false;
  if(filter==='urgent'&&!['urgent','high'].includes(String(x.priority||'').toLowerCase()))return false;
  if(needle&&!taskSearchNormalize([x.title,x.project,x.status,x.priority].join(' ')).includes(needle))return false;
  return true;
 });
}
function taskCenterOwner(assignee){
 if(!assignee)return 'Chưa phân công';
 try{
  const people=typeof P!=='undefined'&&Array.isArray(P)?P:[];
  const p=people.find(x=>x&&String(x.id)===String(assignee));
  return p&&p.name?String(p.name):'Người được giao';
 }catch(_){return 'Người được giao'}
}
function taskCenterDueLabel(date,today){
 if(!date)return 'Chưa đặt hạn';
 const day=String(today||((typeof td==='string'&&td)||new Date().toISOString().slice(0,10))).slice(0,10);
 const toUtc=x=>{const p=String(x).slice(0,10).split('-').map(Number);return Date.UTC(p[0],p[1]-1,p[2])};
 const diff=Math.round((toUtc(date)-toUtc(day))/86400000);
 if(!Number.isFinite(diff))return 'Chưa đặt hạn';
 if(diff<0)return 'Quá hạn '+Math.abs(diff)+' ngày';
 if(diff===0)return 'Hạn hôm nay';
 if(diff<=3)return 'Còn '+diff+' ngày';
 const p=String(date).slice(0,10).split('-');
 return 'Hạn '+p[2]+'/'+p[1]+'/'+p[0];
}
function taskCenterItemPanel(tc){
 const filters=[['all','Tất cả'],['mine','Việc của tôi'],['unassigned','Chưa phân công'],['overdue','Quá hạn'],['dueSoon','Trong 3 ngày'],['urgent','Ưu tiên cao']];
 const selected=tc.itemFilter||'all',items=filterTaskCenterItems(tc.items,selected,typeof ME!=='undefined'&&ME?ME.id:null,tc.metrics&&tc.metrics.asOf,tc.itemSearch);
 const priorityLabel={urgent:'Khẩn cấp',high:'Cao',normal:'Thông thường',low:'Thấp'};
 const statusLabel={todo:'Chưa bắt đầu',doing:'Đang thực hiện',review:'Chờ kiểm tra',paused:'Tạm dừng'};
 const search='<div class="hr-intel-form" style="grid-template-columns:minmax(0,1fr) auto"><label>Tìm nhanh theo tên việc, nhóm hoặc trạng thái<input type="search" maxlength="120" value="'+esc(tc.itemSearch||'')+'" placeholder="Ví dụ: chấm công, hợp đồng, C&B" onchange="hx.aiTaskItemSearch(this.value)"></label><div class="hr-intel-actions" style="align-items:end"><button class="hr-intel-btn" onclick="hx.aiTaskItemSearch(&quot;&quot;)">Xóa tìm kiếm</button></div></div>';
 const body=tc.itemsLoading||tc.itemsLoadingMore?'<p>Đang tải danh sách công việc…</p>':!tc.itemsOk?'<div class="hr-intel-note">Chưa thể đọc danh sách chi tiết. Số đếm tổng hợp ở phía trên vẫn được giữ riêng; hãy thử cập nhật lại hoặc mở bảng công việc gốc.</div>':!items.length?'<div class="hr-intel-note">Không có công việc phù hợp với bộ lọc và từ khóa hiện tại.</div>':'<div style="overflow:auto"><table class="hr-intel-table"><thead><tr><th>Công việc / nhóm</th><th>Người phụ trách</th><th>Ưu tiên</th><th>Hạn xử lý</th><th>Trạng thái</th><th>Tiến độ</th></tr></thead><tbody>'+items.map(x=>'<tr><td><b>'+esc(x.title)+'</b><small style="display:block;color:var(--mu)">'+esc(x.project||'Chưa gắn nhóm / dự án')+'</small></td><td>'+esc(taskCenterOwner(x.assignee))+'</td><td>'+esc(priorityLabel[x.priority]||'Thông thường')+'</td><td>'+esc(taskCenterDueLabel(x.endDate,tc.metrics&&tc.metrics.asOf))+'</td><td>'+esc(statusLabel[x.status]||x.status)+'</td><td><b>'+x.progress+'%</b><div style="height:5px;background:var(--bd);border-radius:9px;overflow:hidden;margin-top:5px"><i style="display:block;height:100%;width:'+x.progress+'%;background:var(--ac);border-radius:9px"></i></div></td></tr>').join('')+'</tbody></table></div>';
 const more=tc.itemsHasMore?'<div class="hr-intel-actions"><button class="hr-intel-btn primary" onclick="hx.aiTaskItemsMore()" '+(tc.itemsLoadingMore?'disabled':'')+'>Tải thêm 100 công việc</button></div>':'<div class="hr-intel-note">Đã tải hết danh sách công việc đang mở theo quyền hiện tại.</div>';
 return panel('Danh sách công việc chi tiết','<p>Danh sách phân trang theo hạn xử lý; tìm kiếm hoạt động trên các mục đã tải. Mỗi trang tối đa 100 dòng. Chỉ lấy tiêu đề, nhóm, người được giao, mức ưu tiên, ngày và tiến độ; không tải ghi chú, nhãn hoặc nội dung riêng tư.</p>'+search+'<div class="hr-intel-actions">'+filters.map(f=>'<button class="hr-intel-btn '+(selected===f[0]?'primary':'')+'" onclick="hx.aiTaskItemFilter(&quot;'+f[0]+'&quot;)">'+f[1]+'</button>').join('')+'</div><div style="font-size:11px;color:var(--mu);margin:8px 0">'+(tc.itemsOk?items.length+' công việc phù hợp · '+tc.items.length+' mục đã tải'+(tc.itemsHasMore?' · còn dữ liệu phía sau':' · đã hết dữ liệu'):'Danh sách chi tiết chưa khả dụng')+'</div>'+body+(tc.itemsOk?more:'') ,'<div class="hr-intel-actions"><button class="hr-intel-btn primary" onclick="go(&quot;tasklist&quot;)">Mở bảng công việc để cập nhật</button></div>');
}
async function taskRowsOnly(table,columns,filter,orderKey,limit,offset){
 try{
  if(typeof sb==='undefined'||!sb||typeof sb.from!=='function')return {ok:false,rows:[],hasMore:false,nextOffset:Math.max(0,Number(offset)||0)};
  const cap=Math.max(1,Math.min(50,Number.isInteger(Number(limit))?Number(limit):50)),start=Math.max(0,Number.isInteger(Number(offset))?Number(offset):0);
  let q=sb.from(table).select(columns);
  if(filter)q=filter(q)||q;
  q=q.order(orderKey,{ascending:true,nullsFirst:false}).order('id',{ascending:true}).range(start,start+cap);
  const r=await q;
  if(!r||r.error||!Array.isArray(r.data))return {ok:false,rows:[],hasMore:false,nextOffset:start};
  return {ok:true,rows:r.data.slice(0,cap),hasMore:r.data.length>cap,nextOffset:start+Math.min(r.data.length,cap)};
 }catch(_){return {ok:false,rows:[],hasMore:false,nextOffset:Math.max(0,Number(offset)||0)}}
}
async function loadTaskCenterDetails(today,offsets,onlyKeys){
 const day=String(today||((typeof td==='string'&&td)||new Date().toISOString().slice(0,10))).slice(0,10),d30=taskShiftDate(day,30),pages=offsets&&typeof offsets==='object'?offsets:{};
 const specs=[
  ['approvals','appr_flows','kind,requester,created_at',q=>q.eq('status','pending'),'created_at'],
  ['leaves','leaves','user_id,from_date,to_date,created_at',q=>q.eq('status','Cho'),'created_at'],
  ['contractsExpired','contracts','user_id,type,end_date,status',q=>q.lt('end_date',day),'end_date'],
  ['contractsDue','contracts','user_id,type,end_date,status',q=>q.gte('end_date',day).lte('end_date',d30),'end_date'],
  ['documents','employee_documents','user_id,due_date,status',q=>q.neq('status','verified'),'due_date'],
  ['employeeTasks','tasks','user_id,kind,created_at',q=>q.or('done.eq.false,done.is.null'),'created_at']
 ];
 const selected=Array.isArray(onlyKeys)?specs.filter(s=>onlyKeys.includes(s[0])):specs;
 const results=await Promise.all(selected.map(async s=>[s[0],await taskRowsOnly(s[1],s[2],s[3],s[4],50,pages[s[0]]||0)]));
 const data=Object.fromEntries(results),safe=(key,map)=>data[key]&&data[key].ok?data[key].rows.map(map):[],hasMore={},nextOffsets={...pages};
 for(const s of selected){const r=data[s[0]];hasMore[s[0]]=!!(r&&r.ok&&r.hasMore);if(r&&r.ok)nextOffsets[s[0]]=r.nextOffset;}
 return {asOf:day,
  approvals:safe('approvals',x=>({kind:['leave','contract','payroll','other'].includes(x.kind)?x.kind:'other',owner:taskCenterOwner(x.requester),created_at:x.created_at})),
  leaves:safe('leaves',x=>({owner:taskCenterOwner(x.user_id),from_date:x.from_date,to_date:x.to_date,created_at:x.created_at})),
  contractsExpired:safe('contractsExpired',x=>({owner:taskCenterOwner(x.user_id),type:x.type,end_date:x.end_date,status:x.status})),
  contractsDue:safe('contractsDue',x=>({owner:taskCenterOwner(x.user_id),type:x.type,end_date:x.end_date,status:x.status})),
  documents:safe('documents',x=>({owner:taskCenterOwner(x.user_id),due_date:x.due_date,status:x.status})),
  employeeTasks:safe('employeeTasks',x=>({owner:taskCenterOwner(x.user_id),kind:x.kind,created_at:x.created_at})),
  available:Object.keys(data).filter(k=>data[k].ok),unavailable:Object.keys(data).filter(k=>!data[k].ok),hasMore,nextOffsets,loadedKeys:selected.map(s=>s[0]),ok:Object.values(data).some(x=>x.ok)};
}
function taskDetailDate(date){
 if(!date)return '—';
 const v=String(date).slice(0,10),p=v.split('-');
 return p.length===3&&p.every(Boolean)?p[2]+'/'+p[1]+'/'+p[0]:v;
}
function taskDetailTable(headers,rows){
 if(!rows.length)return '<div class="hr-intel-note">Không có mục phù hợp hoặc không có dữ liệu trong phạm vi tải.</div>';
 return '<div style="overflow:auto"><table class="hr-intel-table"><thead><tr>'+headers.map(x=>'<th>'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+rows.join('')+'</tbody></table></div>';
}
function taskDetailBlock(title,rows,headers,route){
 return panel(esc(title),taskDetailTable(headers,rows),'<div class="hr-intel-actions"><button class="hr-intel-btn" onclick="go(&quot;'+route+'&quot;)">Mở phân hệ gốc</button></div>');
}
function taskCenterDetailsPanel(tc){
 if(!tc.detailsLoaded&&!tc.detailsLoading)return panel('Danh sách hồ sơ và yêu cầu đang chờ','<p>Nạp danh sách tối giản từ các phân hệ mà quyền HR hiện tại được phép đọc. Chỉ tải tối đa 50 dòng mỗi nhóm mỗi lượt và không lấy lý do nghỉ, tên tài liệu, ghi chú, nội dung phê duyệt hoặc JSON nghiệp vụ.</p>','<div class="hr-intel-actions"><button class="hr-intel-btn primary" onclick="hx.aiTaskDetailsRefresh()">Tải chi tiết các phân hệ</button></div>');
 if(tc.detailsLoading)return panel('Danh sách hồ sơ và yêu cầu đang chờ','<p>Đang tải dữ liệu đã giới hạn trường và số dòng…</p>');
 const d=tc.details||{},approvalKinds={leave:'Yêu cầu nghỉ phép',contract:'Yêu cầu hợp đồng',payroll:'Yêu cầu tiền lương',other:'Yêu cầu nghiệp vụ'};
 const approvals=arr(d.approvals).map(x=>'<tr><td>'+esc(approvalKinds[x.kind]||'Yêu cầu nghiệp vụ')+'</td><td>'+esc(x.owner)+'</td><td>'+esc(taskDetailDate(x.created_at))+'</td><td>Đang chờ</td></tr>');
 const leaves=arr(d.leaves).map(x=>'<tr><td>'+esc(x.owner)+'</td><td>'+esc(taskDetailDate(x.from_date))+' – '+esc(taskDetailDate(x.to_date))+'</td><td>'+esc(taskDetailDate(x.created_at))+'</td><td>Đang chờ</td></tr>');
 const contracts=rows=>arr(rows).map(x=>{const type=['Thử việc','Xác định thời hạn','Không xác định thời hạn','Cộng tác viên'].includes(x.type)?x.type:'Hợp đồng';return '<tr><td>'+esc(x.owner||'Người được giao')+'</td><td>'+esc(type)+'</td><td>'+esc(taskDetailDate(x.end_date))+'</td><td>'+esc(x.status||'—')+'</td></tr>'});
 const docs=arr(d.documents).map(x=>{const status={missing:'Thiếu hồ sơ',expired:'Đã hết hạn',pending:'Chờ xác minh',verified:'Đã xác minh'}[x.status]||'Cần rà soát';return '<tr><td>'+esc(x.owner||'Người được giao')+'</td><td>'+esc(taskDetailDate(x.due_date))+'</td><td>'+esc(status)+'</td></tr>'});
 const tasks=arr(d.employeeTasks).map(x=>{const kind=x.kind==='Nhận việc'?'Checklist nhận việc':x.kind==='Nghỉ việc'?'Checklist nghỉ việc':'Checklist nhân sự';return '<tr><td>'+esc(x.owner||'Người được giao')+'</td><td>'+esc(kind)+'</td><td>'+esc(taskDetailDate(x.created_at))+'</td><td>Chưa hoàn tất</td></tr>'});
 const blocks=[
  taskDetailBlock('Phê duyệt đang chờ ('+arr(d.approvals).length+')',approvals,['Loại yêu cầu','Người yêu cầu','Ngày gửi','Trạng thái'],'approvals'),
  taskDetailBlock('Nghỉ phép đang chờ ('+arr(d.leaves).length+')',leaves,['Người yêu cầu','Khoảng nghỉ','Ngày tạo','Trạng thái'],'leave'),
  taskDetailBlock('Hợp đồng đã quá hạn ('+arr(d.contractsExpired).length+')',contracts(d.contractsExpired),['Nhân sự','Loại hợp đồng','Ngày kết thúc','Trạng thái'],'ctFlow'),
  taskDetailBlock('Hợp đồng trong 30 ngày ('+arr(d.contractsDue).length+')',contracts(d.contractsDue),['Nhân sự','Loại hợp đồng','Ngày kết thúc','Trạng thái'],'ctFlow'),
  taskDetailBlock('Hồ sơ cần rà soát ('+arr(d.documents).length+')',docs,['Nhân sự','Ngày đến hạn','Trạng thái'],'dossierQuality'),
  taskDetailBlock('Checklist nhân sự còn mở ('+arr(d.employeeTasks).length+')',tasks,['Nhân sự','Nhóm checklist','Ngày tạo','Trạng thái'],'tasklist')
 ].join('');
 const errors=arr(d.unavailable),warning=errors.length?'<div class="hr-intel-note">'+errors.length+' nguồn không trả được dữ liệu chi tiết: '+errors.map(esc).join(', ')+'. Nguồn lỗi được giữ riêng, không quy thành danh sách rỗng.</div>':'';
 const canLoadMore=Object.values(d.hasMore||{}).some(Boolean),more=canLoadMore?'<button class="hr-intel-btn primary" onclick="hx.aiTaskDetailsMore()">Tải thêm 50 mục từ các nhóm còn dữ liệu</button>':'<span class="hr-intel-note">Đã tải hết các trang hiện có của những nguồn truy cập được.</span>';
 const loaded=['approvals','leaves','contractsExpired','contractsDue','documents','employeeTasks'].reduce((n,k)=>n+arr(d[k]).length,0);
 return panel('Danh sách hồ sơ và yêu cầu đang chờ','<p>Dữ liệu chi tiết được giới hạn theo quyền RLS hiện có; phân trang 50 dòng mỗi nhóm. Các trường hiển thị không bao gồm lý do nghỉ, tên/đường dẫn tài liệu, ghi chú, số tiền, nội dung phê duyệt hoặc bước JSON.</p><div style="font-size:11px;color:var(--mu);margin:8px 0">Ngày dữ liệu: '+esc(d.asOf||'—')+' · Nguồn truy cập: '+arr(d.available).length+'/6 · Đã nạp: '+loaded+' dòng</div><div class="hr-intel-actions"><button class="hr-intel-btn" onclick="hx.aiTaskDetailsRefresh()">Tải lại từ đầu</button>'+more+'</div>')+blocks+warning;
}
async function loadTaskCenterMetrics(slaDays,today){
 const day=String(today||((typeof td==='string'&&td)||new Date().toISOString().slice(0,10))).slice(0,10);
 const sla=Math.max(1,Math.min(30,Number.isInteger(Number(slaDays))?Number(slaDays):2));
 const d3=taskShiftDate(day,3),d7=taskShiftDate(day,7),d14=taskShiftDate(day,14),d30=taskShiftDate(day,30),cutoff=taskStartOfDay(taskShiftDate(day,-sla));
 const specs=[
  ['workOpen','work_items',q=>q.in('status',TASK_ACTIVE_STATUSES)],
  ['workOverdue','work_items',q=>q.in('status',TASK_ACTIVE_STATUSES).lt('end_date',day)],
  ['workDueSoon','work_items',q=>q.in('status',TASK_ACTIVE_STATUSES).gte('end_date',day).lte('end_date',d3)],
  ['workUrgent','work_items',q=>q.in('status',TASK_ACTIVE_STATUSES).in('priority',['urgent','high'])],
  ['workUnassigned','work_items',q=>q.in('status',TASK_ACTIVE_STATUSES).is('assignee',null)],
  ['workDone','work_items',q=>q.eq('status','done')],
  ['approvalPending','appr_flows',q=>q.eq('status','pending')],
  ['approvalOverdue','appr_flows',q=>q.eq('status','pending').lt('created_at',cutoff)],
  ['leavePending','leaves',q=>q.eq('status','Cho')],
  ['contractDue30','contracts',q=>q.gte('end_date',day).lte('end_date',d30)],
  ['contractDue7','contracts',q=>q.gte('end_date',day).lte('end_date',d7)],
  ['contractExpired','contracts',q=>q.lt('end_date',day)],
  ['documentMissing','employee_documents',q=>q.eq('status','missing')],
  ['documentExpired','employee_documents',q=>q.eq('status','expired')],
  ['documentPastDue','employee_documents',q=>q.lt('due_date',day).neq('status','verified')],
  ['documentDueSoon','employee_documents',q=>q.gte('due_date',day).lte('due_date',d14).neq('status','verified')],
  ['employeeTaskOpen','tasks',q=>q.or('done.eq.false,done.is.null')]
 ];
 const rows=await Promise.all(specs.map(async s=>[s[0],await taskCountOnly(s[1],s[2])]));
 const byKey=Object.fromEntries(rows),get=k=>byKey[k]&&byKey[k].ok?byKey[k].count:null;
 return {
  asOf:day,slaApprovals:sla,
  work:{open:get('workOpen'),overdue:get('workOverdue'),dueSoon:get('workDueSoon'),urgent:get('workUrgent'),unassigned:get('workUnassigned'),done:get('workDone')},
  approvals:{pending:get('approvalPending'),overdue:get('approvalOverdue')},
  leaves:{pending:get('leavePending')},
  contracts:{due30:get('contractDue30'),due7:get('contractDue7'),expired:get('contractExpired')},
  documents:{missing:get('documentMissing'),expired:get('documentExpired'),pastDue:get('documentPastDue'),dueSoon:get('documentDueSoon')},
  employeeTasks:{open:get('employeeTaskOpen')},
  unavailable:Object.keys(byKey).filter(k=>!byKey[k].ok)
 };
}
function summarizeTaskCenter(m){
 m=m||{};
 const n=v=>Number.isFinite(v)?v:0,has=v=>v!==null&&v!==undefined;
 const w=m.work||{},a=m.approvals||{},l=m.leaves||{},c=m.contracts||{},d=m.documents||{},e=m.employeeTasks||{};
 const workLate=n(w.overdue),workNear=n(w.dueSoon),workHot=n(w.urgent),unassigned=n(w.unassigned);
 const approvalLate=n(a.overdue),approvalOpen=n(a.pending),leaveOpen=n(l.pending);
 const contractLate=n(c.expired),contractSoon=n(c.due7),contractOpen=n(c.due30);
 const docOpen=has(d.missing)&&has(d.expired)?n(d.missing)+n(d.expired):null;
 const docLate=n(d.pastDue),docSoon=n(d.dueSoon),checklistOpen=n(e.open);
 const priority=(ok,hot,late,soon,open)=>!ok?'Chưa đồng bộ':hot>0?'Khẩn':late>0?'Cao':soon>0?'Sắp hạn':open>0?'Bình thường':'Theo dõi';
 const queues=[
  {key:'approvals',title:'Phê duyệt nhiều cấp',route:'approvals',routeLabel:'Mở phê duyệt',owner:'Người duyệt hiện hành theo chuỗi phân quyền',next:'Mở hàng đợi, kiểm tra bước đang chờ và xử lý theo quyền hiện có.',open:has(a.pending)?approvalOpen:null,overdue:has(a.overdue)?approvalLate:null,dueSoon:0,unassigned:null,priority:priority(has(a.pending),0,approvalLate,0,approvalOpen),available:has(a.pending),meta:'SLA nội bộ tham khảo: '+(m.slaApprovals||2)+' ngày'},
  {key:'work',title:'Công việc được giao',route:'tasklist',routeLabel:'Mở bảng công việc',owner:'Theo trạng thái phân công trong bảng công việc',next:'Ưu tiên việc quá hạn, rà soát việc chưa phân công và cập nhật tiến độ tại bảng gốc.',open:has(w.open)?n(w.open):null,overdue:has(w.overdue)?workLate:null,dueSoon:has(w.dueSoon)?workNear:null,unassigned:has(w.unassigned)?unassigned:null,priority:priority(has(w.open),workHot,workLate,workNear,n(w.open)),available:has(w.open),meta:'Chưa phân công: '+(has(w.unassigned)?unassigned:'—')},
  {key:'leave',title:'Đề nghị nghỉ phép',route:'leave',routeLabel:'Mở nghỉ phép',owner:'Quản lý / HR theo luồng hiện tại',next:'Rà soát yêu cầu đang chờ, đối chiếu lịch và quy định trước khi phê duyệt.',open:has(l.pending)?leaveOpen:null,overdue:null,dueSoon:null,unassigned:null,priority:priority(has(l.pending),0,0,0,leaveOpen),available:has(l.pending),meta:'Đếm trạng thái chờ theo nguồn hiện có'},
  {key:'contracts',title:'Hợp đồng cần rà soát',route:'ctFlow',routeLabel:'Mở vòng đời hợp đồng',owner:'HR / người phụ trách hợp đồng',next:'Kiểm tra hợp đồng hết hạn hoặc sắp đến hạn, phụ lục và phương án gia hạn.',open:has(c.due30)&&has(c.expired)?contractOpen+contractLate:null,overdue:has(c.expired)?contractLate:null,dueSoon:has(c.due7)?contractSoon:null,unassigned:null,priority:priority(has(c.due30)&&has(c.expired),0,contractLate,contractSoon,contractOpen+contractLate),available:has(c.due30)&&has(c.expired),meta:'Cửa sổ 30 ngày; ưu tiên mốc 7 ngày'},
  {key:'documents',title:'Hồ sơ cần bổ sung / đối chiếu',route:'dossierQuality',routeLabel:'Mở chất lượng hồ sơ',owner:'HR / đầu mối quản lý hồ sơ',next:'Kiểm tra hồ sơ thiếu, trạng thái hết hạn và hạn bổ sung trong màn hình chất lượng hồ sơ.',open:docOpen,overdue:has(d.pastDue)?docLate:null,dueSoon:has(d.dueSoon)?docSoon:null,unassigned:null,priority:priority(has(docOpen),0,docLate,docSoon,n(docOpen)),available:has(d.missing)&&has(d.expired),meta:'Tín hiệu ngày hạn có thể trùng trạng thái hồ sơ'},
  {key:'employeeTasks',title:'Checklist công việc nhân sự',route:'tasklist',routeLabel:'Mở bảng công việc',owner:'HR phối hợp bộ phận tiếp nhận / bàn giao',next:'Theo dõi checklist còn mở và cập nhật tại phân hệ nguồn.',open:has(e.open)?checklistOpen:null,overdue:null,dueSoon:null,unassigned:null,priority:priority(has(e.open),0,0,0,checklistOpen),available:has(e.open),meta:'Checklist từ danh sách công việc hiện có'}
 ];
 const rank={'Khẩn':0,'Cao':1,'Sắp hạn':2,'Bình thường':3,'Theo dõi':4,'Chưa đồng bộ':5};
 queues.sort((x,y)=>(rank[x.priority]??6)-(rank[y.priority]??6)||n(y.open)-n(x.open));
 const overdueSignals=[w.overdue,a.overdue,c.expired,d.pastDue].filter(has).reduce((x,y)=>x+n(y),0);
 const waiting=[a.pending,l.pending].filter(has).reduce((x,y)=>x+n(y),0);
 const openSignals=queues.filter(q=>q.available).reduce((x,q)=>x+n(q.open),0);
 const sourcesWithWork=queues.filter(q=>q.available&&n(q.open)>0).length;
 const done=n(w.done),open=has(w.open)?n(w.open):0,completion=done+open?Math.round(done/(done+open)*100):0;
 const suggestions=[];
 if(approvalLate>0)suggestions.push({level:'Khẩn',text:approvalLate+' yêu cầu phê duyệt vượt SLA mục tiêu tham khảo.',route:'approvals'});
 if(contractLate>0)suggestions.push({level:'Khẩn',text:contractLate+' hợp đồng đã qua ngày hết hạn cần HR kiểm tra.',route:'ctFlow'});
 if(workLate>0)suggestions.push({level:'Cao',text:workLate+' công việc đã quá hạn. Mở bảng gốc để xử lý và cập nhật tiến độ.',route:'tasklist'});
 if(docLate>0||n(d.expired)>0)suggestions.push({level:'Cao',text:(docLate+n(d.expired))+' tín hiệu hồ sơ cần kiểm tra hạn hoặc trạng thái xác minh.',route:'dossierQuality'});
 if(contractSoon>0)suggestions.push({level:'Cao',text:contractSoon+' hợp đồng nằm trong cửa sổ 7 ngày. Rà soát phương án gia hạn.',route:'ctFlow'});
 if(unassigned>0)suggestions.push({level:'Bình thường',text:unassigned+' công việc chưa có người phụ trách.',route:'tasklist'});
 if(!suggestions.length)suggestions.push({level:'Theo dõi',text:'Chưa có tín hiệu ưu tiên từ các nguồn đã truy cập. Tiếp tục rà soát theo lịch.',route:'tasklist'});
 return {queues,suggestions,kpis:{sourcesWithWork,openSignals,overdueSignals,waiting,unassigned:has(w.unassigned)?unassigned:null,completion}};
}
function startTaskCenterLoad(){
 const tc=state.taskCenter;if(tc.loading)return;
 tc.loading=true;tc.itemsLoading=true;tc.itemsLoadingMore=false;tc.itemsOffset=0;tc.itemsHasMore=false;
 Promise.all([loadTaskCenterMetrics(tc.slaApprovals,typeof td==='string'?td:undefined),loadTaskCenterWorkItems(typeof td==='string'?td:undefined,100,0)]).then(([m,list])=>{
  tc.metrics=m;tc.items=list.items;tc.itemsOk=list.ok;tc.itemsOffset=list.nextOffset||0;tc.itemsHasMore=!!list.hasMore;tc.updatedAt=new Date().toISOString();
 }).catch(()=>{tc.metrics=null;tc.items=[];tc.itemsOk=false;tc.itemsHasMore=false;tc.itemsOffset=0}).finally(()=>{
  tc.loading=false;tc.itemsLoading=false;tc.loaded=true;if(state.tab==='taskcenter')draw()
 });
}
function taskQueueCard(q){
 const signals=[];
 if(q.overdue!==null)signals.push(row('Quá hạn / vượt SLA',String(q.overdue),'Trễ'));
 if(q.dueSoon!==null)signals.push(row('Sắp đến hạn',String(q.dueSoon),'Gần hạn'));
 if(q.unassigned!==null)signals.push(row('Chưa phân công',String(q.unassigned),'Điều phối'));
 if(q.meta)signals.push(row('Phạm vi',q.meta,'Nguồn'));
 const status=q.available?'Đã đọc số đếm tổng hợp':'Nguồn chưa truy cập được';
 return panel(esc(q.title),'<div style="display:flex;align-items:flex-end;justify-content:space-between;gap:10px"><div><small style="color:var(--mu)">VIỆC / TÍN HIỆU</small><div style="font-size:28px;font-weight:800;line-height:1.1;margin-top:4px">'+esc(q.available?String(q.open):'—')+'</div></div><span class="hr-intel-pill">'+esc(q.priority)+'</span></div>'+signals.join('')+row('Đầu mối xử lý',q.owner)+row('Bước tiếp theo',q.next)+row('Nguồn dữ liệu',status),'<div class="hr-intel-actions"><button class="hr-intel-btn primary" onclick="go(&quot;'+q.route+'&quot;)">'+esc(q.routeLabel)+'</button></div>');
}
function taskCenter(){
 const tc=state.taskCenter;if(!tc.loaded&&!tc.loading)startTaskCenterLoad();
 if(!tc.metrics)return panel('HR Smart Task Center',tc.loading?'<p>Đang tổng hợp số đếm từ các phân hệ được cấp quyền…</p>':'<p>Chưa có dữ liệu tổng hợp. Bấm cập nhật để thử lại.</p>','<div class="hr-intel-actions"><button class="hr-intel-btn primary" onclick="hx.aiTaskRefresh()">Cập nhật nguồn việc</button></div>');
 const model=summarizeTaskCenter(tc.metrics),k=model.kpis,filters=[['all','Tất cả'],['open','Có việc'],['overdue','Quá hạn'],['dueSoon','Sắp đến hạn'],['unassigned','Chưa phân công']],selected=tc.filter||'all';
 const cards=model.queues.filter(q=>selected==='all'||(selected==='open'&&q.available&&Number(q.open)>0)||(selected==='overdue'&&Number(q.overdue)>0)||(selected==='dueSoon'&&Number(q.dueSoon)>0)||(selected==='unassigned'&&Number(q.unassigned)>0));
 const suggestions=model.suggestions.map(s=>row(s.text,s.level,'Gợi ý')).join('');
 const updated=tc.updatedAt?new Date(tc.updatedAt).toLocaleString('vi-VN'):'—',unavailable=(tc.metrics.unavailable||[]).length;
 return '<div class="hr-intel-grid" style="grid-template-columns:repeat(auto-fit,minmax(145px,1fr))">'+
 '<div class="hr-intel-kpi"><span>Nguồn đang có việc</span><b>'+k.sourcesWithWork+'</b><small>Trong 6 nhóm nghiệp vụ</small></div>'+
 '<div class="hr-intel-kpi"><span>Lượt việc theo nguồn</span><b>'+k.openSignals+'</b><small>Các nguồn có thể trùng cùng một việc</small></div>'+
 '<div class="hr-intel-kpi"><span>Tín hiệu trễ hạn</span><b>'+k.overdueSignals+'</b><small>Quá hạn hoặc vượt SLA mục tiêu</small></div>'+
 '<div class="hr-intel-kpi"><span>Chưa phân công</span><b>'+(k.unassigned===null?'—':k.unassigned)+'</b><small>Trong bảng công việc dùng chung</small></div>'+
 '<div class="hr-intel-kpi"><span>Hoàn thành công việc</span><b>'+k.completion+'%</b><small>Chỉ tính bảng công việc dùng chung</small></div>'+
 '<div class="hr-intel-kpi"><span>Yêu cầu chờ xử lý</span><b>'+k.waiting+'</b><small>Phê duyệt và nghỉ phép</small></div></div>'+
 panel('Điều phối và SLA tham khảo','<p>SLA là mục tiêu vận hành tạm tính do HR điều chỉnh trong phiên; không thay thế thời hạn pháp luật, quy chế hoặc SLA đã được phê duyệt.</p><div class="hr-intel-form"><label>SLA mục tiêu phê duyệt (ngày)<input type="number" min="1" max="30" value="'+tc.slaApprovals+'" onchange="hx.aiTaskSla(this.value)"></label><label>Ngày dữ liệu tổng hợp<input type="text" readonly value="'+esc(tc.metrics.asOf||'')+'"></label><label>Cập nhật gần nhất<input type="text" readonly value="'+esc(updated)+'"></label></div><div class="hr-intel-actions"><button class="hr-intel-btn primary" onclick="hx.aiTaskRefresh()">Làm mới số liệu</button><button class="hr-intel-btn" onclick="go(&quot;tasklist&quot;)">Mở bảng công việc</button><button class="hr-intel-btn" onclick="go(&quot;approvals&quot;)">Mở phê duyệt</button></div>')+
 panel('Gợi ý ưu tiên tiếp theo',suggestions||row('Chưa có gợi ý','Các nguồn hiện không phát hiện việc cần xử lý.','Tốt'))+
 panel('Hộp việc tập trung','<p>Lọc theo tín hiệu để mở phân hệ nguồn. Các nhóm có thể giao nhau. Không hiển thị mã hồ sơ, UUID, ghi chú, lương hoặc nội dung đề nghị; tên người phụ trách chỉ hiện theo hồ sơ HR đã được phân quyền.</p><div class="hr-intel-actions">'+filters.map(f=>'<button class="hr-intel-btn '+(selected===f[0]?'primary':'')+'" onclick="hx.aiTaskFilter(&quot;'+f[0]+'&quot;)">'+f[1]+'</button>').join('')+'</div><div class="hr-intel-grid" style="grid-template-columns:repeat(auto-fit,minmax(245px,1fr));margin-top:12px">'+(cards.map(taskQueueCard).join('')||'<div class="hr-intel-note">Không có nhóm việc phù hợp bộ lọc hiện tại.</div>')+'</div>')+
 taskCenterItemPanel(tc)+
 taskCenterDetailsPanel(tc)+
 (unavailable?'<div class="hr-intel-note">'+unavailable+' truy vấn nguồn chưa truy cập được. Dấu “—” nghĩa là chưa có số liệu, không phải bằng 0.</div>':'')+
 '<div class="hr-intel-note">Số liệu tổng hợp dùng truy vấn count-only; danh sách chi tiết chỉ nạp theo yêu cầu, tối giản trường và tuân theo RLS. Mọi thay đổi phân công, phê duyệt, hợp đồng, nghỉ phép và hồ sơ phải thực hiện trong phân hệ gốc theo quyền hiện có.</div>';
}

const bridges={
 command:[['analytics','Dashboard'],['approvals','Phê duyệt'],['emp','Danh sách nhân sự'],['integrationHub','Trung tâm kết nối']],
 workflow:[['onboarding','Checklist nhận việc'],['offboarding','Quy trình nghỉ việc'],['ctFlow','Vòng đời hợp đồng'],['approvals','Phê duyệt']],
 quality:[['dossierQuality','Chất lượng hồ sơ'],['health','Kiểm tra hệ thống'],['hrAudit','Nhật ký HR']],
 cases:[['hxTicket','Yêu cầu hỗ trợ'],['hxIncident','Báo cáo sự cố'],['approvals','Phê duyệt']],
 documents:[['empDocs','Hồ sơ đính kèm'],['docScan','Quét tài liệu'],['archive','Lưu trữ hồ sơ'],['docReg','Sổ hợp đồng']],
 compliance:[['law','Luật và tham số'],['insurance','Hồ sơ BHXH'],['hrAudit','Nhật ký HR'],['docPol','Quy chế nội bộ']],
 planning:[['recPlan','Hoạch định nhân lực'],['departments','Phòng ban'],['org','Sơ đồ tổ chức']],
 skills:[['ldComp','Thư viện năng lực'],['training','Đào tạo'],['performance','Đánh giá hiệu suất']],
 compensation:[['grades','Thang bảng lương'],['salaryComponents','Cấu trúc lương'],['pay','Bảng lương'],['insurance','BHXH']],
 organization:[['org','Sơ đồ tổ chức'],['departments','Phòng ban'],['empMaster','Danh sách tổng hợp']],
 integrations:[['integrationHub','Trung tâm kết nối']],
 taskcenter:[['tasklist','Danh sách công việc'],['approvals','Phê duyệt'],['leave','Nghỉ phép'],['ctFlow','Vòng đời hợp đồng'],['dossierQuality','Chất lượng hồ sơ']]
};
const linksFor=k=>{const a=bridges[k]||[];return a.length?'<div class="hr-intel-panel"><h3>Liên kết đến phân hệ đang có</h3><div class="hr-intel-actions">'+a.map(x=>'<button class="hr-intel-btn" onclick="go(\''+x[0]+'\')">'+esc(x[1])+'</button>').join('')+'</div></div>':''};
const views={taskcenter:taskCenter,command,workflow,quality,cases,documents,compliance,planning,skills,recruitment,compensation,organization,integrations,roadmap:roadmapView};
function render(){css();return '<div class="hr-intel"><div class="hr-intel-hero"><div style="font-size:10px;letter-spacing:.14em;font-weight:800;opacity:.8;margin-bottom:8px">HR INTELLIGENCE SUITE · PHASE 1</div><h2>Trung tâm điều hành nhân sự</h2><p>Điều hành, tự động hóa, kiểm soát chất lượng và hoạch định nhân lực trong một không gian thống nhất. Tác vụ nhạy cảm luôn cần HR xác nhận.</p></div><div class="hr-intel-tabs">'+tabs.map(t=>'<button class="hr-intel-tab '+(state.tab===t[0]?'active':'')+'" onclick="hx.aiTab(\''+t[0]+'\')"><i class="ti '+t[3]+'"></i> '+((typeof LANG!=='undefined'&&LANG==='en')?t[2]:t[1])+'</button>').join('')+'</div>'+views[state.tab]()+linksFor(state.tab)+'<div style="font-size:10px;color:var(--mu);text-align:right">Read-only by default · Human approval required</div></div>'}
window.HRIntelligenceSuite={render,loadTaskCenterMetrics,loadTaskCenterWorkItems,loadTaskCenterDetails,filterTaskCenterItems,summarizeTaskCenter,summarizeSkills,summarizeWorkforceScenario,summarizeRecruitment,summarizeCompliance};
window.hx=window.hx||{};
Object.assign(window.hx,{
 aiTab:k=>{if(views[k]){state.tab=k;if(k==='cases')startCaseCenterLoad()}draw()},
 aiWorkflowDraft:id=>{const w=flows.find(x=>x[0]===id);if(!w)return;let d=state.workflowDrafts.find(x=>x.id===id);if(!d){d={id:w[0],title:w[1],trigger:w[3],owner:'HR',sla:2,steps:['Tiếp nhận yêu cầu','HR kiểm tra hồ sơ','Trình phê duyệt','Thông báo kết quả']};state.workflowDrafts.push(d)}state.activeWorkflowId=id;draw()},
 aiWorkflowEdit:id=>{if(state.workflowDrafts.some(x=>x.id===id)){state.activeWorkflowId=id;draw()}},
 aiWorkflowSave:()=>{const d=state.workflowDrafts.find(x=>x.id===state.activeWorkflowId);if(!d)return;const title=$('ai-wf-title')?.value.trim(),sla=Number($('ai-wf-sla')?.value);if(!title||!Number.isInteger(sla)||sla<1||sla>365){alert('Tên quy trình và SLA 1–365 ngày là bắt buộc.');return}d.title=title;d.trigger=$('ai-wf-trigger')?.value||d.trigger;d.owner=$('ai-wf-owner')?.value||'HR';d.sla=sla;if(!Array.isArray(d.steps)||!d.steps.length){alert('Cần ít nhất một bước xử lý.');return}if(d.steps.length>50||d.steps.some(x=>!String(x).trim()||String(x).length>160)){alert('Quy trình phải có 1–50 bước; mỗi bước tối đa 160 ký tự.');return}if(state.workflowDrafts.some(x=>x.id!==d.id&&x.title.trim().toLowerCase()===title.toLowerCase())){alert('Tên quy trình đã được sử dụng trong danh sách bản nháp.');return}state.workflowPreview=null;draw()},
 aiWorkflowDraftIndex:i=>{const w=flows[i];if(w)window.hx.aiWorkflowDraft(w[0])},
 aiWorkflowEditIndex:i=>{const d=state.workflowDrafts[i];if(d)window.hx.aiWorkflowEdit(d.id)},
 aiWorkflowDuplicateIndex:i=>{const d=state.workflowDrafts[i];if(d)window.hx.aiWorkflowDuplicate(d.id)},
 aiWorkflowDeleteIndex:i=>{const d=state.workflowDrafts[i];if(d)window.hx.aiWorkflowDelete(d.id)},
 aiWorkflowAddStep:()=>{const d=state.workflowDrafts.find(x=>x.id===state.activeWorkflowId),input=$('ai-wf-new-step'),value=(input?.value||'').trim();if(!d||!value)return;if(d.steps.length>=50){alert('Mỗi quy trình tối đa 50 bước.');return}d.steps.push(value.slice(0,160));draw()},
 aiWorkflowRemoveStep:i=>{const d=state.workflowDrafts.find(x=>x.id===state.activeWorkflowId);if(!d||!Number.isInteger(i)||i<0||i>=d.steps.length)return;d.steps.splice(i,1);draw()},
 aiWorkflowMoveStep:(i,delta)=>{const d=state.workflowDrafts.find(x=>x.id===state.activeWorkflowId),to=i+delta;if(!d||!Number.isInteger(i)||to<0||to>=d.steps.length)return;[d.steps[i],d.steps[to]]=[d.steps[to],d.steps[i]];draw()},
 aiWorkflowDuplicate:id=>{const d=state.workflowDrafts.find(x=>x.id===id);if(!d)return;const copy={...d,id:d.id+'-copy-'+Date.now(),title:(d.title+' (bản sao)').slice(0,100),steps:[...d.steps]};state.workflowDrafts.push(copy);state.activeWorkflowId=copy.id;draw()},
 aiWorkflowDelete:id=>{if(!state.workflowDrafts.some(x=>x.id===id))return;if(!confirm('Xóa bản nháp quy trình này?'))return;state.workflowDrafts=state.workflowDrafts.filter(x=>x.id!==id);if(state.activeWorkflowId===id)state.activeWorkflowId=null;draw()},
 aiWorkflowValidate:()=>{const d=state.workflowDrafts.find(x=>x.id===state.activeWorkflowId);if(!d)return;const title=($('ai-wf-title')?.value||d.title).trim(),sla=Number($('ai-wf-sla')?.value??d.sla),trigger=$('ai-wf-trigger')?.value||d.trigger,owner=$('ai-wf-owner')?.value||d.owner,steps=arr(d.steps).map(x=>String(x).trim()).filter(Boolean),errors=[],warnings=[];if(!title)errors.push('Tên quy trình không được để trống.');if(!Number.isInteger(sla)||sla<1||sla>365)errors.push('SLA phải là số nguyên từ 1 đến 365 ngày.');if(!steps.length)errors.push('Quy trình cần ít nhất một bước.');if(steps.length>50)errors.push('Quy trình vượt quá giới hạn 50 bước.');if(steps.some(x=>x.length>160))errors.push('Có bước vượt quá 160 ký tự.');if(new Set(steps.map(x=>x.toLocaleLowerCase())).size!==steps.length)warnings.push('Có bước trùng nội dung; hãy kiểm tra thứ tự và khả năng lặp.');if(state.workflowDrafts.some(x=>x.id!==d.id&&x.title.trim().toLocaleLowerCase()===title.toLocaleLowerCase()))warnings.push('Tên quy trình trùng với một bản nháp khác.');if(!trigger||!owner)errors.push('Cần chọn điều kiện kích hoạt và vai trò phụ trách.');if(steps.some(x=>/tự động duyệt|auto.?approve|tự động chốt|tự động thanh toán/i.test(x)))warnings.push('Có bước mang tính quyết định/phê duyệt tự động; cần thiết kế lại theo nguyên tắc HR xác nhận.');state.workflowPreview={id:d.id,title,sla,trigger,owner,steps,errors,warnings};draw()},
 aiWorkflowClose:()=>{state.activeWorkflowId=null;draw()},
 aiWorkflowExport:()=>{const d=state.workflowDrafts.find(x=>x.id===state.activeWorkflowId);if(!d)return;const payload={schema_version:1,workflow:d,exported_at:new Date().toISOString(),execution_enabled:false};const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json;charset=utf-8'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='hr-workflow-'+d.id+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)},

 aiWorkflowImport:()=>{const input=$('ai-wf-import-json'),result=parseWorkflowImport(input?.value||'',state.workflowDrafts);if(!result.ok){alert(result.error);return}state.workflowDrafts.push(result.draft);state.activeWorkflowId=result.draft.id;state.workflowPreview=null;if(input)input.value='';draw();alert('Đã nhập bản nháp "'+result.draft.title+'". Quy trình chưa được kích hoạt.')},

 aiCaseAdd:()=>go('hxTicket'),
 aiCaseRefresh:()=>startCaseCenterLoad(true),
 aiCaseFilter:k=>{if(['all','new','doing','done','no'].includes(k)){state.caseCenter.filter=k;draw()}},
 aiCaseSearch:v=>{state.caseCenter.search=String(v||'').slice(0,100);draw()},
 aiPlan:(k,v)=>{const bounds={headcount:[0,100000],cost:[0,1e9],growth:[-100,300],attrition:[0,100],hiring:[0,100000],costIncrease:[-50,200]};if(!Object.prototype.hasOwnProperty.call(bounds,k))return;const n=Number(v);if(Number.isFinite(n))state.planning[k]=Math.max(bounds[k][0],Math.min(bounds[k][1],n));},
 aiTaskRefresh:()=>{const tc=state.taskCenter;tc.loaded=false;tc.metrics=null;tc.items=[];tc.itemsOk=false;tc.itemsOffset=0;tc.itemsHasMore=false;startTaskCenterLoad()},
 aiTaskFilter:k=>{if(['all','open','overdue','dueSoon','unassigned'].includes(k)){state.taskCenter.filter=k;draw()}},
 aiTaskItemFilter:k=>{if(['all','mine','unassigned','overdue','dueSoon','urgent'].includes(k)){state.taskCenter.itemFilter=k;draw()}},
 aiTaskItemSearch:v=>{state.taskCenter.itemSearch=String(v||'').slice(0,120);draw()},
 aiTaskItemsMore:()=>{const tc=state.taskCenter;if(tc.itemsLoadingMore||!tc.itemsHasMore)return;tc.itemsLoadingMore=true;draw();loadTaskCenterWorkItems(tc.metrics&&tc.metrics.asOf,100,tc.itemsOffset).then(list=>{if(list.ok){tc.items=tc.items.concat(list.items);tc.itemsOffset=list.nextOffset||tc.itemsOffset;tc.itemsHasMore=!!list.hasMore;tc.itemsOk=true}}).catch(()=>{}).finally(()=>{tc.itemsLoadingMore=false;if(state.tab==='taskcenter')draw()})},
 aiTaskDetailsRefresh:()=>{const tc=state.taskCenter;if(tc.detailsLoading)return;tc.detailsLoading=true;tc.detailsLoaded=true;tc.details=null;draw();loadTaskCenterDetails(typeof td==='string'?td:undefined,{}).then(d=>{tc.details=d}).catch(()=>{tc.details={unavailable:['all'],available:[],approvals:[],leaves:[],contractsExpired:[],contractsDue:[],documents:[],employeeTasks:[],hasMore:{},nextOffsets:{}}}).finally(()=>{tc.detailsLoading=false;if(state.tab==='taskcenter')draw()})},
 aiTaskDetailsMore:()=>{const tc=state.taskCenter,d=tc.details||{},keys=Object.keys(d.hasMore||{}).filter(k=>d.hasMore[k]);if(tc.detailsLoading||!keys.length)return;tc.detailsLoading=true;draw();loadTaskCenterDetails(typeof td==='string'?td:undefined,d.nextOffsets||{},keys).then(next=>{const merged={...d,...next,hasMore:{...(d.hasMore||{}),...(next.hasMore||{})},nextOffsets:{...(d.nextOffsets||{}),...(next.nextOffsets||{})}};for(const key of ['approvals','leaves','contractsExpired','contractsDue','documents','employeeTasks']){merged[key]=keys.includes(key)&&next.available.includes(key)?arr(d[key]).concat(arr(next[key])):arr(d[key])}merged.available=Array.from(new Set(arr(d.available).filter(k=>!keys.includes(k)).concat(arr(next.available))));merged.unavailable=Array.from(new Set(arr(d.unavailable).filter(k=>!keys.includes(k)).concat(arr(next.unavailable))));tc.details=merged}).catch(()=>{}).finally(()=>{tc.detailsLoading=false;if(state.tab==='taskcenter')draw()})},
 aiTaskSla:v=>{const n=Number(v);if(!Number.isInteger(n)||n<1||n>30)return;state.taskCenter.slaApprovals=n;state.taskCenter.loaded=false;state.taskCenter.metrics=null;startTaskCenterLoad()},
 aiPlanApply:()=>draw()
});
})();