/* HR Agent – phân tích và tác vụ nhanh: chi phí tuyển, dữ liệu thiếu, bảng phép, biến động,
   đi trễ, tăng ca, gợi ý KPI, giao checklist (có xác nhận), báo cáo tháng. */
(()=>{
'use strict';
const A=window.hxAgent;
if(!A||typeof A.registerSkill!=='function')return;
const norm=s=>String(s==null?'':s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[đĐ]/g,'d').toLowerCase().replace(/[^a-z0-9/.,: ]+/g,' ').replace(/\s+/g,' ').trim();
const money=n=>Math.round(+n||0).toLocaleString('vi-VN')+' ₫';
const fd=k=>k?String(k).slice(0,10).split('-').reverse().join('/'):'—';
const sum=(l,f)=>l.reduce((n,x)=>n+(+f(x)||0),0);
const canGo=r=>!!ROUTES[r]&&!(window.hxHidden&&window.hxHidden.has(r))&&(!ROUTES[r].mgmt||hr());
const open=(r,label)=>canGo(r)?{label,run:()=>{A.close();go(r)}}:null;
const ask=(label,q)=>({label,run:()=>A.ask(q)});
const deny={text:'Việc này cần quyền HR.'};
const active=()=>P.filter(e=>empIsActive(e));
const emp=id=>P.find(e=>String(e.id)===String(id))||{};
const salOf=id=>Array.isArray(SL)?SL.find(x=>String(x.user_id)===String(id)):(SL||{})[id];
const top=(map,n)=>Object.entries(map).sort((a,b)=>b[1]-a[1]).slice(0,n);
function save(name,mime,body){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+body],{type:mime}));a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
const cell=v=>{let s=String(v==null?'':v);if(typeof v!=='number'&&/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};
const csv=(name,rows)=>save(name,'text/csv;charset=utf-8',rows.map(r=>r.map(cell).join(',')).join('\r\n'));
function findPeople(q){
 const full=P.filter(e=>e.name&&(' '+q+' ').includes(' '+norm(e.name)+' '));
 if(full.length){const n=Math.max(...full.map(e=>norm(e.name).length));return full.filter(e=>norm(e.name).length===n)}
 const w=q.split(' ');
 for(let len=Math.min(5,w.length);len>1;len--)for(let i=0;i+len<=w.length;i++){const k=' '+w.slice(i,i+len).join(' ')+' ',hit=P.filter(e=>(' '+norm(e.name)+' ').includes(k));if(hit.length)return hit}
 return [];
}

/* ── Chi phí tuyển một người ── */
function hireCost(q){
 if(!hr())return deny;
 const m=q.match(/luong (\d+(?:[.,]\d+)*)\s*(trieu|tr)?/);
 let gross=m?parseFloat(m[2]?m[1].replace(',','.'):m[1].replace(/[.,]/g,'')):0;if(m&&(m[2]||gross<1000))gross*=1e6;
 if(!(gross>=1e6))return {text:'Cho mình mức lương, ví dụ: "tuyển 1 người lương 15 triệu tốn bao nhiêu".'};
 const rm=q.match(/vung (iv|iii|ii|i|[1-4])\b/),region=rm?({i:1,ii:2,iii:3,iv:4}[rm[1]]||+rm[1]):1;
 const v=(k,f)=>+payrollRule(k,f)||f,mw=v('region_min_wage_'+region,0),cap=v('bh_cap_multiplier',20);
 const b1=Math.min(Math.max(gross,mw),cap*v('reference_salary',2530000)),b2=mw?Math.min(Math.max(gross,mw),cap*mw):b1;
 const ins=b1*(v('bhxh_employer_pct',17.5)+v('bhyt_employer_pct',3))/100+b2*v('bhtn_employer_pct',1)/100,union=b1*v('kpcd_employer_pct',2)/100,month=gross+ins+union;
 return {text:'Chi phí công ty khi tuyển 1 người lương '+money(gross)+' (vùng '+region+'):',rows:[['Lương',money(gross)],['BHXH, BHYT, BHTN công ty đóng',money(ins)],['Kinh phí công đoàn',money(union)],['Mỗi tháng',money(month)],['12 tháng',money(month*12)],['12 tháng + lương tháng 13 (nếu có)',money(month*12+gross)]],items:[{text:'Chưa gồm chi phí tuyển dụng, đào tạo, thiết bị, phụ cấp và phúc lợi khác.'}],buttons:[ask('Quy trình tuyển dụng','quy trình tuyển dụng')]};
}

/* ── Dữ liệu còn thiếu ── */
async function masterRows(){
 try{const r=await sb.from('hx_records').select('*').eq('kind','emp_master').limit(1000);return r&&r.data||[]}catch(e){return []}
}
async function quality(){
 if(!hr())return deny;
 const master=await masterRows(),info=id=>{const r=master.find(x=>String(x.user_id||(x.data||{}).user_id)===String(id))||{};return Object.assign({},r,r.data||{})};
 const FIELDS=[['Ngày vào làm',e=>e.start_date],['Ngày sinh',e=>e.birthday],['Điện thoại',e=>e.phone],['Phòng ban',e=>e.dept],['Mã số thuế',e=>e.tax_code],['Mức lương',e=>+(salOf(e.id)||{}).sal>0],['Hợp đồng',e=>(DB.contracts||[]).some(c=>String(c.user_id)===String(e.id))],['Liên hệ khẩn cấp',e=>e.emergency_contact_name&&e.emergency_contact_phone],['Số CCCD',e=>info(e.id).id_no],['Tài khoản ngân hàng',e=>info(e.id).bank_no]];
 const list=active().map(e=>({e,miss:FIELDS.filter(f=>!f[1](e)).map(f=>f[0])}));
 const count={};list.forEach(x=>x.miss.forEach(f=>count[f]=(count[f]||0)+1));
 const bad=list.filter(x=>x.miss.length).sort((a,b)=>b.miss.length-a.miss.length),done=list.length?Math.round((1-sum(list,x=>x.miss.length)/(list.length*FIELDS.length))*100):100;
 if(!bad.length)return {text:'Hồ sơ của '+list.length+' nhân viên đã đủ các trường mình kiểm tra.'};
 return {text:'Hồ sơ đầy đủ '+done+'%. '+bad.length+'/'+list.length+' người còn thiếu thông tin:',rows:top(count,10).map(x=>[x[0],'thiếu '+x[1]+' người']),items:bad.slice(0,5).map(x=>({text:'• '+x.e.name+': '+x.miss.join(', ')})),
  buttons:[{label:'Xuất Excel',primary:true,run:()=>csv('ho-so-thieu-'+td+'.csv',[['Họ tên','Phòng ban','Còn thiếu'],...bad.map(x=>[x.e.name,x.e.dept||'',x.miss.join('; ')])])},open('emp','Bổ sung hồ sơ')].filter(Boolean)};
}

/* ── Bảng phép năm ── */
function leaveTable(q){
 if(!hr())return deny;
 const ym=q.match(/nam (20\d\d)/),y=ym?ym[1]:td.slice(0,4);
 const rows=active().map(e=>{
  const s=String(e.start_date||'').slice(0,10);let right=null;
  if(s&&s.slice(0,4)<=y){const months=s.slice(0,4)===y?12-(+s.slice(5,7))+(+s.slice(8,10)<=15?1:0):12,years=Math.max(0,+y-+s.slice(0,4)-(y+'-12-31'<s?1:0));right=Math.round((12+Math.floor(years/5))*months/12*10)/10}
  const used=L.filter(l=>String(l.user_id)===String(e.id)&&l.status==='Duyet'&&String(l.from_date).slice(0,4)===y&&/phép năm|phep nam|annual/i.test(l.type||'')).reduce((n,l)=>n+dl(l.from_date,l.to_date).length,0);
  return {name:e.name,dept:e.dept||'',right,used,left:right==null?null:Math.round((right-used)*10)/10};
 });
 const known=rows.filter(r=>r.right!=null),over=known.filter(r=>r.left<0),most=known.slice().sort((a,b)=>b.left-a.left).slice(0,5);
 return {text:'Phép năm '+y+' (theo luật: 12 ngày, thêm 1 ngày mỗi 5 năm):',rows:[['Số người',rows.length],['Đã nghỉ (ngày)',sum(rows,r=>r.used)],['Còn lại (ngày)',Math.round(sum(known,r=>r.left)*10)/10],['Nghỉ vượt phép',over.length],['Thiếu ngày vào làm',rows.length-known.length]],
  items:most.map(r=>({text:'• '+r.name+': còn '+r.left+' ngày'})).concat({text:'Chưa gồm phép chuyển từ năm trước và phép thêm theo quy chế công ty.'}),
  buttons:[{label:'Xuất Excel',primary:true,run:()=>csv('phep-nam-'+y+'.csv',[['Họ tên','Phòng ban','Được hưởng','Đã nghỉ','Còn lại'],...rows.map(r=>[r.name,r.dept,r.right==null?'':r.right,r.used,r.left==null?'':r.left])])}]};
}

/* ── Cơ cấu và biến động ── */
function workforceData(){
 const act=active(),y=td.slice(0,4),dept={},band={'Dưới 1 năm':0,'1 – 3 năm':0,'3 – 5 năm':0,'Trên 5 năm':0,'Chưa rõ':0};
 act.forEach(e=>{dept[e.dept||'Khác']=(dept[e.dept||'Khác']||0)+1;const s=e.start_date;if(!s){band['Chưa rõ']++;return}const yr=(new Date(td)-new Date(s))/315576e5;band[yr<1?'Dưới 1 năm':yr<3?'1 – 3 năm':yr<5?'3 – 5 năm':'Trên 5 năm']++});
 return {act,dept,band,newHires:act.filter(e=>String(e.start_date||'').startsWith(y)),left:P.filter(e=>!empIsActive(e))};
}
function workforce(){
 if(!hr())return deny;
 const d=workforceData();
 return {text:'Cơ cấu nhân sự ngày '+fd(td)+':',rows:[['Đang làm việc',d.act.length],['Vào mới năm '+td.slice(0,4),d.newHires.length],['Đã nghỉ việc (tổng trong hệ thống)',d.left.length],...top(d.dept,10).map(x=>['• '+x[0],x[1]]),...Object.entries(d.band).filter(x=>x[1]).map(x=>['Thâm niên '+x[0].toLowerCase(),x[1]])],
  items:[{text:'Tỷ lệ nghỉ việc theo năm cần ngày nghỉ việc của từng người; hệ thống chưa lưu đều nên mình không tính.'}],buttons:[open('rp','Mở báo cáo')].filter(Boolean)};
}

/* ── Đi trễ và tăng ca ── */
const monthArg=q=>{const m=q.match(/thang (\d{1,2})(?:(?:\/| nam )(20\d\d))?/);if(m&&+m[1]>=1&&+m[1]<=12)return (m[2]||td.slice(0,4))+'-'+String(+m[1]).padStart(2,'0');if(/thang truoc/.test(q)){const d=new Date(td.slice(0,7)+'-15T12:00:00');d.setMonth(d.getMonth()-1);return iso(d).slice(0,7)}return td.slice(0,7)};
function late(q){
 if(!hr()&&!isManager())return {text:'Việc này cần quyền quản lý/HR.'};
 const month=monthArg(q),m=q.match(/sau (\d{1,2})(?:h|:| gio )(\d{2})?/),start=m?String(+m[1]).padStart(2,'0')+':'+(m[2]||'00'):'08:30';
 const rows=AT.filter(a=>String(a.day).startsWith(month)&&a.check_in),count={},noOut={};
 /* check_in lưu kèm múi giờ (trả về dạng UTC) nên đổi sang giờ của máy, giống trang chấm công. */
 rows.forEach(a=>{const d=new Date(a.check_in),t=isNaN(d)?'':d.toTimeString().slice(0,5);if(t&&t>start)count[a.user_id]=(count[a.user_id]||0)+1;if(!a.check_out&&a.day<td)noOut[a.user_id]=(noOut[a.user_id]||0)+1});
 if(!rows.length)return {text:'Chưa có dữ liệu chấm công tháng '+month.slice(5)+'/'+month.slice(0,4)+' mà bạn được xem.',buttons:[open('att','Mở chấm công')].filter(Boolean)};
 return {text:'Chấm công tháng '+month.slice(5)+'/'+month.slice(0,4)+' (tính trễ khi vào sau '+start+'):',rows:[['Lượt chấm công',rows.length],['Lượt đi trễ',sum(Object.values(count),x=>x)],['Quên chấm ra',sum(Object.values(noOut),x=>x)]],
  items:top(count,8).map(x=>({text:'• '+(emp(x[0]).name||'?')+': trễ '+x[1]+' lần'})).concat({text:'Giờ vào chuẩn khác thì hỏi "đi trễ sau 9h". Chưa trừ ca làm riêng và đơn giải trình.'}),buttons:[open('att','Mở chấm công'),open('attAdjust','Giải trình công')].filter(Boolean)};
}
function overtime(q){
 if(!hr()&&!isManager())return {text:'Việc này cần quyền quản lý/HR.'};
 const month=monthArg(q),ot=(DB.overtime_records||[]).filter(x=>String(x.work_day).startsWith(month)),ok=ot.filter(x=>x.status==='approved'),person={},dept={};
 ok.forEach(x=>{const h=(+x.minutes||0)/60,e=emp(x.user_id);person[x.user_id]=(person[x.user_id]||0)+h;dept[e.dept||'Khác']=(dept[e.dept||'Khác']||0)+h});
 if(!ot.length)return {text:'Không có đơn tăng ca nào trong tháng '+month.slice(5)+'/'+month.slice(0,4)+'.',buttons:[open('overtime','Mở tăng ca')].filter(Boolean)};
 const r=h=>Math.round(h*10)/10;
 return {text:'Tăng ca tháng '+month.slice(5)+'/'+month.slice(0,4)+':',rows:[['Giờ đã duyệt',r(sum(Object.values(person),x=>x))],['Đơn chờ duyệt',ot.filter(x=>x.status==='pending').length],...top(dept,6).map(x=>['• '+x[0],r(x[1])+' giờ'])],items:top(person,6).map(x=>({text:'• '+(emp(x[0]).name||'?')+': '+r(x[1])+' giờ'+(x[1]>40?' ⚠️ vượt 40 giờ':'')})),buttons:[open('overtime','Mở tăng ca')].filter(Boolean)};
}

/* ── Gợi ý KPI ── */
const KPI=[
[/ke toan|tai chinh/,'Kế toán',['Khóa sổ tháng đúng hạn (ngày)','Tỷ lệ chứng từ sai phải điều chỉnh','Nộp tờ khai, bảo hiểm đúng hạn (%)','Thời gian đối chiếu công nợ']],
[/nhan su|\bhr\b|tuyen dung/,'Nhân sự',['Thời gian tuyển xong một vị trí','Tỷ lệ qua thử việc','Tỷ lệ nghỉ việc','Hồ sơ nhân viên đầy đủ (%)','Bảng lương đúng ngay lần đầu (%)']],
[/kinh doanh|sales|ban hang/,'Kinh doanh',['Doanh thu so với chỉ tiêu','Tỷ lệ chốt đơn','Khách hàng mới','Công nợ quá hạn','Tỷ lệ khách quay lại']],
[/marketing/,'Marketing',['Số khách tiềm năng đủ chuẩn','Chi phí cho một khách tiềm năng','Tỷ lệ chuyển đổi','Tiến độ chiến dịch đúng kế hoạch']],
[/cong nghe|lap trinh|\bit\b|ky thuat phan mem/,'Công nghệ thông tin',['Tiến độ đúng cam kết (%)','Lỗi nghiêm trọng sau phát hành','Thời gian xử lý sự cố','Độ sẵn sàng hệ thống']],
[/san xuat|cong nhan|nha may/,'Sản xuất',['Sản lượng so với kế hoạch','Tỷ lệ phế phẩm','Số vụ mất an toàn lao động','Thời gian dừng máy']],
[/cham soc khach|cskh|le tan/,'Chăm sóc khách hàng',['Thời gian phản hồi đầu tiên','Tỷ lệ giải quyết ngay lần đầu','Điểm hài lòng','Số khiếu nại lặp lại']]
];
function kpi(q){
 const who=findPeople(q),hit=KPI.find(k=>k[0].test(who.length===1&&(hr()||isManager())?norm((who[0].dept||'')+' '+(who[0].pos||'')):q));
 if(!hit)return {text:'Chọn bộ phận để mình gợi ý KPI:',buttons:KPI.map(k=>ask(k[1],'gợi ý KPI cho '+k[1]))};
 return {text:'Gợi ý KPI cho '+hit[1]+(who.length===1?' ('+who[0].name+')':'')+':',items:hit[2].map(t=>({text:'• '+t})).concat({text:'Chọn 3–5 chỉ tiêu, ghi rõ mức đạt, trọng số, nguồn số liệu; thống nhất với nhân viên trước kỳ đánh giá.'}),buttons:[open('rv','Mở đánh giá')].filter(Boolean)};
}

/* ── Giao checklist nhận việc / nghỉ việc (ghi dữ liệu, cần xác nhận) ── */
function assign(q){
 if(!hr())return deny;
 const kind=/nghi viec|thoi viec|offboarding/.test(q)?'tk_offboard':'tk_onboard',who=findPeople(q);
 const what=kind==='tk_onboard'?'nhận việc':'nghỉ việc';
 if(!who.length)return {text:'Cho mình tên người nhận, ví dụ: "giao checklist '+what+' cho Nguyễn Văn A".'};
 if(who.length>1)return {text:'Có nhiều người trùng tên, bạn chọn:',buttons:who.slice(0,8).map(e=>ask(e.name,'giao checklist '+what+' cho '+e.name))};
 const e=who[0],have=(DB.tasks||[]).filter(x=>String(x.user_id)===String(e.id)&&x.kind===t(kind));
 let used=false;
 return {text:'Sẽ giao '+TPL[kind].length+' việc '+what+' cho '+e.name+'. Bạn xác nhận?'+(have.length?' ⚠️ Người này đã có '+have.length+' việc loại này, giao thêm sẽ bị trùng.':''),items:TPL[kind].map(x=>({text:'• '+x})),buttons:[
  {label:'Xác nhận giao',primary:true,run:async()=>{if(used)return;used=true;try{const r=await sb.from('tasks').insert(TPL[kind].map(x=>({user_id:e.id,kind:t(kind),title:x})));if(r&&r.error)throw new Error(r.error.message);await load();A.ask('nhiệm vụ của '+e.name)}catch(err){used=false;alert('Không giao được: '+(err.message||err))}}},
  open('tk','Mở nhiệm vụ')].filter(Boolean)};
}

/* ── Báo cáo nhân sự tháng (tải Word) ── */
function monthly(q){
 if(!hr())return deny;
 const month=monthArg(q),mm=month.slice(5)+'/'+month.slice(0,4),d=workforceData(),inM=x=>String(x||'').startsWith(month);
 const leaves=L.filter(l=>l.status==='Duyet'&&inM(l.from_date)),otH=Math.round(sum((DB.overtime_records||[]).filter(x=>x.status==='approved'&&inM(x.work_day)),x=>x.minutes)/6)/10;
 const run=RUN.filter(r=>r.month===month);
 const rows=[['Nhân sự đang làm việc (tại ngày lập)',d.act.length],['Vào mới trong tháng',d.act.filter(e=>inM(e.start_date)).length],['Đơn nghỉ đã duyệt',leaves.length],['Ngày nghỉ (theo đơn)',sum(leaves,l=>dl(l.from_date,l.to_date).length)],['Giờ tăng ca đã duyệt',otH],['Quỹ lương thực nhận (bảng đã khóa)',run.length?money(sum(run,r=>r.net)):'chưa khóa'],['Hợp đồng hết hạn tháng sau',(()=>{const x=new Date(month+'-15T12:00:00');x.setMonth(x.getMonth()+1);const n=iso(x).slice(0,7);return (DB.contracts||[]).filter(c=>String(c.end_date||'').startsWith(n)).length})()]];
 const esc=s=>String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
 const table=r=>'<table border="1" cellspacing="0" cellpadding="6" style="border-collapse:collapse">'+r.map(x=>'<tr><td>'+esc(x[0])+'</td><td align="right">'+esc(x[1])+'</td></tr>').join('')+'</table>';
 return {text:'Báo cáo nhân sự tháng '+mm+':',rows,buttons:[{label:'Tải Word',primary:true,run:()=>save('bao-cao-nhan-su-'+month+'.doc','application/msword','<html><meta charset="utf-8"><body style="font-family:Times New Roman;font-size:13pt"><h2>BÁO CÁO NHÂN SỰ THÁNG '+mm+'</h2><p>Ngày lập: '+fd(td)+'</p><h3>1. Số liệu chính</h3>'+table(rows)+'<h3>2. Cơ cấu theo phòng ban</h3>'+table(top(d.dept,30))+'<h3>3. Nhận xét và đề xuất</h3><p>……………</p></body></html>')},ask('Đi trễ','phân tích đi trễ tháng '+(+month.slice(5))),ask('Tăng ca','phân tích tăng ca tháng '+(+month.slice(5)))]};
}

/* ── Menu chức năng theo nhóm ── */
const MENU=[
['Nhân sự & hồ sơ','hr',['Hồ sơ nào còn thiếu thông tin','Thống kê cơ cấu nhân sự','Bản tin hôm nay','Hợp đồng sắp hết hạn 60 ngày','Xuất lịch nhắc hạn hợp đồng']],
['Nghỉ phép & chấm công','all',['Số ngày phép còn lại','Ai nghỉ hôm nay','Từ 1/4/2027 đến 30/4/2027 có bao nhiêu ngày làm việc']],
['Quản lý đội ngũ','mg',['Duyệt đơn nghỉ','Ai đi trễ nhiều nhất tháng này','Phân tích tăng ca tháng này','Gợi ý KPI cho kế toán']],
['Lương & kế toán','hr',['Làm bảng lương tháng này','Bút toán lương tháng này','Tổng hợp phải nộp tháng này','Lịch hạn nộp kế toán','Danh sách chi lương qua ngân hàng','Đối chiếu lương với tháng trước','Chi phí nhân sự theo phòng ban']],
['Của tôi','all',['Phiếu lương của tôi','Tính quyền lợi nghỉ việc của tôi','Công việc quá hạn','Nhiệm vụ của tôi']],
['Luật, thuế & tham mưu','all',['Trợ cấp thôi việc tính thế nào','Tư vấn chấm dứt hợp đồng','Rà soát rủi ro nhân sự','Quyết toán thuế năm 2026 thu nhập 360 triệu 1 người phụ thuộc']],
['Văn bản & quy trình','hr',['Soạn văn bản','Quy trình tuyển dụng','Quy trình đào tạo','Bảng phép năm toàn công ty','Báo cáo nhân sự tháng này']]
];
const allowedMenu=()=>MENU.filter(m=>m[1]==='all'||hr()||(m[1]==='mg'&&isManager())).map(m=>[m[0],m[2].filter(x=>hr()||x!=='Rà soát rủi ro nhân sự')]);
function menu(q){
 const g=allowedMenu().find(m=>norm('nhom '+m[0])===norm(q));
 if(g)return {text:g[0]+' — bấm để chạy:',buttons:g[1].map(x=>ask(x,x)).concat(ask('← Tất cả nhóm','trợ giúp'))};
 return {text:'Mình giúp được các nhóm việc dưới đây. Bấm một nhóm, hoặc gõ thẳng câu hỏi (ví dụ "thông tin nhân viên" kèm tên).',buttons:allowedMenu().map(m=>ask(m[0],'nhóm '+m[0]))};
}
const reg=(id,name,ex,m,run)=>A.registerSkill({id,priority:true,n:[name,name],d:[name,name],ex:[ex,ex],m,run});
reg('ins-menu','Menu chức năng','Trợ giúp',q=>/^(tro giup|help|menu|huong dan|(xem )?(danh sach )?(chuc nang|ky nang)|(ban|agent|minh) (lam|giup) duoc (nhung )?gi)$/.test(q)||MENU.some(m=>norm('nhom '+m[0])===norm(q)),menu);
reg('ins-hire','Chi phí tuyển một người','Tuyển 1 người lương 15 triệu tốn bao nhiêu',q=>/(tuyen|thue)( them)?( \d+| mot)? (nguoi|nhan vien).{0,40}luong \d|chi phi tuyen.{0,30}luong \d/.test(q),hireCost);
reg('ins-quality','Hồ sơ còn thiếu','Hồ sơ nào còn thiếu thông tin',q=>/(ho so|du lieu|thong tin).{0,20}(con thieu|chua du|chua day du)|(ai|nhung ai).{0,10}(con )?thieu (ho so|thong tin|ma so|cccd|tai khoan)/.test(q),quality);
reg('ins-leave','Bảng phép năm','Bảng phép năm toàn công ty',q=>/bang (theo doi )?phep|phep (nam )?(toan (cong ty|bo)|cua (cong ty|moi nguoi|tat ca))|tong hop phep/.test(q),leaveTable);
reg('ins-workforce','Cơ cấu nhân sự','Thống kê cơ cấu và biến động nhân sự',q=>/(co cau|bien dong|thong ke) (va bien dong )?nhan su|bien dong nhan su|tham nien (nhan su|cong ty)/.test(q),workforce);
reg('ins-late','Phân tích đi trễ','Ai đi trễ nhiều nhất tháng này',q=>/di (tre|muon)|quen cham|phan tich cham cong/.test(q)&&!/xin|don |luat|phat|quy che|quy dinh|noi quy|chinh sach|\btoi\b|cua minh/.test(q),late);
reg('ins-ot','Phân tích tăng ca','Phân tích tăng ca tháng này',q=>/(phan tich|thong ke|tong hop) (tang ca|ot|lam them)|ai tang ca nhieu/.test(q),overtime);
reg('ins-kpi','Gợi ý KPI','Gợi ý KPI cho kế toán',q=>/(goi y|de xuat|mau|xay dung|dat) (bo )?kpi|kpi (cho|vi tri|bo phan|phong)/.test(q),kpi);
reg('ins-assign','Giao checklist','Giao checklist nhận việc cho …',q=>/^(giao|tao|phan)( viec)? (checklist|cong viec|viec) (nhan viec|onboarding|nghi viec|offboarding|thoi viec)/.test(q),assign);
reg('ins-monthly','Báo cáo tháng','Báo cáo nhân sự tháng này',q=>/bao cao (nhan su |hr |tong hop )?(thang( nay| truoc| \d{1,2})?\b|hang thang)/.test(q)&&!/luong|cham cong|nghi phep/.test(q),monthly);
})();
