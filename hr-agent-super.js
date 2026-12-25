/* HR Super Agent — local, permission-aware skill orchestration.
   No external AI API, no network access, no direct database writes.
   Read-only composition is allowlisted; sensitive and mutating steps require a separate user action. */
(()=> {
'use strict';
const A=window.hxAgent;
if(!A||typeof A.registerSkill!=='function'||typeof A.resolveSkill!=='function'||typeof A.runSkill!=='function')return;
const norm=s=>String(s==null?'':s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[đĐ]/g,'d').toLowerCase().replace(/\s+/g,' ').trim();
const tx=(vi,en)=>(typeof LANG!=='undefined'?LANG:window.LANG)==='en'?en:vi;
const ID='super-agent-orchestrate';
const SAFE_READ_ONLY=new Set([
 'report',
 'legal-library-search',
 'law-knowledge',
 'social-insurance-preview',
 'pit-preview',
 'gross-net-preview',
 'overtime-preview',
 'bhxh-registration-deadline',
 'hr-2027-readiness',
 'holiday-2027-preview'
]);
const AGENTS=[
 {id:'cb-payroll',label:()=>tx('Chuyên viên C&B & tiền lương','C&B and Payroll Specialist'),scope:()=>tx('Lương, thu nhập, thuế TNCN và ước tính làm thêm giờ.','Payroll, compensation, personal income tax and overtime estimates.'),skills:['pay','payroll-preview','gross-net-preview','pit-preview','overtime-preview']},
 {id:'talent',label:()=>tx('Chuyên viên tuyển dụng & hội nhập','Talent Acquisition and Onboarding Specialist'),scope:()=>tx('Phỏng vấn, tuyển chọn và kế hoạch nhận việc.','Interviewing, selection and onboarding plans.'),skills:['interview','onboarding']},
 {id:'insurance-legal',label:()=>tx('Chuyên viên BHXH & pháp lý','Social Insurance and HR Legal Specialist'),scope:()=>tx('Tra cứu văn bản, BHXH/BHYT/BHTN, thời hạn và lịch tuân thủ.','Legal research, social/health/unemployment insurance, deadlines and compliance calendar.'),skills:['law-knowledge','legal-library-search','social-insurance-preview','bhxh-registration-deadline','hr-2027-readiness','holiday-2027-preview']},
 {id:'hr-operations',label:()=>tx('Chuyên viên vận hành nhân sự','HR Operations Specialist'),scope:()=>tx('Nghỉ phép, chấm công, hợp đồng, chính sách và tác vụ HR thường ngày.','Leave, attendance, contracts, policies and day-to-day HR operations.'),skills:['leave-new','approve','leave-balance','off','my-leave','check','att','expiring','policy','person','help']},
 {id:'people-analytics',label:()=>tx('Chuyên viên phân tích nhân sự','People Analytics Specialist'),scope:()=>tx('Báo cáo tổng hợp và chỉ số nhân sự theo quyền hiện có.','Aggregate HR reporting and people metrics within existing permissions.'),skills:['report']},
 {id:'governance-control',label:()=>tx('Chuyên viên kiểm soát & tuân thủ','HR Governance and Control Specialist'),scope:()=>tx('Biểu mẫu đánh giá, rà soát quy trình và kiểm soát nội bộ HR.','Performance review templates, process review and HR internal controls.'),skills:['review']}
];
function specialistFor(step){
 const profile=AGENTS.find(x=>x.skills.includes(step&&step.id));
 return profile||{id:'general',label:()=>tx('Điều phối chung','General coordination'),scope:()=>tx('Nhiệm vụ chưa có hồ sơ chuyên viên riêng.','No dedicated specialist profile is mapped to this task.'),skills:[]};
}
function specialistLabel(step){return tx('Chuyên viên phụ trách','Assigned specialist')+': '+specialistFor(step).label();}
const MAX_STEPS=5;
const MEMORY_TTL=10*60*1000;
const CONTINUE_QUERY=/^(tiep tuc|lam tiep|continue|next steps|resume)(?: nua)?$/;
const SUMMARY_QUERY=/(tom tat (ket qua )?(vua roi|gan day)|ket qua vua roi|ban vua lam gi|what did you do|summarize last|last result)/;
function sessionKey(){
 let who='anonymous',role='guest';
 try{if(typeof ME!=='undefined'&&ME){who=String(ME.id||'user');role=String(ME.role||'user')}}catch(_){}
 return who+'|'+role+'|'+String((typeof LANG!=='undefined'?LANG:window.LANG)||'vi');
}
let session={key:sessionKey(),at:0,last:[],continuation:[]};
function sessionState(){
 const key=sessionKey(),now=Date.now();
 if(session.key!==key||(session.at&&now-session.at>MEMORY_TTL))session={key,at:0,last:[],continuation:[]};
 return session;
}
function remember(steps,append){
 const state=sessionState();
 const fresh=(steps||[]).map(x=>({id:x.id,label:x.label,status:x.status||'unknown'}));
 state.last=(append?state.last:[]).concat(fresh).slice(-(MAX_STEPS*2));
 state.at=Date.now();
}
function memorySummary(){
 const state=sessionState();
 if(!state.last.length)return {text:tx('Trong phiên này chưa có kế hoạch Super Agent gần đây để tóm tắt. Hãy gửi một yêu cầu mới hoặc giao nhiều việc trong cùng câu.','There is no recent Super Agent plan in this session to summarize. Send a new request or delegate multiple tasks in one sentence.')};
 const names=state.last.map((x,i)=>(i+1)+'. '+x.label+' — '+(x.status==='done'?tx('hoàn tất','completed'):x.status==='review'?tx('cần rà soát','review needed'):x.status==='pending'?tx('chờ thao tác riêng','separate action pending'):x.status==='blocked'?tx('bị chặn quyền','permission blocked'):tx('chưa hoàn tất','not completed'))).join('\n');
 return {text:tx('Tóm tắt kế hoạch gần nhất trong bộ nhớ tạm của phiên (chỉ lưu tên kỹ năng và trạng thái, không lưu kết quả hay dữ liệu nhân viên):','Summary of the latest plan in temporary session memory (skill names and statuses only; no results or employee data are stored):')+'\n'+names,
 rows:[[tx('Bước đã ghi nhận','Steps recorded'),state.last.length],[tx('Bước đọc/tính toán còn chờ','Safe steps waiting'),state.continuation.length]]};
}
const CONNECTOR=/;\s*|\n+|,\s*(?=(?:hay |vui long |xem |kiem tra |tim |tra cuu |bao cao |liet ke |ai |cho biet |tinh |mo |doi chieu |review |check |and |please ))|\s+(?:sau do|dong thoi|roi|tiep theo|and then|then|also|va|and)\s+/gi;
const CAPABILITY_QUERY=/(super agent|super super|tro ly toan nang|tro ly thong minh|co the lam gi|nang luc|capabilities|how do you work|ban lam duoc gi)/;
function cleanPart(value){
 return String(value||'').replace(/^[\s,;.!?]+|[\s,;.!?]+$/g,'')
  .replace(/^(?:hay|vui long|lam on|dong thoi|sau do|tiep theo|roi)\s+/i,'').trim();
}
function resolve(part){
 const hit=A.resolveSkill(part,[ID]);
 return hit?{part,id:hit.id,label:hit.label||hit.id,role:hit.role||'all',authorized:hit.authorized!==false}: {part,id:null,label:'',role:'',authorized:false};
}
function splitCandidates(raw){
 const candidates=[];
 const original=norm(raw);
 if(!original)return candidates;
 candidates.push([original]);
 const separators=[
  /;\s*|\n+/g,
  /\s+(?:sau đó|đồng thời|rồi|tiếp theo|and then|then|also|và|and)\s+/gi,
  /,\s*(?=(?:hãy |vui lòng |xem |kiểm tra |tìm |tra cứu |báo cáo |liệt kê |ai |cho biết |tính |mở |đối chiếu |review |check |and |please ))/gi,
  /[|]\s*/g
 ];
 separators.forEach(re=>{
  const parts=original.split(re).map(cleanPart).filter(x=>x.length>=3);
  if(parts.length>1)candidates.push(parts);
 });
 const compound=original.split(CONNECTOR).map(cleanPart).filter(x=>x.length>=3);
 if(compound.length>1)candidates.push(compound);
 return candidates;
}
function makePlan(raw){
 let best=null,bestScore=-1;
 for(const parts of splitCandidates(raw)){
  if(parts.length<2)continue;
  const allSteps=parts.map(resolve);
  const ids=new Set(allSteps.filter(x=>x.id).map(x=>x.id));
  const matched=allSteps.filter(x=>x.id).length;
  const score=matched*10+ids.size*6-(allSteps.length-matched)*2+Math.min(parts.length,MAX_STEPS);
  if(matched>=2&&score>bestScore){best={steps:allSteps.slice(0,MAX_STEPS),total:parts.length,remainder:allSteps.slice(MAX_STEPS)};bestScore=score}
 }
 return best;
}
function summarize(result){
 if(result==null)return '';
 if(typeof result==='string')return result;
 const lines=[];
 if(result.text)lines.push(String(result.text));
 if(Array.isArray(result.rows))result.rows.forEach(row=>{
  if(Array.isArray(row))lines.push(String(row[0])+': '+String(row[1]));
 });
 return lines.join('\n');
}
function qualityCheck(result){
 if(result==null||result===false)return {ok:false,review:false,reason:tx('Kỹ năng không trả về kết quả.','The skill returned no result.')};
 if(typeof result==='string'&&!result.trim())return {ok:false,review:false,reason:tx('Kết quả trống.','The result is empty.')};
 if(typeof result==='object'&&(result.error||result.ok===false))return {ok:false,review:false,reason:String(result.error||result.message||tx('Kỹ năng báo không thành công.','The skill reported failure.'))};
 const visible=typeof result==='string'?result.trim():[
  result.text||'',
  ...(Array.isArray(result.rows)?result.rows.flatMap(x=>Array.isArray(x)?x:[]):[]),
  ...(Array.isArray(result.items)?result.items.map(x=>x&&x.text||''):[])
 ].join(' ').trim();
 if(!visible)return {ok:false,review:false,reason:tx('Kết quả không có nội dung để kiểm tra.','The result has no visible content to validate.')};
 const incomplete=/(chua du tham so|thieu tham so|khong tim thay|chua xac dinh|chua san sang|khong the tinh|khong duoc tinh|can doi chieu|can xac minh|not found|not available|missing parameter|could not calculate)/i.test(norm(visible));
 return {ok:true,review:incomplete,reason:incomplete?tx('Kết quả có cảnh báo/thiếu thông tin; cần rà soát trước khi áp dụng.','The result contains warnings or missing information; review before applying.'):''};
}
function whySelected(step){
 if(/legal|holiday|readiness/.test(step.id))return tx('Lý do: câu hỏi chứa nội dung văn bản/quy định HR.','Why: the request concerns HR legislation or compliance.');
 if(/social-insurance|pit|gross-net|overtime|deadline/.test(step.id))return tx('Lý do: kỹ năng tính toán/ước tính phù hợp với dữ liệu đầu vào.','Why: this calculation skill matches the supplied inputs.');
 if(step.id==='report')return tx('Lý do: yêu cầu báo cáo tổng hợp nhân sự.','Why: this is an aggregate HR reporting request.');
 return tx('Lý do: khớp câu kích hoạt của kỹ năng đã đăng ký.','Why: it matches the registered skill trigger.');
}
function capabilityResult(){
 const catalog=typeof A.catalog==='function'?A.catalog():[];
 const groups=[
  {label:tx('Điều phối & báo cáo','Orchestration & reporting'),ids:catalog.filter(x=>['report','hr-2027-readiness'].includes(x.id))},
  {label:tx('Pháp luật & tính toán','Legal & calculators'),ids:catalog.filter(x=>/legal|social-insurance|pit-preview|gross-net|overtime|bhxh-registration|holiday/.test(x.id))},
  {label:tx('Nghiệp vụ HR','HR operations'),ids:catalog.filter(x=>/leave|approve|attendance|payroll|pay$|contract|onboarding|interview|person|policy|review|expiring/.test(x.id))}
 ];
 const items=groups.filter(g=>g.ids.length).map(g=>({text:g.label+': '+g.ids.map(x=>x.label).join(' · ')}));
  const available=new Set(catalog.map(x=>x.id));
  AGENTS.forEach(agent=>{
   const skills=agent.skills.filter(id=>available.has(id));
   if(skills.length)items.push({text:agent.label()+' — '+agent.scope()+' '+tx('Kỹ năng: ','Skills: ')+skills.map(id=>(catalog.find(x=>x.id===id)||{}).label||id).join(' · ')});
  });
 return {
  text:tx('HR Super Agent hiện điều phối các kỹ năng đã được tích hợp trong HR Portal; không tự tạo quyền mới hay tự hành động ngoài phạm vi người đăng nhập. Có thể giao nhiều việc trong một câu. Các bước đọc/tính toán thuộc danh sách an toàn sẽ được phối hợp; thao tác duyệt, thay đổi hoặc dữ liệu cá nhân nhạy cảm cần mở riêng và xác nhận.','HR Super Agent orchestrates skills already integrated in HR Portal; it does not create new permissions or act outside the signed-in user’s scope. You can delegate multiple tasks in one request. Allowlisted read/calculation steps can be composed; approvals, changes and sensitive personal data require a separate action and confirmation.'),
  rows:[[tx('Kỹ năng đang khả dụng','Available skills'),catalog.length],[tx('Số bước tối đa mỗi lượt','Maximum steps per request'),MAX_STEPS],[tx('Chạy kết hợp tự động','Automatic composition'),'Chỉ đọc / tính toán an toàn · Read/calculation only']],
  items,
  buttons:[{label:tx('Thử điều phối nhiều việc','Try multi-task orchestration'),run:()=>A.ask(tx('Tra cứu Điều 28 Luật BHXH năm 2027 và tính OT 4 giờ ngày thường trên lương 20.000.000 đồng','Search Article 28 of the 2027 Social Insurance Law and estimate 4 weekday overtime hours on a 20,000,000 VND wage'))}]
 };
}
async function orchestrate(raw){
 const state=sessionState(),query=norm(raw);
 if(SUMMARY_QUERY.test(query))return memorySummary();
 let plan;
 if(CONTINUE_QUERY.test(query)){
  if(!state.continuation.length)return {text:tx('Không có bước đọc/tính toán nào đang chờ tiếp tục trong phiên này. Bạn có thể gửi lại yêu cầu trước đó.','There are no pending safe read/calculation steps to continue in this session. You can resend the previous request.')};
  const queued=state.continuation.splice(0,MAX_STEPS);
  plan={steps:queued.map(resolve),total:queued.length+state.continuation.length,remainder:state.continuation.map(resolve),continued:true};
 }else{
  plan=makePlan(raw);
 }
 if(!plan)return capabilityResult();
 const total=plan.steps.length,items=[],remembered=[],stats={done:0,review:0,approval:0,denied:0,unknown:0,error:0};
 for(let i=0;i<total;i++){
  const step=plan.steps[i],prefix=tx('Bước '+(i+1),'Step '+(i+1));
  const specialist=step.id?specialistLabel(step):'';
  if(!step.id){
   stats.unknown++;
   items.push({text:prefix+' · '+tx('Chưa nhận diện được kỹ năng','No matching skill')+'\n'+step.part+'\n'+tx('Chưa chạy bước này. Hãy diễn đạt bằng tên nghiệp vụ hoặc tách thành yêu cầu riêng.','This step was not run. Use a clearer HR task name or submit it separately.')});
   remembered.push({id:'unknown',label:tx('Nhiệm vụ chưa nhận diện','Unmatched task'),status:'blocked'});
   continue;
  }
  if(!step.authorized){
   stats.denied++;
   items.push({text:prefix+' · '+tx('Cần quyền phù hợp','Permission required')+'\n'+specialist+'\n'+tx('Hồ sơ chuyên viên chỉ định tuyến nghiệp vụ; không cấp quyền. Tài khoản hiện tại không có quyền chạy bước này. Không truy cập dữ liệu.','The current account is not authorized for this step. No data was accessed.')});
   remembered.push({id:step.id,label:step.label,status:'blocked'});
   continue;
  }
  if(!SAFE_READ_ONLY.has(step.id)){
   stats.approval++;
   items.push({
    text:prefix+' · '+step.label+' — '+tx('Cần thao tác riêng','Separate action required')+'\n'+specialist+'\n'+tx('Hồ sơ chuyên viên không thay thế quyền hay xác nhận. Bước này có thể đọc dữ liệu cá nhân, duyệt hoặc thay đổi dữ liệu. Super Agent không tự chạy trong chuỗi đa bước. Bạn có thể mở riêng để kiểm tra và xác nhận theo luồng hiện có.','This step may access personal data, approve or change records. The Super Agent will not run it inside a multi-step chain. Open it separately to review and confirm through the existing workflow.'),
    buttons:[{label:tx('Mở bước này','Open this step'),run:()=>A.ask(step.part)}]
   });
   remembered.push({id:step.id,label:step.label,status:'pending'});
   continue;
  }
  try{
   const result=await A.runSkill(step.id,step.part);
   const quality=qualityCheck(result),summary=summarize(result);
   if(quality.ok){stats.done++;if(quality.review)stats.review++}else stats.error++;
   const status=!quality.ok?'blocked':quality.review?'review':'done';
   items.push({
    text:prefix+' · '+step.label+' — '+(quality.ok?tx('Đã chạy','Executed'):tx('Kết quả không hợp lệ','Invalid result'))+'\n'+specialist+'\n'+whySelected(step)+'\n'+(summary||quality.reason||tx('Không có nội dung.','No content.'))+(quality.review?'\n⚠ '+quality.reason:''),
    buttons:result&&Array.isArray(result.buttons)?result.buttons:[]
   });
   remembered.push({id:step.id,label:step.label,status});
   if(result&&Array.isArray(result.items)){
    result.items.slice(0,8).forEach(child=>{
     items.push({text:'↳ '+String(child.text||''),buttons:Array.isArray(child.buttons)?child.buttons:[]});
    });
   }
  }catch(error){
   stats.error++;
   remembered.push({id:step.id,label:step.label,status:'blocked'});
   items.push({text:prefix+' · '+step.label+' — '+tx('Lỗi bước','Step failed')+'\n'+specialist+'\n'+String(error&&error.message||error)});
  }
 }
 const safeRemainder=(plan.remainder||[]).filter(x=>x&&x.id&&x.authorized&&SAFE_READ_ONLY.has(x.id)).map(x=>x.part);
 const restrictedRemainder=(plan.remainder||[]).filter(x=>!x||!x.id||!x.authorized||!SAFE_READ_ONLY.has(x.id));
 state.continuation=safeRemainder.slice(0,MAX_STEPS);
 remember(remembered,!!plan.continued);
 if(restrictedRemainder.length)items.push({text:tx('Còn '+restrictedRemainder.length+' bước chưa được đưa vào chuỗi tự động vì cần quyền, kiểm tra hoặc xác nhận riêng. Hãy gửi từng yêu cầu riêng để xem xét.','There are '+restrictedRemainder.length+' remaining steps not included in automatic continuation because they require permissions, review or separate confirmation. Submit them individually for review.')});
 const wasTruncated=plan.total>(plan.continued?MAX_STEPS:MAX_STEPS);
 return {
  text:tx('Đã lập kế hoạch và điều phối '+total+' bước qua các hồ sơ chuyên viên nghiệp vụ. Đây là định tuyến quy tắc trên kỹ năng có sẵn, không phải các mô hình AI độc lập. Kết quả được kiểm tra cơ bản; bước nhạy cảm hoặc có khả năng ghi dữ liệu vẫn cần thao tác riêng.','Planned and routed '+total+' steps through specialist profiles. This is deterministic routing over existing skills, not independent AI models. Results receive a basic check; sensitive or potentially mutating steps still require a separate action.'),
  rows:[
   [tx('Đã hoàn tất','Completed'),stats.done],
   [tx('Cần rà soát kết quả','Needs review'),stats.review],
   [tx('Chờ thao tác riêng','Separate action required'),stats.approval],
   [tx('Bị chặn do quyền','Permission blocked'),stats.denied],
   [tx('Chưa nhận diện','Unmatched'),stats.unknown],
   [tx('Lỗi/kết quả trống','Errors/empty'),stats.error],
   [tx('Chuyên viên đã tham gia','Specialists involved'),Array.from(new Set(remembered.filter(x=>x.id!=='unknown').map(x=>specialistFor(x).label()))).join(' · ')||tx('Chưa xác định','Not identified')]
  ],
  items,
  ...(wasTruncated&&state.continuation.length?{buttons:[{label:tx('Tiếp tục các bước an toàn còn lại','Continue remaining safe steps'),run:()=>A.ask(tx('tiếp tục','continue'))}]}:{})
 };
}
const compound=q=>{
 const query=norm(q);
 if(CONTINUE_QUERY.test(query)||SUMMARY_QUERY.test(query))return true;
 const plan=makePlan(q);
 return !!plan&&plan.steps.filter(x=>x.id).length>=2;
};
A.registerSkill({
 id:ID,
 priority:true,
 n:['HR Super Agent – điều phối nhiều việc','HR Super Agent – multi-task orchestration'],
 d:['Phân rã yêu cầu, định tuyến kỹ năng, phối hợp kết quả và khóa an toàn các bước nhạy cảm','Decompose requests, route skills, combine results and gate sensitive actions'],
 ex:['Báo cáo nhân sự và tra cứu Điều 28 Luật BHXH 2027'],
 role:'all',
 m:q=>CAPABILITY_QUERY.test(norm(q))||compound(q),
 run:orchestrate
});
})();
