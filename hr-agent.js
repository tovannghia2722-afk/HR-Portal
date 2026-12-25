/* HR Agent: trợ lý chạy ngay trong trình duyệt, không gọi AI bên ngoài.
   Mỗi việc là một "skill" (tên, mô tả, quyền, câu kích hoạt, hàm chạy).
   Cách chia skill tham khảo anthropics/knowledge-work-plugins (human-resources, Apache-2.0).
   Chỉ dùng dữ liệu app đã tải theo quyền (RLS) của người đăng nhập; mọi thao tác ghi đều phải bấm Xác nhận. */
(()=>{
const tx=(vi,en)=>LANG==="en"?en:vi;
const norm=s=>String(s==null?"":s).normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[đĐ]/g,"d").toLowerCase().replace(/\s+/g," ").trim();
const fd=k=>k?k.split("-").reverse().join("/"):"";
const money=n=>Math.round(+n||0).toLocaleString("vi-VN")+" ₫";
const addDays=(k,n)=>{const d=new Date(k+"T12:00:00");d.setDate(d.getDate()+n);return iso(d)};
const off=r=>!!(window.hxHidden&&window.hxHidden.has(r));
const allowed=r=>!!ROUTES[r]&&!off(r)&&(!ROUTES[r].mgmt||hr()||(isManager()&&MANAGER_ALLOWED.has(r)));
const active=()=>P.filter(e=>typeof empIsActive==="function"?empIsActive(e):true);
const person=id=>P.find(e=>String(e.id)===String(id))||{name:"?"};
const stName=s=>({Cho:tx("Chờ duyệt","Pending"),Duyet:tx("Đã duyệt","Approved"),Tu:tx("Từ chối","Declined")}[s]||s);

/* ---------- đọc ngày, người ---------- */
const WD={"2":1,hai:1,"3":2,ba:2,"4":3,tu:3,"5":4,nam:4,"6":5,sau:5,"7":6,bay:6};
function dates(q){
  const out=[],now=new Date(td+"T12:00:00");
  const push=(i,d,m,y)=>{let Y=+y||now.getFullYear();if(Y<100)Y+=2000;const x=new Date(Y,m-1,d,12);if(x.getMonth()!==m-1)return;if(!y&&iso(x)<addDays(td,-60))x.setFullYear(Y+1);out.push([i,iso(x)])};
  for(const m of q.matchAll(/(?<![\d/])(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/g))push(m.index,+m[1],+m[2],m[3]);
  for(const m of q.matchAll(/ngay (\d{1,2}) thang (\d{1,2})(?: nam (\d{4}))?/g))push(m.index,+m[1],+m[2],m[3]);
  for(const m of q.matchAll(/hom nay|today/g))out.push([m.index,td]);
  for(const m of q.matchAll(/ngay mai|tomorrow|(?<!ngay )\bmai\b/g))out.push([m.index,addDays(td,1)]);
  for(const m of q.matchAll(/ngay kia|ngay mot\b/g))out.push([m.index,addDays(td,2)]);
  for(const m of q.matchAll(/(?:\bthu (2|3|4|5|6|7|hai|ba|tu|nam|sau|bay)\b|chu nhat)( tuan (?:sau|toi))?/g)){
    const want=m[1]?WD[m[1]]:0,cur=now.getDay();let n;
    if(m[2]){const toMon=((8-cur)%7)||7;n=toMon+(want===0?6:want-1)}else n=(want-cur+7)%7||7;
    out.push([m.index,addDays(td,n)]);
  }
  return out.sort((a,b)=>a[0]-b[0]).map(x=>x[1]);
}
function findPeople(q){
  const list=P.map(e=>[e,norm(e.name)]).filter(x=>x[1]);
  const full=list.filter(x=>(" "+q+" ").includes(" "+x[1]+" "));
  if(full.length){const n=Math.max(...full.map(x=>x[1].length));return full.filter(x=>x[1].length===n).map(x=>x[0])}
  const m=q.match(/(?:cua|nhan vien|tim|thong tin|ho so|cho|of|find) (?:nhan vien |ban |anh |chi |em )?([a-z0-9 ]{2,})$/);
  if(!m)return [];
  const k=m[1].trim();if(/^(toi|minh|me|thang \d+)$/.test(k))return [];
  return list.filter(x=>(" "+x[1]+" ").includes(" "+k+" ")).map(x=>x[0]);
}

/* ---------- kết quả ---------- */
const R=(text,o)=>Object.assign({text},o||{});
const openBtn=(r,label)=>allowed(r)?{label:label||tx("Mở trang","Open page"),run:()=>{close();go(r)}}:null;
const copyBtn=body=>({label:tx("Sao chép","Copy"),run:async()=>{try{await navigator.clipboard.writeText(body);bot(R(tx("Đã sao chép.","Copied.")))}catch(e){bot(R(tx("Trình duyệt không cho sao chép, hãy bôi đen rồi chép.","Copy was blocked; select the text and copy it.")))}}});
function confirmCard(text,rows,doIt){
  let used1=false;
  return R(text,{rows,buttons:[
    {label:tx("Xác nhận","Confirm"),primary:true,run:async()=>{if(used1)return;used1=true;try{const msg=await doIt();bot(R(msg))}catch(e){bot(R(tx("Không thực hiện được: ","Could not do it: ")+(e&&e.message||e)))}}},
    {label:tx("Hủy","Cancel"),run:()=>{if(used1)return;used1=true;bot(R(tx("Đã hủy, chưa ghi gì.","Cancelled. Nothing was saved.")))}}]});
}
async function write(p){const r=await p;if(r&&r.error)throw new Error(r.error.message);await load();return r}

/* ---------- nghỉ phép ---------- */
const TYPES=[["type_sick",/om\b|benh|sick/],["type_unpaid",/khong luong|unpaid/],["type_maternity",/thai san|sinh con|maternity/],["type_wedding",/cuoi|ket hon|wedding/],["type_bereave",/hieu|tang\b|ma chay|bereave/],["type_annual",/./]];
let pending=null;
function leaveDraft(q,raw){
  const prev=pending;pending=null;
  const d=Object.assign({},prev||{});
  const why=raw.match(/(?:vì|do|lý do|vi|ly do|because)\s*:?\s+(.+)$/i);
  if(why)d.reason=why[1].trim();
  const body=why?norm(raw.slice(0,why.index)):q;
  const ds=dates(body),n=body.match(/(\d{1,2}) ngay(?! \d)/);
  const ty=TYPES.find(x=>x[1].test(norm(raw)))[0];
  if(!d.type||ty!=="type_annual")d.type=ty;
  if(ds.length){d.from=ds[0];d.to=ds[1]||ds[0];
    if(!ds[1]&&n&&+n[1]>1&&+n[1]<=60){let k=d.from,c=dl(k,k).length;while(c<+n[1]){k=addDays(k,1);c+=dl(k,k).length}d.to=k}}
  if(!d.from){pending=d;return R(tx("Bạn muốn nghỉ ngày nào? Ví dụ: mai, thứ 6 tuần sau, 05/01, từ 5/1 đến 7/1. (Gõ \"hủy\" để bỏ)","Which date? For example: tomorrow, 05/01, from 5/1 to 7/1. (Type \"cancel\" to stop)"))}
  const check=()=>{
    if(d.to<d.from)return tx("Ngày kết thúc đang trước ngày bắt đầu.","The end date is before the start date.");
    const days=dl(d.from,d.to).length;
    if(!days)return tx("Khoảng ngày này chỉ có ngày nghỉ cuối tuần hoặc lễ.","That range has only weekends or holidays.");
    if(L.some(l=>l.user_id==ME.id&&l.status!="Tu"&&l.from_date<=d.to&&l.to_date>=d.from))return tx("Bạn đã có đơn trùng ngày này.","You already have a request on these dates.");
    if(d.type==="type_annual"&&days>QUOTA-used(ME.id))return tx(`Không đủ phép năm: cần ${days}, còn ${QUOTA-used(ME.id)}.`,`Not enough annual leave: need ${days}, have ${QUOTA-used(ME.id)}.`);
    return "";
  };
  const bad=check();
  if(bad){pending={type:d.type,reason:d.reason};return R(bad+tx(" Bạn chọn ngày khác nhé."," Try another date."),{buttons:[openBtn("leave")]})}
  const reason=d.reason||"";
  return confirmCard(tx("Mình chuẩn bị gửi đơn này, bạn kiểm tra rồi xác nhận:","Please check this request, then confirm:"),
    [[tx("Loại","Type"),t(d.type)],[tx("Từ ngày","From"),fd(d.from)],[tx("Đến ngày","To"),fd(d.to)],[tx("Số ngày làm việc","Working days"),dl(d.from,d.to).length],[tx("Lý do","Reason"),reason||"—"]],
    async()=>{const b=check();if(b)throw new Error(b);await write(sb.from("leaves").insert({type:I18N.vi[d.type],from_date:d.from,to_date:d.to,reason}));return tx("Đã gửi đơn. Trạng thái: chờ duyệt.","Request sent. Status: pending.")});
}

/* ---------- danh sách skill ---------- */
const S=[
{id:"leave-new",n:["Xin nghỉ phép","Request leave"],d:["Soạn đơn từ một câu, bạn xác nhận rồi gửi","Draft from one sentence, you confirm"],ex:["Xin nghỉ ngày mai vì việc gia đình","Request leave tomorrow"],
 m:q=>/(xin|tao|gui|dang ky|request|apply).{0,20}(nghi|phep|leave)|^nghi (phep |om )?(ngay |hom |mai|thu |tu |\d)/.test(q)&&!/(ai |danh sach|bao nhieu|con lai|lich su)/.test(q),
 run:leaveDraft},
{id:"approve",n:["Duyệt đơn nghỉ","Approve leave"],d:["Xem và duyệt đơn đang chờ","Review pending requests"],role:"mg",ex:["Đơn nào đang chờ duyệt","Pending approvals"],
 m:q=>/cho duyet|can duyet|duyet don|viec can xu ly|pending|approv/.test(q),
 run:()=>{
  const w=L.filter(l=>l.status=="Cho"&&l.user_id!=ME.id);
  const more=[["overtime_records","overtime",tx("Tăng ca","Overtime")],["salary_advances","advances",tx("Tạm ứng","Advances")],["attendance_adjustments","attAdjust",tx("Điều chỉnh công","Adjustments")],["shift_swap_requests","shiftSwaps",tx("Đổi ca","Shift swaps")]]
   .map(([k,r,n])=>({r,n,c:(DB[k]||[]).filter(x=>["pending","submitted","Cho"].includes(x.status)).length})).filter(x=>x.c&&hr()&&allowed(x.r));
  const items=w.slice(0,6).map(l=>({text:`${person(l.user_id).name} · ${l.type} · ${fd(l.from_date)}${l.to_date!==l.from_date?" → "+fd(l.to_date):""}`,buttons:hr()?[["Duyet",tx("Duyệt","Approve")],["Tu",tx("Từ chối","Decline")]].map(([s,label])=>({label,run:()=>bot(confirmCard(`${label}: ${person(l.user_id).name}, ${fd(l.from_date)} → ${fd(l.to_date)}?`,null,async()=>{const r=await write(sb.from("leaves").update({status:s}).eq("id",l.id).eq("status","Cho").select("id"));if(r.data&&!r.data.length)return tx("Đơn này đã được xử lý hoặc bạn không có quyền.","Already handled, or you lack permission.");return tx("Đã cập nhật đơn.","Request updated.")}))})):[]}));
  return R(w.length?tx(`${w.length} đơn nghỉ đang chờ duyệt${w.length>6?" (hiện 6 đơn mới nhất)":""}:`,`${w.length} leave requests pending${w.length>6?" (latest 6)":""}:`):tx("Không có đơn nghỉ nào đang chờ.","No pending leave requests."),
   {items,rows:more.map(x=>[x.n,x.c]),buttons:[openBtn("leave",tx("Mở trang nghỉ phép","Open leave")),...more.map(x=>openBtn(x.r,x.n))]});
 }},
{id:"leave-balance",n:["Ngày phép còn lại","Leave balance"],d:["Phép năm còn lại và đã dùng","Annual leave left and used"],ex:["Tôi còn bao nhiêu ngày phép","My leave balance"],
 m:q=>/(con|bao nhieu|so du|balance|left).{0,20}(phep|leave)|(phep|leave).{0,25}(con|balance|left)/.test(q),
 run:q=>{const f=hr()?findPeople(q):[];if(f.length>1)return choose(f,"phép còn lại của");const e=f[0]||ME,total=12+(+e.carry||0),u=used(e.id);
  return R(tx(`${e===ME?"Bạn":e.name} còn ${total-u} ngày phép năm.`,`${e===ME?"You have":e.name+" has"} ${total-u} annual leave days left.`),{rows:[[tx("Được hưởng","Entitled"),total],[tx("Đã dùng / đang chờ","Used / pending"),u]],buttons:[openBtn("leave")]})}},
{id:"off",n:["Ai đang nghỉ","Who is off"],d:["Người nghỉ hôm nay hoặc ngày bạn hỏi","People off on a date"],ex:["Ai nghỉ hôm nay","Who is off tomorrow"],
 m:q=>/\bai\b.{0,15}nghi|nghi (hom nay|ngay mai)\??$|danh sach nghi|who.{0,8}(off|leave)/.test(q),
 run:q=>{const day=dates(q)[0]||td,src=(C&&C.length?C:L).filter(l=>l.status=="Duyet"&&dl(l.from_date,l.to_date).includes(day));
  const names=[...new Set(src.map(l=>String(l.user_id)))].map(id=>person(id).name==="?"?(src.find(l=>String(l.user_id)===id).name||"?"):person(id).name);
  return R(names.length?tx(`Ngày ${fd(day)} có ${names.length} người nghỉ:`,`${names.length} off on ${fd(day)}:`):tx(`Ngày ${fd(day)} không có ai nghỉ (theo đơn đã duyệt bạn được xem).`,`Nobody is off on ${fd(day)} (approved requests you can see).`),{rows:names.slice(0,15).map((n,i)=>[i+1,n]),buttons:[openBtn("cal",tx("Mở lịch nghỉ","Open calendar"))]})}},
{id:"my-leave",n:["Đơn của tôi","My requests"],d:["Trạng thái đơn nghỉ đã gửi","Status of your requests"],ex:["Đơn của tôi","My leave requests"],
 m:q=>/don (cua (toi|minh)|nghi cua)|trang thai don|lich su (nghi|don)|my (leave )?requests/.test(q),
 run:()=>{const w=L.filter(l=>l.user_id==ME.id).slice(0,6);return R(w.length?tx("Các đơn gần đây:","Recent requests:"):tx("Bạn chưa có đơn nào.","No requests yet."),{rows:w.map(l=>[`${fd(l.from_date)}${l.to_date!==l.from_date?" → "+fd(l.to_date):""} · ${l.type}`,stName(l.status)]),buttons:[openBtn("leave")]})}},
{id:"check",n:["Chấm công","Check in / out"],d:["Check-in, check-out (có xác nhận)","With confirmation"],ex:["Check-in","Check-out"],
 m:q=>/^(check[ -]?in|check[ -]?out|cham cong (vao|ra)|vao ca|tan ca|ra ca)\b/.test(q),
 run:q=>{const out=/out|ra\b|tan ca/.test(q),row=AT.find(a=>a.user_id==ME.id&&a.day==td);
  if(!out&&row&&row.check_in)return R(tx("Hôm nay bạn đã check-in rồi.","You already checked in today."),{buttons:[openBtn("att")]});
  if(out&&!(row&&row.check_in))return R(tx("Bạn chưa check-in hôm nay.","You have not checked in today."));
  if(out&&row.check_out)return R(tx("Hôm nay bạn đã check-out rồi.","You already checked out today."));
  return confirmCard(tx(`${out?"Check-out":"Check-in"} ngay bây giờ (${new Date().toLocaleTimeString("vi-VN",{hour:"2-digit",minute:"2-digit"})})?`,`${out?"Check out":"Check in"} now?`),null,async()=>{await ck(out?"out":"in");if(MSG)throw new Error(MSG);return tx("Đã chấm công.","Recorded.")})}},
{id:"att",n:["Công trong tháng","My attendance"],d:["Số ngày công, ngày thiếu giờ ra","Days worked, missing check-outs"],ex:["Công tháng này","My attendance"],
 m:q=>/cham cong|cong thang|ngay cong|di lam bao nhieu|attendance/.test(q),
 run:q=>{const m=monthOf(q),a=AT.filter(x=>x.user_id==ME.id&&String(x.day).startsWith(m)&&x.check_in),miss=a.filter(x=>!x.check_out&&x.day!==td),now=AT.find(x=>x.user_id==ME.id&&x.day===td);
  return R(tx(`Tháng ${m.slice(5)}/${m.slice(0,4)}:`,`${m.slice(5)}/${m.slice(0,4)}:`),{rows:[[tx("Ngày có chấm công","Days checked in"),a.length],[tx("Thiếu giờ ra","Missing check-out"),miss.length?miss.map(x=>fd(x.day).slice(0,5)).join(", "):0],[tx("Hôm nay","Today"),now&&now.check_in?(now.check_out?tx("Đã vào và ra","In and out"):tx("Đã vào","Checked in")):tx("Chưa chấm","Not yet")]],buttons:[openBtn("att")]})}},
{id:"pay",n:["Lương của tôi","My payslip"],d:["Thực nhận theo tháng","Net pay by month"],ex:["Lương tháng này","My pay this month"],
 m:q=>/\bluong\b|phieu luong|thuc nhan|salary|payslip|\bpay\b/.test(q)&&!/khong luong/.test(q),
 run:q=>{const f=hr()?findPeople(q):[];if(f.length>1)return choose(f,"lương của");const e=f[0]||ME,m=monthOf(q),keep=PM;let row,locked;
  try{PM=m;locked=RUN.some(x=>x.month==m);row=payRows().find(x=>String(x.id)===String(e.id))}finally{PM=keep}
  if(!row||(!row.sal&&!row.net))return R(tx("Chưa có dữ liệu lương cho tháng này.","No pay data for that month."));
  return R(tx(`${e===ME?"Lương của bạn":e.name} tháng ${m.slice(5)}/${m.slice(0,4)}${locked?" (đã chốt)":" (tạm tính, chưa chốt)"}:`,`${e===ME?"Your pay":e.name}, ${m.slice(5)}/${m.slice(0,4)}${locked?" (closed)":" (estimate)"}:`),{rows:[[tx("Lương cơ bản","Base"),money(row.sal)],[tx("Phụ cấp","Allowance"),money(row.al)],[tx("Bảo hiểm","Insurance"),money(row.b)],[tx("Thuế TNCN","Income tax"),money(row.tax)],[tx("Thực nhận","Net"),money(row.net)]],buttons:[openBtn("pay",tx("Mở bảng lương","Open payroll"))]})}},
{id:"report",n:["Báo cáo nhân sự nhanh","Headcount report"],d:["Sĩ số, phòng ban, người mới, sinh nhật","Headcount, departments, joiners, birthdays"],role:"hr",ex:["Báo cáo nhân sự","Headcount report"],
 m:q=>/bao cao nhan su|bao nhieu (nhan vien|nhan su|nguoi)|tong (so )?(nhan vien|nhan su)|si so|headcount|people report/.test(q),
 run:()=>{const a=active(),m=td.slice(0,7),by={};a.forEach(e=>{const k=e.dept||tx("Chưa có phòng","No department");by[k]=(by[k]||0)+1});
  const top=Object.entries(by).sort((x,y)=>y[1]-x[1]),joined=a.filter(e=>String(e.start_date||"").startsWith(m)).length,bd=a.filter(e=>String(e.birthday||"").slice(5,7)===m.slice(5)).length;
  const rows=[[tx("Đang làm việc","Active"),a.length],[tx("Vào làm tháng này","Joined this month"),joined],[tx("Sinh nhật tháng này","Birthdays this month"),bd],...top];
  return R(tx("Báo cáo nhanh (theo dữ liệu hồ sơ hiện tại):","Snapshot from current records:"),{rows,buttons:[copyBtn(rows.map(r=>r.join(": ")).join("\n")),openBtn("analytics","Dashboard")]})}},
{id:"expiring",n:["Hợp đồng sắp hết hạn","Expiring contracts"],d:["Trong 30 ngày hoặc số ngày bạn nêu","Within 30 days or as asked"],role:"hr",ex:["Hợp đồng sắp hết hạn 60 ngày","Expiring contracts"],
 m:q=>/(hop dong|contract).{0,25}(het han|sap|expir)|expiring/.test(q),
 run:q=>{const n=+((q.match(/(\d{1,3}) ?(ngay|day)/)||[])[1]||30),lim=addDays(td,n),w=(DB.contracts||[]).filter(c=>c.end_date&&c.end_date>=td&&c.end_date<=lim).sort((a,b)=>a.end_date<b.end_date?-1:1);
  return R(w.length?tx(`${w.length} hợp đồng hết hạn trong ${n} ngày tới:`,`${w.length} contracts expire within ${n} days:`):tx(`Không có hợp đồng nào hết hạn trong ${n} ngày tới.`,`No contracts expire within ${n} days.`),{rows:w.slice(0,12).map(c=>[person(c.user_id).name,fd(c.end_date)]),buttons:[openBtn("ct",tx("Mở hợp đồng","Open contracts"))]})}},
{id:"onboarding",n:["Kế hoạch nhận việc","Onboarding plan"],d:["Checklist trước ngày đầu, ngày 1, tuần 1, 30-60-90","Pre-start, day 1, week 1, 30-60-90"],role:"mg",ex:["Kế hoạch onboarding cho Trần Minh An","Onboarding plan"],
 m:q=>/onboard|hoi nhap|(ke hoach|checklist).{0,15}(nhan viec|nhan vien moi)/.test(q),
 run:q=>{const f=findPeople(q);if(f.length>1)return choose(f,"kế hoạch onboarding cho");const e=f[0],who=e?`${e.name}${e.pos?" · "+e.pos:""}${e.dept?" · "+e.dept:""}`:tx("[Họ tên · Vị trí · Phòng]","[Name · Role · Team]");
  const body=tx(`KẾ HOẠCH NHẬN VIỆC: ${who}\n\nTrước ngày đầu\n- Gửi thư chào mừng: giờ, địa điểm, người đón\n- Tạo tài khoản HR Portal, email, công cụ làm việc\n- Chuẩn bị máy tính, chỗ ngồi; chỉ định người kèm\n\nNgày 1\n- Đón và giới thiệu công ty, nội quy, an toàn\n- Cài đặt công cụ, giới thiệu đội nhóm\n- Quản lý nói rõ vai trò và kỳ vọng\n\nTuần 1\n- Học các khóa bắt buộc, đọc quy trình của phòng\n- Gặp riêng từng đồng nghiệp chính\n- Giao việc nhỏ đầu tiên; trao đổi cuối tuần\n\nMục tiêu 30 / 60 / 90 ngày\n- 30: hiểu công việc và quy trình\n- 60: tự xử lý việc thường ngày\n- 90: chịu trách nhiệm một mảng, đánh giá thử việc`,
  `ONBOARDING PLAN: ${who}\n\nBefore day 1\n- Send welcome note: time, place, host\n- Create HR Portal, email and tool accounts\n- Prepare laptop and desk; assign a buddy\n\nDay 1\n- Company, rules and safety introduction\n- Tool setup, meet the team\n- Manager explains role and expectations\n\nWeek 1\n- Required training, team processes\n- 1:1 with key colleagues\n- First small task; end-of-week check-in\n\n30 / 60 / 90 days\n- 30: understand the work\n- 60: handle routine work alone\n- 90: own an area, probation review`);
  return R(body,{buttons:[copyBtn(body),openBtn("onboarding",tx("Mở checklist nhận việc","Open onboarding"))]})}},
{id:"interview",n:["Bộ câu hỏi phỏng vấn","Interview kit"],d:["Câu hỏi theo năng lực và thang chấm","Competency questions and scoring"],role:"hr",ex:["Câu hỏi phỏng vấn vị trí kế toán","Interview questions for accountant"],
 m:q=>/(cau hoi|bo cau hoi|ke hoach|phieu cham|questions?|kit|scorecard).{0,20}(phong van|interview)|interview (questions|kit|plan)/.test(q),
 run:(q,raw)=>{const pos=((raw.match(/(?:vị trí|cho|for)\s+(.+)$/i)||[])[1]||tx("[vị trí]","[role]")).replace(/[?.]+$/,"");
  const body=tx(`PHỎNG VẤN: ${pos}\nChấm mỗi mục 1-5, ghi dẫn chứng cụ thể.\n\n1. Chuyên môn: Kể một việc khó nhất bạn đã làm ở mảng này, bạn xử lý thế nào?\n2. Giải quyết vấn đề: Một lần phát hiện sai sót, bạn làm gì trước tiên?\n3. Làm việc nhóm: Một lần bất đồng với đồng nghiệp, kết quả ra sao?\n4. Chủ động: Bạn đã tự cải tiến điều gì mà không ai yêu cầu?\n5. Phù hợp: Bạn mong đợi gì ở quản lý và 6 tháng đầu?\n\nHỏi mọi ứng viên cùng câu hỏi; không hỏi về hôn nhân, thai sản, tôn giáo, quê quán.`,
  `INTERVIEW: ${pos}\nScore each 1-5 with concrete evidence.\n\n1. Expertise: the hardest task you handled in this field?\n2. Problem solving: you found an error; what did you do first?\n3. Teamwork: a disagreement with a colleague and the result?\n4. Initiative: something you improved without being asked?\n5. Fit: what do you expect from your manager and first 6 months?\n\nAsk every candidate the same questions; avoid marital status, pregnancy, religion, origin.`);
  return R(body,{buttons:[copyBtn(body),openBtn("interviews",tx("Mở lịch phỏng vấn","Open interviews"))]})}},
{id:"review",n:["Mẫu đánh giá hiệu suất","Review template"],d:["Tự đánh giá và quản lý đánh giá","Self and manager review"],role:"mg",ex:["Mẫu đánh giá hiệu suất","Performance review template"],
 m:q=>/(mau|phieu|template).{0,15}danh gia|performance review|review template/.test(q),
 run:q=>{const f=findPeople(q);if(f.length>1)return choose(f,"mẫu đánh giá hiệu suất cho");const e=f[0];const body=tx(`ĐÁNH GIÁ HIỆU SUẤT: ${e?e.name:"[Họ tên]"} · Kỳ: [ ]\n\nA. Nhân viên tự đánh giá\n- 3 kết quả nổi bật (có số liệu)\n- 1-2 việc chưa đạt và lý do\n- Hỗ trợ cần từ quản lý\n\nB. Quản lý đánh giá (1-5)\n- Hoàn thành mục tiêu:\n- Chất lượng công việc:\n- Phối hợp:\n- Chủ động:\n- Điểm mạnh (dẫn chứng):\n- Cần cải thiện (dẫn chứng):\n\nC. Mục tiêu kỳ tới (đo được, có hạn)`,
  `PERFORMANCE REVIEW: ${e?e.name:"[Name]"} · Period: [ ]\n\nA. Self review\n- 3 main results (with numbers)\n- 1-2 misses and why\n- Support needed\n\nB. Manager review (1-5)\n- Goals:\n- Quality:\n- Collaboration:\n- Initiative:\n- Strengths (evidence):\n- To improve (evidence):\n\nC. Next goals (measurable, dated)`);
  return R(body,{buttons:[copyBtn(body),openBtn("rv",tx("Mở đánh giá","Open reviews"))]})}},

{id:"payroll-calc-local",n:["Tính BHXH / BHYT / BHTN","Calculate compulsory insurance"],d:["Tính từ bộ quy tắc pháp lý đã được HR xác minh, không tự đoán tỷ lệ","Uses HR-verified legal rules; never guesses rates"],ex:["Tính BHXH trên mức lương đóng 15 triệu","Calculate insurance on a VND 15 million contribution base"],
 m:q=>/(tinh|tinh giup|bao nhieu|muc dong|khoan dong|chi phi).{0,35}(bhxh|bhyt|bhtn|bao hiem)|(?:bhxh|bhyt|bhtn).{0,35}(tinh|bao nhieu|muc dong)/.test(q),
 run:async q=>{const amount=hrLegalAmount(q);if(!amount)return R(tx("Bạn nhập mức lương làm căn cứ đóng, ví dụ: Tính BHXH trên mức lương đóng 15 triệu.","Enter the insurance contribution salary base, e.g. calculate on VND 15 million."));const date=hrLegalDate(q);const result=await hrLegalCalculate("insurance",amount,date);return R(result.text,{rows:result.rows,buttons:result.buttons})}},
{id:"pit-calc-local",n:["Tính thuế TNCN","Calculate personal income tax"],d:["Tính theo kỳ tính thuế và bộ quy tắc đã xác minh","Uses verified rules for the selected tax period"],ex:["Tính thuế TNCN lương gross 25 triệu, 1 người phụ thuộc","Calculate PIT on VND 25 million gross salary, one dependent"],
 m:q=>/(tinh|tinh giup|bao nhieu|thue phai nop).{0,35}(tncn|thu nhap ca nhan|pit)|(?:tncn|thu nhap ca nhan|pit).{0,35}(tinh|bao nhieu|phai nop)/.test(q),
 run:async q=>{const amount=hrLegalAmount(q);if(!amount)return R(tx("Bạn nhập lương gross và số người phụ thuộc, ví dụ: Tính thuế TNCN lương gross 25 triệu, 1 người phụ thuộc.","Enter gross salary and number of dependants."));const dep=+(q.match(/(\d+)\s*(?:nguoi phu thuoc|dependents?)/)||[])[1]||0;const date=hrLegalDate(q);const result=await hrLegalCalculate("pit",amount,date,dep);return R(result.text,{rows:result.rows,buttons:result.buttons})}},
{id:"legal-search-local",n:["Tra cứu luật nội bộ","Search internal legal library"],d:["Tìm trong kho luật HR Portal, lọc hiệu lực và dẫn nguồn chính thức","Search the local HR legal library with status and official sources"],ex:["Tra cứu Luật BHXH và văn bản áp dụng năm 2027","Search Social Insurance Law and rules effective in 2027"],
 m:q=>/(luat|nghi dinh|thong tu|van ban|dieu [0-9]|quy dinh|bhxh|bhyt|bhtn|tncn|thue|bao hiem|luong toi thieu|social insurance|personal income tax)/.test(q),
 run:async(q,raw)=>{const r=await hrLegalSearch(raw||q);return R(r.text,{rows:r.rows,buttons:r.buttons})}},
{id:"policy",n:["Tra quy chế, luật","Policy lookup"],d:["Tìm trong quy chế đã lập, thư viện luật, tình huống","Company policies, law, cases"],ex:["Quy chế nghỉ phép","Leave policy"],
 m:q=>/quy che|quy dinh|chinh sach|noi quy|\bluat\b|policy|law\b|tinh huong/.test(q),
 run:q=>{const words=q.split(" ").filter(w=>w.length>1&&!/^(quy|che|dinh|chinh|sach|noi|ve|la|gi|the|nao|luat|policy|law|tra|cuu|tim|cong|ty)$/.test(w));
  const hit=(DB.doc_records||[]).filter(r=>r.category==="policy").map(r=>[r,words.filter(w=>norm(r.title).includes(w)).length]).filter(x=>x[1]).sort((a,b)=>b[1]-a[1]).slice(0,5);
  return R(hit.length?tx("Quy chế nội bộ liên quan:","Related company policies:"):tx("Chưa thấy quy chế nội bộ khớp. Bạn có thể tra tiếp ở đây (mình không tự diễn giải luật):","No matching company policy. Look further here (I do not interpret law):"),{rows:hit.map(x=>[x[0].doc_no||"•",x[0].title]),buttons:[openBtn("law",tx("Thư viện luật","Law library")),openBtn("legalLibrary",tx("Tra cứu văn bản","Legal search")),openBtn("cases",tx("180 tình huống","180 cases")),hit.length?openBtn("docReg",tx("Mở sổ văn bản","Open register")):null]})}},
{id:"person",n:["Tra cứu nhân viên","Find employee"],d:["Phòng, chức vụ, liên hệ theo quyền","Department, role, contact"],ex:["Tìm nhân viên Minh An","Find employee"],
 m:q=>/^(tim|thong tin|ho so|find|who is)\b|^nhan vien /.test(q)&&findPeople(q).length>0,
 run:q=>{const f=findPeople(q);if(f.length>1)return choose(f,"thông tin");const e=f[0];
  const rows=[[tx("Phòng ban","Department"),e.dept||"—"],[tx("Chức vụ","Position"),e.pos||"—"]];
  if(hr()||e.id===ME.id)rows.push(["Email",e.email||"—"],[tx("Điện thoại","Phone"),e.phone||"—"],[tx("Ngày vào","Start date"),fd(e.start_date)||"—"]);
  return R(e.name,{rows,buttons:hr()?[{label:tx("Mở hồ sơ","Open profile"),run:()=>{close();go("emp",{user:e.id})}}]:[]})}},
{id:"help",n:["Mình làm được gì","What I can do"],d:["Danh sách kỹ năng","Skill list"],ex:["Trợ giúp","Help"],
 m:q=>/^(help|tro giup|giup|ban lam duoc gi|huong dan|skill|ky nang|xin chao|chao|hello|hi)\b/.test(q),
 run:()=>R(tx("Mình có các kỹ năng sau. Bấm để thử:","Skills available. Tap to try:"),{items:mine().filter(s=>s.id!=="help").map(s=>({text:`${tx(s.n[0],s.n[1])} — ${tx(s.d[0],s.d[1])}`,buttons:[{label:tx("Thử","Try"),run:()=>ask(tx(s.ex[0],s.ex[1]))}]}))})}
];

/* ---------- local legal corpus + deterministic payroll calculators ---------- */
function hrLegalAmount(q){
 const m=String(q).match(/(\d+(?:[.,]\d+)?)\s*(triệu|trieu|tr|nghìn|nghin|ngàn|ngan|k|vnd|đồng|dong)?/i);if(!m)return 0;
 let n=Number(m[1].replace(",","."));
 const unit=(m[2]||"").toLowerCase();
 if(["triệu","trieu","tr"].includes(unit))n*=1000000;else if(["nghìn","nghin","ngàn","ngan","k"].includes(unit))n*=1000;
 return Number.isFinite(n)&&n>=100000?n:0;
}
function hrLegalDate(q){const s=norm(q);const m=s.match(/\b(20\d{2})[-/](0?[1-9]|1[0-2])(?:[-/](0?[1-9]|[12]\d|3[01]))?\b/);if(m)return m[1]+"-"+String(m[2]).padStart(2,"0")+"-"+String(m[3]||"01").padStart(2,"0");const y=s.match(/(?:nam|year)\s*(20\d{2})|\b(20\d{2})\b/);return y?(y[1]||y[2])+"-01-01":td}
async function hrLegalSearch(q){
 const clean=String(q||"").replace(/[^\p{L}\p{N}\s./-]/gu," ").trim();
 if(!clean)return {text:tx("Nhập nội dung cần tra cứu.","Enter a legal topic to search.")};
 const stop=new Set(["tra","cuu","tim","kiem","luat","van","ban","va","la","cho","toi","ve","theo","nam","nay","hien","hanh","ap","dung","nghi","dinh","thong","tu"]);const terms=clean.split(/\s+/).filter(x=>x.length>1&&!stop.has(norm(x))).slice(0,8);
 let chunks=[],docs=[];
 try{
  const ts=terms.map(x=>x.replace(/[^\p{L}\p{N}_-]/gu,"")).filter(Boolean).join(" & ");
  if(ts){const cr=await sb.from("hr_legal_chunks").select("id,document_id,ordinal,heading,article_ref,content").textSearch("search_vector",ts,{config:"simple"}).limit(12);if(cr.error)throw cr.error;chunks=cr.data||[]}
  const dr=await sb.from("hr_legal_documents").select("id,document_no,title,document_type,issuer,issued_on,effective_from,effective_to,status,source_url,summary,topics").eq("is_published",true).limit(300);if(dr.error)throw dr.error;docs=dr.data||[];
 }catch(e){return {text:tx("Kho luật nội bộ chưa sẵn sàng. Quản trị viên cần áp dụng migration 26 và nhập toàn văn văn bản đã xác minh. Agent không gọi API AI bên ngoài và không dùng dữ liệu mẫu để kết luận.","The internal legal library is not ready. HR must apply migration 26 and ingest verified legal text. No external AI API is called.")}}
 const today=hrLegalDate(q),score=d=>terms.reduce((n,w)=>n+((d.title||"").toLowerCase().includes(w.toLowerCase())?3:0)+((d.document_no||"").toLowerCase().includes(w.toLowerCase())?4:0)+((d.summary||"").toLowerCase().includes(w.toLowerCase())?1:0),0);
 const sorted=docs.map(d=>({...d,_score:score(d)})).sort((a,b)=>b._score-a._score);
 const ids=[...new Set(chunks.map(c=>c.document_id))];
 const chosen=[...ids.map(id=>docs.find(d=>d.id===id)).filter(Boolean),...sorted.filter(d=>d._score>0)].filter((d,i,a)=>a.findIndex(x=>x.id===d.id)===i).slice(0,7);
 if(!chosen.length)return {text:tx("Chưa tìm thấy văn bản hoặc điều khoản phù hợp trong kho nội bộ. Cần nhập thêm toàn văn và chia theo điều khoản.","No matching text in the internal corpus. More verified full text and article chunks are needed.")};
 const rows=chosen.map(d=>{const status=d.effective_from>today?tx("Sắp có hiệu lực","Upcoming"):d.effective_to&&d.effective_to<today?tx("Hết hiệu lực","Expired"):["expired","replaced","suspended"].includes(d.status)?tx("Không còn áp dụng","Not active"):d.status==="current"?tx("Được đánh dấu hiện hành","Marked current"):d.status==="upcoming"?tx("Đến ngày hiệu lực · cần rà soát","Effective date reached · review status"):tx("Cần kiểm tra hiệu lực","Verify status");const c=chunks.find(x=>x.document_id===d.id);return [d.document_no+" · "+d.title+(c&&c.article_ref?" · "+c.article_ref:""),status+" · "+(d.effective_from||"?")]});
 const buttons=chosen.map(d=>({label:d.document_no,run:()=>{try{window.open(d.source_url,"_blank","noopener,noreferrer")}catch(e){}}}));
 const excerpts=chosen.map(d=>{const c=chunks.find(x=>x.document_id===d.id);return d.document_no+" — "+d.title+(c&&c.article_ref?" ("+c.article_ref+")":"")+"\n"+(c?String(c.content).slice(0,650):(d.summary||tx("Chưa nhập toàn văn.","Full text not ingested.")))+"\nNguồn: "+d.source_url}).join("\n\n");
 const results=chosen.map(d=>{const c=chunks.find(x=>x.document_id===d.id);return {id:d.id,provider_id:d.id,name:d.title,code:d.document_no,type_name:d.document_type,agency_name:d.issuer,issued_date:d.issued_on,effective_date:d.effective_from,expired_date:d.effective_to,status_name:d.effective_from>today?"Sắp có hiệu lực":d.effective_to&&d.effective_to<today?"Hết hiệu lực":d.status==="current"?"Được đánh dấu hiện hành":"Cần kiểm tra hiệu lực",content_preview:c?String(c.content).slice(0,900):(d.summary||"Chưa nhập toàn văn."),source_url:d.source_url,field_name:(d.topics||[]).join(", ")}});return {text:tx("Kết quả từ kho luật HR Portal. Đây là kết quả tra cứu, không thay thế việc đối chiếu văn bản gốc và văn bản sửa đổi:","Results from the HR Portal legal corpus. Verify the original and amending instruments before relying on them:")+"\\n\\n"+excerpts,rows,buttons,results,mode:"local"};
}
async function hrLegalCalculate(kind,amount,date,dependents=0){
 let rr;try{rr=await sb.from("hr_legal_rules").select("rule_key,value_json,unit,valid_from,valid_to,source_article,source_document_id").eq("verification_status","verified").lte("valid_from",date).or("valid_to.is.null,valid_to.gte."+date).order("valid_from",{ascending:false}).limit(300);if(rr.error)throw rr.error}catch(e){return {text:tx("Chưa thể tính: kho quy tắc chưa được cài đặt hoặc chưa có quyền đọc. Không tự suy đoán tỷ lệ.","Cannot calculate: verified rule store is unavailable. No rates will be guessed.")}}
 const rules={};for(const r of rr.data||[])if(rules[r.rule_key]===undefined)rules[r.rule_key]=r;
 const val=k=>{const r=rules[k];if(!r)return null;const v=r.value_json;return typeof v==="number"?v:typeof v==="string"?Number(v):v&&typeof v.value==="number"?v.value:null};
 const missing=[],rows=[];
 if(kind==="insurance"){
  const keys=["bhxh_employee_rate","bhxh_employer_rate","bhyt_employee_rate","bhyt_employer_rate","bhtn_employee_rate","bhtn_employer_rate"];
  keys.forEach(k=>{if(val(k)===null)missing.push(k)});
  if(missing.length)return {text:tx("Chưa tính để tránh sai luật. HR cần xác minh và cấu hình các tham số còn thiếu trong kho quy tắc: ","Calculation blocked to avoid a legal error. HR must verify these parameters: ")+missing.join(", ")};
  let employee=0,employer=0;
  for(const [k,label,side] of [["bhxh_employee_rate","BHXH người lao động","e"],["bhyt_employee_rate","BHYT người lao động","e"],["bhtn_employee_rate","BHTN người lao động","e"],["bhxh_employer_rate","BHXH người sử dụng lao động","c"],["bhyt_employer_rate","BHYT người sử dụng lao động","c"],["bhtn_employer_rate","BHTN người sử dụng lao động","c"]]){
   const rate=val(k);const part=Math.round(amount*rate/100);if(side==="e")employee+=part;else employer+=part;rows.push([label+" ("+rate+"%)",part.toLocaleString("vi-VN")+" ₫"]);
  }
  rows.unshift([tx("Mức lương làm căn cứ đóng","Contribution salary base"),amount.toLocaleString("vi-VN")+" ₫"]);
  rows.push([tx("Tổng người lao động","Employee total"),employee.toLocaleString("vi-VN")+" ₫"],[tx("Tổng người sử dụng lao động","Employer total"),employer.toLocaleString("vi-VN")+" ₫"],[tx("Tổng đóng","Combined total"),(employee+employer).toLocaleString("vi-VN")+" ₫"]);
 }else{
  const keys=["pit_personal_deduction_monthly","pit_dependent_deduction_monthly","pit_progressive_brackets","bhxh_employee_rate","bhyt_employee_rate","bhtn_employee_rate"];
  keys.forEach(k=>{if(!rules[k]||(k!=="pit_progressive_brackets"&&val(k)===null))missing.push(k)});
  if(missing.length)return {text:tx("Chưa tính thuế để tránh dùng sai biểu thuế hoặc mức giảm trừ. HR cần xác minh: ","PIT calculation blocked until verified brackets, deductions and compulsory insurance rates are configured: ")+[...new Set(missing)].join(", ")};
  const brackets=rules.pit_progressive_brackets.value_json;
  if(!Array.isArray(brackets)||!brackets.length)return {text:tx("Biểu thuế lũy tiến đã cấu hình không hợp lệ.","The configured progressive tax brackets are invalid.")};
  const insurance=["bhxh_employee_rate","bhyt_employee_rate","bhtn_employee_rate"].reduce((s,k)=>s+amount*val(k)/100,0);
  const taxable=Math.max(0,amount-insurance-val("pit_personal_deduction_monthly")-val("pit_dependent_deduction_monthly")*dependents);
  let tax=0,lower=0;for(const b of brackets.slice().sort((a,b)=>(a.up_to??Infinity)-(b.up_to??Infinity))){const upper=b.up_to==null?Infinity:Number(b.up_to);const slice=Math.max(0,Math.min(taxable,upper)-lower);tax+=slice*Number(b.rate);if(taxable<=upper)break;lower=upper}
  rows.push([tx("Lương gross","Gross salary"),amount.toLocaleString("vi-VN")+" ₫"],[tx("BH bắt buộc người lao động","Employee compulsory insurance"),Math.round(insurance).toLocaleString("vi-VN")+" ₫"],[tx("Giảm trừ bản thân","Personal deduction"),val("pit_personal_deduction_monthly").toLocaleString("vi-VN")+" ₫"],[tx("Giảm trừ người phụ thuộc","Dependent deductions"),(val("pit_dependent_deduction_monthly")*dependents).toLocaleString("vi-VN")+" ₫"],[tx("Thu nhập tính thuế","Taxable income"),Math.round(taxable).toLocaleString("vi-VN")+" ₫"],[tx("Thuế TNCN ước tính","Estimated PIT"),Math.round(tax).toLocaleString("vi-VN")+" ₫"]);
 }
 const sourceIds=[...new Set(Object.values(rules).filter(r=>r.source_document_id).map(r=>r.source_document_id))];
 return {text:tx("Kết quả tính theo quy tắc đã xác minh có hiệu lực ngày ","Calculated using verified rules effective ")+date+tx(". Kiểm tra đúng đối tượng, vùng, loại hợp đồng và căn cứ đóng trước khi chốt.",". Confirm employee category, region, contract and contribution base before finalizing."),rows,buttons:sourceIds.map(id=>({label:tx("Nguồn quy tắc","Rule source"),run:()=>go("legalLibrary")}))};
}

const mine=()=>S.filter(s=>!s.role||hr()||(s.role==="mg"&&isManager()));
function monthOf(q){const m=q.match(/thang (\d{1,2})(?:[ /](?:nam )?(\d{4}))?|month (\d{1,2})/);
  if(m){const n=+(m[1]||m[3]);if(n>=1&&n<=12){let y=+m[2]||+td.slice(0,4);if(!m[2]&&n>+td.slice(5,7))y--;return y+"-"+String(n).padStart(2,"0")}}
  if(/thang truoc|last month/.test(q)){const d=new Date(td.slice(0,7)+"-01T12:00:00");d.setMonth(d.getMonth()-1);return iso(d).slice(0,7)}
  return td.slice(0,7)}
const choose=(f,prefix)=>R(tx(`Có ${f.length} người khớp, bạn chọn:`,`${f.length} matches, pick one:`),{buttons:f.slice(0,8).map(e=>({label:e.name+(e.dept?" · "+e.dept:""),run:()=>ask(prefix+" "+e.name)}))});
function navigate(q){
  const m=q.match(/^(?:mo |vao |xem |den |di toi |open |go to )?(?:trang |muc )?(.+)$/),k=m&&m[1];if(!k||k.length<3)return null;
  const hits=Object.keys(ROUTES).filter(allowed).map(r=>{const key=ROUTES[r].title,names=[(I18N.vi||{})[key],(I18N.en||{})[key]].filter(Boolean).map(norm);
    return {r,key,s:names.includes(k)?3:names.some(n=>n.startsWith(k))?2:k.length>4&&names.some(n=>n.includes(k))?1:0}}).filter(x=>x.s).sort((a,b)=>b.s-a.s);
  if(!hits.length){const c=CMD.find(x=>x[0].test(k));if(c&&allowed(c[1]))return R(tx("Bạn muốn mở trang này?","Open this page?"),{buttons:[openBtn(c[1],t(ROUTES[c[1]].title))]});return null}
  if(/^(mo|vao|xem|den|di toi|open|go to) /.test(q)&&(hits.length===1||hits[0].s>hits[1].s)){close();go(hits[0].r);return R(tx("Đã mở ","Opened ")+t(hits[0].key))}
  return R(tx("Các trang phù hợp:","Matching pages:"),{buttons:hits.slice(0,6).map(x=>openBtn(x.r,t(x.key)))});
}
async function answer(raw){
  const q=norm(raw).replace(/[?!.]+$/,"").trim();
  if(pending){
    if(/^(huy|thoi|cancel|stop)\b/.test(q)){pending=null;return R(tx("Đã bỏ.","Dropped."))}
    if(dates(q).length)return leaveDraft(q,raw);
    pending=null;
  }
  if(/^(mo|open|go to) /.test(q)){const n=navigate(q);if(n)return n}
  const s=S.find(x=>x.m(q));
  if(s){if(!mine().includes(s))return R(tx("Việc này cần quyền quản lý/HR.","This needs manager or HR access."));return s.run(q,raw)}
  return navigate(q)||R(tx("Mình chưa hiểu. Gõ \"trợ giúp\" để xem các việc mình làm được.","I did not get that. Type \"help\" to see what I can do."),{buttons:[{label:tx("Trợ giúp","Help"),run:()=>ask(tx("trợ giúp","help"))}]});
}

/* ---------- giao diện ---------- */
let owner=null,opener=null;
const $=id=>document.getElementById(id);
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
function btns(list){const w=el("div","hxag-btns");(list||[]).filter(Boolean).forEach(b=>{const x=el("button",b.primary?"pri":"",b.label);x.type="button";x.onclick=()=>b.run();w.appendChild(x)});return w}
function bot(r){
  const log=$("hxag-log");if(!log)return;const m=el("div","hxag-m");m.appendChild(el("div","hxag-t",r.text));
  if(r.rows&&r.rows.length){const g=el("div","hxag-rows");r.rows.forEach(x=>{g.appendChild(el("span","",String(x[0])));g.appendChild(el("b","",String(x[1])))});m.appendChild(g)}
  (r.items||[]).forEach(i=>{const d=el("div","hxag-item");d.appendChild(el("div","",i.text));d.appendChild(btns(i.buttons));m.appendChild(d)});
  if(r.buttons)m.appendChild(btns(r.buttons));
  log.appendChild(m);log.scrollTop=Math.max(0,m.offsetTop-log.offsetTop-8);
}
async function ask(raw){
  raw=String(raw||"").trim();if(!raw||!ME)return;open();
  const log=$("hxag-log");log.appendChild(el("div","hxag-u",raw));
  let r;try{r=await answer(raw)}catch(e){console.error("hx-agent",e);r=R(tx("Có lỗi khi xử lý câu này.","Something went wrong."))}
  bot(r);
}
function build(){
  const p=el("section");p.id="hxag";p.setAttribute("role","dialog");p.setAttribute("aria-label",tx("Trợ lý HR","HR Agent"));
  p.innerHTML='<header><b><i class="ti ti-robot"></i> <span></span></b><button type="button" class="hxag-x" aria-label="Close">✕</button></header><div id="hxag-log" aria-live="polite"></div><div class="hxag-chips"></div><form><input id="hxag-in" autocomplete="off"><button type="submit" class="pri" aria-label="Send"><i class="ti ti-arrow-up"></i></button></form>';
  p.querySelector("header span").textContent=tx("Trợ lý HR","HR Agent");
  p.querySelector("#hxag-in").placeholder=tx("Ví dụ: xin nghỉ ngày mai","e.g. request leave tomorrow");
  p.querySelector(".hxag-x").onclick=close;
  p.querySelector("form").onsubmit=e=>{e.preventDefault();const i=$("hxag-in"),v=i.value;i.value="";ask(v)};
  p.addEventListener("keydown",e=>{if(e.key==="Escape")close()});
  const chips=p.querySelector(".hxag-chips");
  const list=hr()?["approve","report","expiring","off","help"]:isManager()?["approve","off","leave-balance","pay","help"]:["leave-balance","att","pay","off","help"];
  list.forEach(id=>{const s=S.find(x=>x.id===id),b=el("button","",tx(s.n[0],s.n[1]));b.type="button";b.onclick=()=>ask(tx(s.ex[0],s.ex[1]));chips.appendChild(b)});
  document.body.appendChild(p);
  bot(R(tx("Chào bạn! Gõ việc cần làm bằng câu thường. Mình chạy ngay trong app, không gửi dữ liệu ra ngoài, và luôn hỏi lại trước khi ghi.","Hi! Type what you need. I run inside the app, send no data outside, and ask before saving anything.")));
}
function open(){if(!ME)return;if(!$("hxag"))build();const p=$("hxag");if(!p.classList.contains("on")){opener=document.activeElement;p.classList.add("on");if(innerWidth>640)$("hxag-in").focus()}}
function close(){const p=$("hxag");if(p){p.classList.remove("on");if(opener&&opener.isConnected)opener.focus()}}
let lang=null;
function sync(){
  const me=typeof ME!=="undefined"&&ME?ME.id+":"+ME.role:null;
  if(me!==owner||LANG!==lang){owner=me;lang=LANG;pending=null;["hxag","hxag-fab"].forEach(i=>$(i)&&$(i).remove())}
  if(me&&!$("hxag-fab")){const b=el("button");b.id="hxag-fab";b.type="button";b.innerHTML='<i class="ti ti-robot"></i><span></span>';b.querySelector("span").textContent=tx("Trợ lý","Agent");b.onclick=()=>$("hxag")&&$("hxag").classList.contains("on")?close():open();document.body.appendChild(b)}
}
const css=document.createElement("style");css.textContent=`
#hxag-fab{position:fixed;right:18px;bottom:150px;z-index:900;display:flex;align-items:center;gap:6px;height:46px;padding:0 16px;border:0;border-radius:999px;background:#1d4ed8;color:#fff;font:600 13.5px/1 inherit;box-shadow:0 10px 26px rgba(29,78,216,.35);cursor:pointer}
#hxag-fab i{font-size:21px}
#hxag{position:fixed;right:18px;bottom:18px;z-index:1200;width:min(390px,calc(100vw - 24px));height:min(600px,calc(100dvh - 36px));display:none;flex-direction:column;background:var(--cd-solid,#fff);color:var(--tx,#111);border:1px solid var(--bd-strong,#ccd);border-radius:18px;box-shadow:0 24px 60px rgba(10,20,50,.3);overflow:hidden;font-size:13.5px;text-align:left}
#hxag.on{display:flex}
#hxag header{display:flex;justify-content:space-between;align-items:center;padding:10px 14px;border-bottom:1px solid var(--bd-strong,#ccd);font-size:15px}
#hxag button{width:auto;margin:0;padding:6px 11px;border:1px solid var(--bd-strong,#ccd);border-radius:999px;background:transparent;color:inherit;font-size:12.5px;line-height:1.3;cursor:pointer;box-shadow:none;text-align:left}
#hxag button.pri{background:#1d4ed8;border-color:#1d4ed8;color:#fff}
#hxag-log{flex:1;overflow:auto;padding:12px;display:flex;flex-direction:column;gap:10px}
#hxag-log>*{flex:none}
.hxag-u{align-self:flex-end;max-width:85%;padding:8px 12px;border-radius:14px 14px 4px 14px;background:#1d4ed8;color:#fff;overflow-wrap:anywhere}
.hxag-m{align-self:stretch;padding:10px 12px;border-radius:14px 14px 14px 4px;background:rgba(100,120,160,.11)}
.hxag-t{white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.5}
.hxag-rows{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 12px;margin-top:8px}
.hxag-rows b{text-align:right;overflow-wrap:anywhere}
.hxag-item{margin-top:8px;padding-top:8px;border-top:1px solid var(--bd-strong,#ccd)}
.hxag-btns{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.hxag-chips{display:flex;flex-wrap:wrap;gap:6px;padding:8px 12px 0}
#hxag form{display:flex;gap:8px;padding:10px 12px;margin:0}
#hxag input{flex:1;min-width:0;margin:0;font-size:16px}
@media(max-width:640px){#hxag-fab{bottom:186px;width:46px;padding:0;justify-content:center}#hxag-fab span{display:none}#hxag{left:8px;right:8px;width:auto;bottom:8px;height:calc(100dvh - 70px)}}
@media print{#hxag,#hxag-fab{display:none!important}}`;
document.head.appendChild(css);
window.hxAgent={ask,open,close,searchLegal:hrLegalSearch,skills:()=>ME?mine().map(s=>s.id):[]};
setInterval(sync,700);sync();
})();
