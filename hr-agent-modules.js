/* Kỹ năng HR Agent cho các mảng còn lại (tuyển dụng, đào tạo, tài sản, công việc, đơn từ, tiện ích).
   Chỉ đọc, theo quyền RLS của người đăng nhập. Thêm mảng mới = thêm một dòng vào SPEC. */
(()=>{
'use strict';
const A=window.hxAgent;
if(!A||typeof A.registerSkill!=='function')return;
const norm=s=>String(s==null?'':s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[đĐ]/g,'d').toLowerCase().replace(/\s+/g,' ').trim();
const tx=(vi,en)=>(typeof LANG!=='undefined'?LANG:window.LANG)==='en'?en:vi;
const fd=k=>k?String(k).slice(0,10).split('-').reverse().join('/'):'';
const canGo=r=>!!ROUTES[r]&&!(window.hxHidden&&window.hxHidden.has(r))&&(!ROUTES[r].mgmt||hr()||(isManager()&&MANAGER_ALLOWED.has(r)));
const openBtn=r=>canGo(r)?{label:tx('Mở trang','Open page'),run:()=>{A.close();go(r)}}:null;
const PEND=['pending','submitted','Cho','open','todo','new','draft'];
const DONE=['done','completed','approved','Duyet','closed','paid','resolved','returned','hired'];
const ST={pending:'Chờ duyệt',submitted:'Đã gửi',approved:'Đã duyệt',rejected:'Từ chối',Cho:'Chờ duyệt',Duyet:'Đã duyệt',Tu:'Từ chối',todo:'Cần làm',doing:'Đang làm',in_progress:'Đang làm',done:'Xong',completed:'Hoàn thành',open:'Đang mở',closed:'Đã đóng',draft:'Nháp',active:'Đang hoạt động',paid:'Đã chi',cancelled:'Đã hủy',resolved:'Đã xử lý',new:'Mới',no:'Từ chối',planned:'Kế hoạch',scheduled:'Đã lên lịch',enrolled:'Đã ghi danh',withdrawn:'Đã rút'};
const stOf=r=>r.status!=null&&r.status!==''?String(r.status):r.st?String(r.st):r.stage?String(r.stage):r.done===true?'done':r.done===false?'todo':'';
const stLabel=s=>(typeof LANG!=='undefined'&&LANG!=='en'&&ST[s])||s||'—';
const who=id=>(P.find(e=>String(e.id)===String(id))||{}).name||'';
const uidOf=r=>r.user_id||r.assignee||r.employee_id||null;
const dateOf=r=>r.exp||r.due_date||r.end_date||r.scheduled_at||r.work_day||r.start_date||r.date||r.requested_on||r.created_at||'';
/* skill: [id, câu kích hoạt, tên, bảng, trang, quyền, ví dụ] */
const SPEC=[
['mod-candidates',/ung vien|candidate/,'Ứng viên','candidates','rc','hr','Còn mấy ứng viên chờ phỏng vấn'],
['mod-recruit',/(yeu cau|nhu cau|vi tri dang) tuyen|dang tuyen|tuyen dung/,'Yêu cầu tuyển dụng','recruitment_requests','rc','hr','Đang tuyển vị trí nào'],
['mod-interviews',/(lich|buoi|sap).{0,10}phong van|phong van (nao|hom|tuan|sap)/,'Lịch phỏng vấn','interviews','interviews','mg','Lịch phỏng vấn sắp tới'],
['mod-training',/khoa (hoc|dao tao)|dao tao|training/,'Khóa đào tạo','training_courses','training','all','Khóa đào tạo nào đang mở'],
['mod-assets',/tai san|laptop|may tinh|man hinh|thiet bi|dang giu|cap phat|asset/,'Tài sản','assets','as','all','Ai đang giữ laptop'],
['mod-tasks',/nhiem vu|\btask|checklist (nhan viec|nghi viec)/,'Nhiệm vụ nhận/nghỉ việc','tasks','tk','all','Nhiệm vụ của tôi'],
['mod-work',/cong viec|viec (cua|qua han|tre)|du an|deadline/,'Công việc','work_items','tasklist','all','Công việc quá hạn'],
['mod-ot',/(don|danh sach|dang ky) (tang ca|ot|lam them)|tang ca (cua|thang|cho)|gio tang ca (cua|thang)/,'Đơn tăng ca','overtime_records','overtime','all','Đơn tăng ca của tôi'],
['mod-advance',/tam ung|salary advance/,'Tạm ứng','salary_advances','advances','all','Tạm ứng đang chờ'],
['mod-bonus',/\bkpi\b|tien thuong|khen thuong/,'Thưởng KPI','kpi_bonuses','bonuses','all','Tiền thưởng của tôi'],
['mod-adjust',/(dieu chinh|giai trinh) cong/,'Điều chỉnh công','attendance_adjustments','attAdjust','all','Giải trình công đang chờ'],
['mod-swap',/doi ca/,'Đổi ca','shift_swap_requests','shiftSwaps','all','Đơn đổi ca'],
['mod-shift',/ca lam|lich ca|phan ca/,'Phân ca','shift_assignments','shifts','all','Lịch ca của tôi'],
['mod-offboard',/offboarding|ban giao nghi viec/,'Việc khi nghỉ việc','offboarding_tasks','offboarding','mg','Offboarding đang làm'],
['mod-review',/(ket qua|diem|lich su) danh gia/,'Đánh giá','reviews','rv','all','Điểm đánh giá của tôi'],
['mod-insurance',/ho so (bhxh|bao hiem|che do)/,'Hồ sơ bảo hiểm','insurance_cases','insurance','all','Hồ sơ bảo hiểm đang chờ'],
['mod-docs',/giay to|ho so con thieu|ho so nhan su/,'Giấy tờ nhân viên','employee_documents','emp','all','Giấy tờ của tôi'],
['mod-ticket',/(yeu cau|phieu) ho tro|ticket/,'Yêu cầu hỗ trợ','hx:ticket','hxTicket','all','Yêu cầu hỗ trợ đang mở'],
['mod-incident',/su co/,'Báo cáo sự cố','hx:incident','hxIncident','all','Sự cố đang mở'],
['mod-supply',/van phong pham|vat tu/,'Văn phòng phẩm','hx:supply','hxSupply','all','Đề nghị văn phòng phẩm'],
['mod-meal',/suat an|bao com|dang ky com|bua an/,'Đăng ký suất ăn','hx:meal','hxMeal','all','Suất ăn đã đăng ký'],
['mod-book',/dat (phong|xe)|phong hop/,'Đặt phòng, xe','hx:book','hxBook','all','Lịch đặt phòng họp'],
['mod-handover',/ban giao/,'Bàn giao công việc','hx:hand','hxHand','all','Bàn giao của tôi'],
['mod-travel',/cong tac/,'Tạm ứng, công tác phí','hx:expense','hxExp','all','Công tác phí đang chờ'],
['mod-cert',/chung chi|giay phep hanh nghe/,'Chứng chỉ, giấy phép','hx:cert','hxCert','all','Chứng chỉ sắp hết hạn'],
['mod-health',/kham suc khoe|tiem (chung|phong|vaccine)/,'Khám sức khỏe, tiêm chủng','hx:health','hxHealth','all','Khám sức khỏe của tôi'],
['mod-duty',/lich truc|truc (hom|tuan|dem)/,'Lịch trực','hx:duty','hxDuty','all','Lịch trực tuần này']
];
/* Mảng nhạy cảm: chỉ hiện nội dung của chính mình, còn lại chỉ đếm số. */
const PRIVATE=['hx:ticket','hx:incident','hx:health'];
const COND=/^(xin|tao|gui|them|sua|xoa|duyet) |luat|nghi dinh|toi da|bao nhieu phan tram/;

async function rowsOf(table){
 if(table.startsWith('hx:')){
  const r=await sb.from('hx_records').select('id,kind,user_id,data,created_at').eq('kind',table.slice(3)).limit(500);
  if(r.error)throw new Error(r.error.message);
  return (r.data||[]).map(x=>Object.assign({},x.data||{},{user_id:x.user_id,created_at:x.created_at}));
 }
 if(typeof DB!=='undefined'&&Array.isArray(DB[table])&&DB[table].length)return DB[table];
 const r=await sb.from(table).select('*').limit(500);
 if(r.error)throw new Error(r.error.message);
 return r.data||[];
}
function peopleIn(q){
 if(/cua (toi|minh)\b|\btoi (dang|co)\b/.test(q))return [ME];
 const full=P.filter(e=>e.name&&(' '+q+' ').includes(' '+norm(e.name)+' '));
 if(full.length)return full;
 const m=q.match(/(?:cua|cho) (?:anh |chi |ban |em )?([a-z]+(?: [a-z]+){0,3})$/);
 return m?P.filter(e=>(' '+norm(e.name)+' ').includes(' '+m[1]+' ')):[];
}
async function query(spec,q){
 const [,,title,table,route]=spec;
 let rows;
 try{rows=await rowsOf(table)}
 catch(e){return {text:tx('Chưa đọc được dữ liệu '+title+': ','Could not read '+title+': ')+(e.message||e),buttons:[openBtn(route)]}}
 /* Người không phải HR/quản lý chỉ thấy dòng của mình (ngoài lớp RLS). */
 if(!hr()&&!isManager())rows=rows.filter(r=>uidOf(r)?String(uidOf(r))===String(ME.id):table==='training_courses');
 const notes=[];
 const people=peopleIn(q);
 if(people.length){const ids=new Set(people.map(e=>String(e.id)));rows=rows.filter(r=>ids.has(String(uidOf(r))));notes.push(people.length===1?people[0].name:people.length+tx(' người khớp tên',' matching names'))}
 if(table==='assets'){const w=['laptop','man hinh','dien thoai','may in','xe'].find(k=>new RegExp('\\b'+k+'\\b').test(q));if(w){rows=rows.filter(r=>norm(r.name).includes(w));notes.push(w)}}
 if(table==='candidates'){
  const s=/cho phong van|phong van/.test(q)?'rc_interview':/offer|de nghi nhan/.test(q)?'rc_offer':/moi\b/.test(q)?'rc_new':null;
  if(s){const want=[I18N.vi[s],I18N.en&&I18N.en[s],s].filter(Boolean);rows=rows.filter(r=>want.includes(r.stage));notes.push(t(s))}
 }else if(/dang cho|cho duyet|chua (xong|duyet|xu ly)|dang mo/.test(q)){rows=rows.filter(r=>PEND.includes(stOf(r))||/^(doing|in_progress)$/.test(stOf(r)));notes.push(tx('đang chờ/đang mở','pending/open'))}
 if(/qua han|tre han|overdue/.test(q)){rows=rows.filter(r=>{const d=String(r.due_date||r.end_date||'').slice(0,10);return d&&d<td&&!DONE.includes(stOf(r))});notes.push(tx('quá hạn','overdue'))}
 else if(/sap het han/.test(q)){const lim=new Date(td+'T12:00:00');lim.setDate(lim.getDate()+60);const max=iso(lim);rows=rows.filter(r=>{const d=String(r.exp||r.expiry_date||r.expires_on||r.expire||r.valid_to||r.end_date||'').slice(0,10);return d&&d>=td&&d<=max});notes.push(tx('hết hạn trong 60 ngày','expiring in 60 days'))}
 const head=title+(notes.length?' ('+notes.join(', ')+')':'');
 if(!rows.length)return {text:head+': '+tx('không có dòng nào trong dữ liệu bạn được xem.','nothing in the data you can see.'),buttons:[openBtn(route)]};
 const by={};rows.forEach(r=>{const k=stOf(r);if(k){const l=stLabel(k);by[l]=(by[l]||0)+1}});
 const hide=PRIVATE.includes(table);
 const list=(hide?rows.filter(r=>String(uidOf(r))===String(ME.id)):rows).slice(0,8).map(r=>{
  const label=r.name||r.title||r.fullname||r.item||r.course_name||r.position||r.period||r.type||r.document_type||'';
  const parts=[label,who(uidOf(r)),fd(dateOf(r)),stOf(r)?stLabel(stOf(r)):'',r.amount?Math.round(+r.amount).toLocaleString('vi-VN')+' ₫':'',r.score!=null&&r.score!==''?tx('điểm ','score ')+r.score:''];
  return {text:'• '+parts.filter(Boolean).join(' · ')};
 });
 return {text:head+': '+rows.length+tx(' dòng',' records')+(!hide&&rows.length>8?tx(' (hiện 8 dòng đầu)',' (first 8)'):''),rows:Object.entries(by),items:list,buttons:[openBtn(route)]};
}
const allowed=role=>role==='all'||hr()||(role==='mg'&&isManager());
SPEC.forEach(spec=>{
 const [id,re,title,,,role,ex]=spec;
 A.registerSkill({id,n:[title,title],d:['Tra số lượng, trạng thái, danh sách: '+title.toLowerCase(),'Counts, status and list'],ex:[ex,ex],
  role:role==='all'?undefined:role,
  m:q=>re.test(q)&&!COND.test(q),
  run:q=>allowed(role)?query(spec,q):{text:tx('Việc này cần quyền quản lý/HR.','This needs manager or HR access.')}});
});
A.registerSkill({id:'mod-overview',priority:true,n:['Việc cần xử lý','To-do overview'],d:['Gom số việc đang chờ ở mọi mảng','Pending items across modules'],ex:['Hôm nay có gì cần xử lý','What needs attention'],
 m:q=>/(hom nay|tuan nay|hien tai).{0,20}(can (lam|xu ly)|co gi|viec gi)|tong quan (cong viec|viec|he thong)|viec ton dong/.test(q),
 run:async()=>{
  const mine=r=>hr()||isManager()||String(uidOf(r))===String(ME.id);
  const out=[['Đơn nghỉ chờ duyệt',L.filter(l=>l.status==='Cho'&&mine(l)).length,'leave']];
  for(const [,,title,table,route,role] of SPEC){
   if(!allowed(role)||['training_courses','assets','reviews','shift_assignments','employee_documents','kpi_bonuses','candidates'].includes(table))continue;
   try{const n=(await rowsOf(table)).filter(r=>mine(r)&&PEND.concat('doing','in_progress').includes(stOf(r))).length;if(n)out.push([title,n,route])}catch(e){}
  }
  const rows=out.filter(x=>x[1]);
  return {text:rows.length?tx('Đang chờ xử lý:','Waiting for action:'):tx('Không có việc nào đang chờ.','Nothing is waiting.'),rows:rows.map(x=>[x[0],x[1]]),buttons:rows.slice(0,6).map(x=>canGo(x[2])?{label:x[0],run:()=>{A.close();go(x[2])}}:null)};
 }
});
})();
