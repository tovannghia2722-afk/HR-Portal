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
 'social-insurance-preview',
 'pit-preview',
 'gross-net-preview',
 'overtime-preview',
 'bhxh-registration-deadline',
 'hr-2027-readiness',
 'holiday-2027-preview'
]);
const MAX_STEPS=5;
const CONNECTOR=/;\s*|\n+|,\s*(?=(?:hay |xem |kiem tra |tim |tra cuu |bao cao |liet ke |ai |cho biet |tinh |mo |doi chieu |review |check |and |please ))|\s+(?:sau do|dong thoi|roi|tiep theo|and then|then|also|va|and)\s+/gi;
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
 const original=String(raw||'').trim();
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
 const compound=original.split(/;\s*|\n+|,\s*(?=(?:hãy |vui lòng |xem |kiểm tra |tìm |tra cứu |báo cáo |liệt kê |ai |cho biết |tính |mở |đối chiếu |review |check |and |please ))|\s+(?:sau đó|đồng thời|rồi|tiếp theo|and then|then|also|và|and)\s+/gi).map(cleanPart).filter(x=>x.length>=3);
 if(compound.length>1)candidates.push(compound);
 return candidates;
}
function makePlan(raw){
 let best=null,bestScore=-1;
 for(const parts of splitCandidates(raw)){
  if(parts.length<2)continue;
  const steps=parts.slice(0,MAX_STEPS).map(resolve);
  const ids=new Set(steps.filter(x=>x.id).map(x=>x.id));
  const matched=steps.filter(x=>x.id).length;
  const score=matched*10+ids.size*6-(steps.length-matched)*2+Math.min(parts.length,MAX_STEPS);
  if(ids.size>=2&&score>bestScore){best={steps,total:parts.length};bestScore=score}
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
function capabilityResult(){
 const catalog=typeof A.catalog==='function'?A.catalog():[];
 const groups=[
  {label:tx('Điều phối & báo cáo','Orchestration & reporting'),ids:catalog.filter(x=>['report','hr-2027-readiness'].includes(x.id))},
  {label:tx('Pháp luật & tính toán','Legal & calculators'),ids:catalog.filter(x=>/legal|social-insurance|pit-preview|gross-net|overtime|bhxh-registration|holiday/.test(x.id))},
  {label:tx('Nghiệp vụ HR','HR operations'),ids:catalog.filter(x=>/leave|approve|attendance|payroll|pay$|contract|onboarding|interview|person|policy|review|expiring/.test(x.id))}
 ];
 const items=groups.filter(g=>g.ids.length).map(g=>({text:g.label+': '+g.ids.map(x=>x.label).join(' · ')}));
 return {
  text:tx('HR Super Agent hiện điều phối các kỹ năng đã được tích hợp trong HR Portal; không tự tạo quyền mới hay tự hành động ngoài phạm vi người đăng nhập. Có thể giao nhiều việc trong một câu. Các bước đọc/tính toán thuộc danh sách an toàn sẽ được phối hợp; thao tác duyệt, thay đổi hoặc dữ liệu cá nhân nhạy cảm cần mở riêng và xác nhận.','HR Super Agent orchestrates skills already integrated in HR Portal; it does not create new permissions or act outside the signed-in user’s scope. You can delegate multiple tasks in one request. Allowlisted read/calculation steps can be composed; approvals, changes and sensitive personal data require a separate action and confirmation.'),
  rows:[[tx('Kỹ năng đang khả dụng','Available skills'),catalog.length],[tx('Số bước tối đa mỗi lượt','Maximum steps per request'),MAX_STEPS],[tx('Chạy kết hợp tự động','Automatic composition'),'Chỉ đọc / tính toán an toàn · Read/calculation only']],
  items,
  buttons:[{label:tx('Thử điều phối nhiều việc','Try multi-task orchestration'),run:()=>A.ask(tx('Tra cứu Điều 28 Luật BHXH năm 2027 và tính OT 4 giờ ngày thường trên lương 20.000.000 đồng','Search Article 28 of the 2027 Social Insurance Law and estimate 4 weekday overtime hours on a 20,000,000 VND wage'))}]
 };
}
async function orchestrate(raw){
 const plan=makePlan(raw);
 if(!plan)return capabilityResult();
 const total=plan.steps.length,items=[],stats={done:0,approval:0,denied:0,unknown:0,error:0};
 for(let i=0;i<total;i++){
  const step=plan.steps[i],prefix=tx('Bước '+(i+1),'Step '+(i+1));
  if(!step.id){
   stats.unknown++;
   items.push({text:prefix+' · '+tx('Chưa nhận diện được kỹ năng','No matching skill')+'\n'+step.part+'\n'+tx('Chưa chạy bước này. Hãy diễn đạt bằng tên nghiệp vụ hoặc tách thành yêu cầu riêng.','This step was not run. Use a clearer HR task name or submit it separately.')});
   continue;
  }
  if(!step.authorized){
   stats.denied++;
   items.push({text:prefix+' · '+tx('Cần quyền phù hợp','Permission required')+'\n'+tx('Tài khoản hiện tại không có quyền chạy bước này. Không truy cập dữ liệu.','The current account is not authorized for this step. No data was accessed.')});
   continue;
  }
  if(!SAFE_READ_ONLY.has(step.id)){
   stats.approval++;
   items.push({
    text:prefix+' · '+step.label+' — '+tx('Cần thao tác riêng','Separate action required')+'\n'+tx('Bước này có thể đọc dữ liệu cá nhân, duyệt hoặc thay đổi dữ liệu. Super Agent không tự chạy trong chuỗi đa bước. Bạn có thể mở riêng để kiểm tra và xác nhận theo luồng hiện có.','This step may access personal data, approve or change records. The Super Agent will not run it inside a multi-step chain. Open it separately to review and confirm through the existing workflow.'),
    buttons:[{label:tx('Mở bước này','Open this step'),run:()=>A.ask(step.part)}]
   });
   continue;
  }
  try{
   const result=await A.runSkill(step.id,step.part);
   stats.done++;
   const summary=summarize(result);
   items.push({
    text:prefix+' · '+step.label+' — '+tx('Hoàn tất','Completed')+'\n'+(summary||tx('Đã chạy xong, không có nội dung tóm tắt.','Completed with no summary.')),
    buttons:result&&Array.isArray(result.buttons)?result.buttons:[]
   });
   if(result&&Array.isArray(result.items)){
    result.items.slice(0,8).forEach(child=>{
     items.push({text:'↳ '+String(child.text||''),buttons:Array.isArray(child.buttons)?child.buttons:[]});
    });
   }
  }catch(error){
   stats.error++;
   items.push({text:prefix+' · '+step.label+' — '+tx('Lỗi bước','Step failed')+'\n'+String(error&&error.message||error)});
  }
 }
 const wasTruncated=plan.total>MAX_STEPS;
 return {
  text:tx('Đã lập kế hoạch và phối hợp '+total+' bước. Các bước chỉ đọc/tính toán được thực hiện trong phạm vi quyền hiện tại; bước nhạy cảm, không rõ quyền hoặc có khả năng ghi dữ liệu được tách riêng.','Planned and coordinated '+total+' steps. Read/calculation steps ran within the current permissions; sensitive, unauthorized or potentially mutating steps were separated.'),
  rows:[
   [tx('Đã hoàn tất','Completed'),stats.done],
   [tx('Chờ bạn mở/xác nhận','Awaiting your action'),stats.approval],
   [tx('Bị chặn do quyền','Permission blocked'),stats.denied],
   [tx('Chưa nhận diện','Unmatched'),stats.unknown],
   [tx('Lỗi','Errors'),stats.error]
  ],
  items,
  ...(wasTruncated?{buttons:[{label:tx('Gửi tiếp phần còn lại','Submit remaining tasks'),run:()=>A.ask(plan.steps.slice(MAX_STEPS).map(x=>x.part).join(' và '))}]}:{})
 };
}
const compound=q=>{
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
