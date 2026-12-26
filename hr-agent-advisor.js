/* HR Agent – cố vấn: hồ sơ nhân viên toàn diện, phép, ngày công, quyết toán thuế,
   rà soát rủi ro, tham mưu theo luật, quy trình, kiểm tra trước khi làm lương. Chỉ đọc. */
(()=>{
'use strict';
const A=window.hxAgent;
if(!A||typeof A.registerSkill!=='function')return;
const norm=s=>String(s==null?'':s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[đĐ]/g,'d').toLowerCase().replace(/[^a-z0-9/.\- ]+/g,' ').replace(/\s+/g,' ').trim();
const fd=k=>k?String(k).slice(0,10).split('-').reverse().join('/'):'—';
const money=n=>Math.round(+n||0).toLocaleString('vi-VN')+' ₫';
const canGo=r=>!!ROUTES[r]&&!(window.hxHidden&&window.hxHidden.has(r))&&(!ROUTES[r].mgmt||hr()||(isManager()&&MANAGER_ALLOWED.has(r)));
const open=(r,label)=>canGo(r)?{label,run:()=>{A.close();go(r)}}:null;
const ask=(label,q)=>({label,run:()=>A.ask(q)});
const deny={text:'Việc này cần quyền HR.'};
const NOTE='Tham mưu theo quy định phổ biến của BLLĐ 45/2019/QH14 và văn bản liên quan; hãy đối chiếu văn bản gốc và hồ sơ thực tế trước khi ra quyết định.';
const days=(a,b)=>Math.round((new Date(b+'T12:00:00')-new Date(a+'T12:00:00'))/864e5);
const active=()=>P.filter(e=>empIsActive(e));
const contractsOf=id=>(DB.contracts||[]).filter(c=>String(c.user_id)===String(id)).sort((a,b)=>String(b.start_date||'').localeCompare(String(a.start_date||'')));
const ctype=c=>{const v=norm(c.type);for(const k of ['ct_intern','ct_probation','ct_fixed','ct_indef','ct_contractor']){if(v===k||v===norm(I18N.vi[k])||v===norm((I18N.en||{})[k]))return k.slice(3)}return /thu viec|probation/.test(v)?'probation':/khong xac dinh|indefinite/.test(v)?'indef':/xac dinh|fixed/.test(v)?'fixed':''};
function peopleIn(q){
 const s=' '+q+' ';
 const full=P.filter(e=>e.name&&s.includes(' '+norm(e.name)+' '));
 if(full.length){const n=Math.max(...full.map(e=>norm(e.name).length));return full.filter(e=>norm(e.name).length===n)}
 /* Tên gọi ngắn hoặc trùng: lấy cụm từ dài nhất (từ 2 chữ) trong câu có trong tên nhân viên. */
 const w=q.split(' ');
 for(let len=Math.min(5,w.length);len>1;len--)for(let i=0;i+len<=w.length;i++){
  const k=' '+w.slice(i,i+len).join(' ')+' ',hit=P.filter(e=>(' '+norm(e.name)+' ').includes(k));
  if(hit.length)return hit;
 }
 return [];
}
const pick=(list,prefix)=>({text:'Có '+list.length+' người trùng tên, bạn chọn:',buttons:list.slice(0,8).map(e=>ask(e.name+(e.dept?' · '+e.dept:''),prefix+' '+e.name))});
/* Phép năm: 12 ngày, cứ đủ 5 năm thêm 1 ngày (Điều 113, 114); dưới 12 tháng tính theo số tháng. */
function leaveRight(start,at){
 if(!start)return null;
 const s=new Date(String(start).slice(0,10)+'T12:00:00'),n=new Date(at+'T12:00:00');
 let months=(n.getFullYear()-s.getFullYear())*12+n.getMonth()-s.getMonth()-(n.getDate()<s.getDate()?1:0);
 if(months<0)months=0;
 const years=Math.floor(months/12),base=12;
 return {months,years,total:months<12?months*base/12:base+Math.floor(years/5)};
}

/* ── Hồ sơ toàn diện ── */
function profile(e){
 const self=String(e.id)===String(ME.id),full=hr()||self;
 const rows=[['Phòng ban',e.dept||'—'],['Chức vụ',e.pos||'—'],['Trạng thái',empIsActive(e)?'Đang làm việc':'Đã nghỉ việc']];
 if(!full)return {text:e.name,rows:rows};
 const ct=contractsOf(e.id)[0],lr=leaveRight(e.start_date,td),yr=td.slice(0,4);
 const taken=L.filter(l=>String(l.user_id)===String(e.id)&&l.status==='Duyet'&&String(l.from_date).slice(0,4)===yr);
 const sum=f=>taken.filter(f).reduce((n,l)=>n+dl(l.from_date,l.to_date).length,0);
 const annual=sum(l=>/phép năm|phep nam|annual/i.test(l.type||''));
 const pending=L.filter(l=>String(l.user_id)===String(e.id)&&l.status==='Cho').length;
 const sl=SL?(Array.isArray(SL)?SL.find(x=>String(x.user_id)===String(e.id)):SL[e.id]):null;
 const assets=(DB.assets||[]).filter(a=>String(a.user_id)===String(e.id)).map(a=>a.name).filter(Boolean);
 const deps=(DB.tax_dependents||[]).filter(d=>String(d.user_id)===String(e.id)&&d.status==='verified').length;
 rows.push(['Email',e.email||'—'],['Điện thoại',e.phone||'—'],['Ngày vào',fd(e.start_date)]);
 if(lr)rows.push(['Thâm niên',lr.years+' năm '+(lr.months%12)+' tháng'],['Phép năm theo luật',(Math.round(lr.total*10)/10)+' ngày']);
 rows.push(['Đã nghỉ phép năm '+yr,annual+' ngày'],['Tổng ngày nghỉ đã duyệt '+yr,sum(()=>true)+' ngày'],['Đơn nghỉ chờ duyệt',pending]);
 rows.push(['Hợp đồng',ct?(ct.type||'—')+' · '+fd(ct.start_date)+' → '+(ct.end_date?fd(ct.end_date):'không thời hạn'):'Chưa có trong hệ thống']);
 if(sl)rows.push(['Lương cơ bản',money(sl.sal)],['Phụ cấp',money(sl.al)]);
 rows.push(['Liên hệ khẩn cấp',[e.emergency_contact_name,e.emergency_contact_phone].filter(Boolean).join(' · ')||'Chưa khai']);
 rows.push(['Người phụ thuộc đã xác nhận',deps],['Tài sản đang giữ',assets.join(', ')||'—']);
 const history=(DB.employee_history||[]).filter(h=>String(h.user_id||h.employee_id)===String(e.id)).map(h=>[String(h.effective_date||h.created_at||''),[h.old_value,h.new_value].filter(Boolean).join(' → ')||h.change_type||'Thay đổi',h.reason]).sort((x,y)=>y[0].localeCompare(x[0])).slice(0,5);
 return {text:'Hồ sơ '+e.name,rows,items:history.map(h=>({text:'• '+fd(h[0])+' · '+h[1]+(h[2]?' · '+h[2]:'')})),buttons:hr()?[{label:'Mở hồ sơ',run:()=>{A.close();go('emp',{user:e.id})}}]:[]};
}

/* ── Ngày làm việc giữa hai mốc ── */
function parseDates(q){
 const y=+td.slice(0,4);
 return [...q.matchAll(/(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](\d{4}))?/g)].map(m=>{const d=new Date(+(m[3]||y),+m[2]-1,+m[1],12);return d.getMonth()===+m[2]-1&&d.getDate()===+m[1]?iso(d):null}).filter(Boolean);
}
function workdays(q){
 const [a,b]=parseDates(q);
 if(!a||!b||b<a||days(a,b)>731)return {text:'Cho mình hai ngày theo dạng ngày/tháng/năm, ví dụ: "từ 1/4/2027 đến 30/4/2027 có bao nhiêu ngày làm việc".'};
 let work=0,weekend=0;const hol=[];
 for(let d=new Date(a+'T12:00:00');iso(d)<=b;d.setDate(d.getDate()+1)){const k=iso(d),w=d.getDay();if(HOL.has(k))hol.push(fd(k));else if(w===0||w===6)weekend++;else work++}
 return {text:'Từ '+fd(a)+' đến '+fd(b)+' (tính tuần làm thứ 2 – thứ 6):',rows:[['Ngày làm việc',work],['Thứ 7, Chủ nhật',weekend],['Ngày lễ theo lịch của hệ thống',hol.length?hol.join(', '):'không có']],items:[...HOL].some(k=>k.startsWith(a.slice(0,4)))?[]:[{text:'⚠️ Lịch hệ thống chưa có ngày lễ nào của năm '+a.slice(0,4)+', nên số ngày làm việc có thể cao hơn thực tế.'}],buttons:[open('cfg','Kiểm tra lịch nghỉ lễ')]};
}

/* ── Quyết toán thuế TNCN ── */
function rule(key,date){return (DB.payroll_rules||[]).filter(r=>r.rule_key===key&&r.active!==false&&(!r.effective_from||r.effective_from<=date)).sort((a,b)=>String(b.effective_from||'').localeCompare(String(a.effective_from||'')))[0]}
function amount(q,re){const m=q.match(re);if(!m)return null;let n=parseFloat(m[1].replace(/\.(?=\d{3})/g,'').replace(',','.'));const u=m[2]||'';if(/^ty/.test(u))n*=1e9;else if(/^(trieu|tr)$/.test(u))n*=1e6;else if(/^(k|nghin)$/.test(u))n*=1e3;return Math.round(n)}
const NUM='(\\d[\\d.]*(?:,\\d+)?)\\s*(ty|trieu|tr|k|nghin)?';
function finalize(q){
 if(!hr()&&/nhan vien/.test(q))return deny;
 const ym=q.match(/nam (20\d\d)/),year=ym?ym[1]:td.slice(0,4),date=year+'-12-31';
 const income=amount(q,new RegExp('(?:thu nhap|tong luong|luong)(?: ca nam| nam 20\\d\\d| nam)? '+NUM));
 if(!income||income<1e6)return {text:'Cho mình tổng thu nhập chịu thuế cả năm, ví dụ: "quyết toán thuế năm 2026 thu nhập 360 triệu, 1 người phụ thuộc, bảo hiểm 25 triệu, đã khấu trừ 8 triệu".'};
 const p=rule('pit_personal_deduction',date),d=rule('pit_dependent_deduction',date),br=rule('pit_brackets_json',date);
 let brackets;try{brackets=JSON.parse(br.text_value)}catch(e){}
 if(!p||!d||!Array.isArray(brackets))return {text:'Chưa có tham số thuế năm '+year+' trong hệ thống nên mình không tính. HR nạp tại Pháp luật HR → Tham số luật.',buttons:[open('law','Mở Pháp luật HR')]};
 const dm=q.match(/(\d+) (?:nguoi phu thuoc|npt)/),deps=dm?+dm[1]:0;
 const ins=amount(q,new RegExp('(?:bao hiem|bhxh)(?: bat buoc| da dong| da tru)* '+NUM)),paid=amount(q,new RegExp('(?:da khau tru|da nop|da tru thue|tam nop)(?: thue)? '+NUM));
 const taxable=Math.max(0,income-12*p.numeric_value-12*deps*d.numeric_value-(ins||0));
 let tax=0,low=0;for(const [top,rate] of brackets){const hi=top===null?Infinity:top*12;if(taxable>low)tax+=(Math.min(taxable,hi)-low)*rate;low=hi}
 tax=Math.round(tax);
 const rows=[['Năm tính thuế',year],['Thu nhập chịu thuế',money(income)],['Giảm trừ bản thân (12 tháng)',money(12*p.numeric_value)],['Giảm trừ phụ thuộc ('+deps+' người, 12 tháng)',money(12*deps*d.numeric_value)],['Bảo hiểm bắt buộc',ins==null?'chưa nhập (tính 0)':money(ins)],['Thu nhập tính thuế',money(taxable)],['Thuế TNCN cả năm',money(tax)]];
 if(paid!=null)rows.push([tax>=paid?'Còn phải nộp':'Nộp thừa (được hoàn hoặc bù trừ)',money(Math.abs(tax-paid))]);
 return {text:'Ước tính quyết toán thuế TNCN (cá nhân cư trú, đủ 12 tháng):',rows,items:[{text:'Chưa tính: đóng góp từ thiện, bảo hiểm hưu trí tự nguyện, khoản miễn thuế, thu nhập nơi khác. Ước tính để đối chiếu, không thay tờ khai quyết toán.'}],buttons:[open('law','Xem tham số luật')]};
}

/* ── Rà soát rủi ro tuân thủ ── */
function findings(){
 const out=[],add=(level,title,names,basis,act,route)=>{if(names.length)out.push({level,title,names,basis,act,route})};
 const emps=active(),nm=e=>e.name;
 if((DB.contracts||[]).length){
  add(2,'Đang làm việc nhưng chưa có hợp đồng trong hệ thống',emps.filter(e=>!contractsOf(e.id).length).map(nm),'Điều 13, 14 BLLĐ','Ký và nhập hợp đồng ngay.','ct');
  add(2,'Hợp đồng đã hết hạn, chưa có hợp đồng mới',emps.filter(e=>{const c=contractsOf(e.id)[0];return c&&c.end_date&&c.end_date<td}).map(e=>{const c=contractsOf(e.id)[0];return e.name+' (hết '+fd(c.end_date)+(days(c.end_date,td)>30?', quá 30 ngày':'')+')'}),'Điều 20 khoản 2 BLLĐ','Quá 30 ngày không ký mới, hợp đồng cũ có thể chuyển thành không xác định thời hạn (hoặc theo loại đã giao kết). Ký mới hoặc chấm dứt đúng thủ tục.','ct');
  add(1,'Hợp đồng hết hạn trong 45 ngày',emps.filter(e=>{const c=contractsOf(e.id)[0];return c&&c.end_date&&c.end_date>=td&&days(td,c.end_date)<=45}).map(e=>e.name+' ('+fd(contractsOf(e.id)[0].end_date)+')'),'Điều 45 BLLĐ','Quyết định tái ký hay không và thông báo bằng văn bản cho người lao động.','ct');
  add(1,'Đã ký từ 2 hợp đồng xác định thời hạn',emps.filter(e=>{const c=contractsOf(e.id);return c.filter(x=>ctype(x)==='fixed').length>=2&&ctype(c[0])==='fixed'}).map(nm),'Điều 20 khoản 2 điểm c BLLĐ','Lần ký tiếp theo phải là không xác định thời hạn (trừ ngoại lệ luật định).','ct');
  add(2,'Thử việc dài quá 180 ngày',emps.filter(e=>contractsOf(e.id).some(c=>ctype(c)==='probation'&&c.start_date&&c.end_date&&days(c.start_date,c.end_date)>=180)).map(nm),'Điều 25 BLLĐ','Rút đúng thời hạn: 180 ngày (quản lý doanh nghiệp), 60, 30 hoặc 6 ngày tùy công việc.','ct');
 }
 const mw=[1,2,3,4].map(i=>rule('region_min_wage_'+i,td));
 if(SL){const get=id=>Array.isArray(SL)?SL.find(x=>String(x.user_id)===String(id)):SL[id];
  add(2,'Lương cơ bản thấp hơn lương tối thiểu vùng',emps.filter(e=>{const s=get(e.id);const r=s&&mw[(s.region||1)-1];return r&&+s.sal>0&&+s.sal<r.numeric_value}).map(nm),'Nghị định lương tối thiểu đang áp dụng','Điều chỉnh mức lương và phụ lục hợp đồng (kiểm tra cả trường hợp bán thời gian).','emp');
  add(1,'Chưa khai mức lương',emps.filter(e=>!get(e.id)||!(+get(e.id).sal>0)).map(nm),'Điều 90, 95 BLLĐ','Bổ sung trước khi chạy bảng lương.','emp');
 }
 const ot=(DB.overtime_records||[]).filter(x=>x.status==='approved'),hours=(id,pre)=>ot.filter(x=>String(x.user_id)===String(id)&&String(x.work_day).startsWith(pre)).reduce((n,x)=>n+(+x.minutes||0)/60,0);
 const lim=(k,f)=>(rule(k,td)||{}).numeric_value||f,mm=lim('ot_limit_month',40),yy=lim('ot_limit_year',200);
 add(2,'Tăng ca vượt '+mm+' giờ trong tháng',emps.map(e=>[e,hours(e.id,td.slice(0,7))]).filter(x=>x[1]>mm).map(x=>x[0].name+' ('+Math.round(x[1])+' giờ)'),'Điều 107 BLLĐ','Dừng duyệt thêm, sắp xếp nghỉ bù hoặc phân lại ca.','overtime');
 add(2,'Tăng ca vượt '+yy+' giờ trong năm',emps.map(e=>[e,hours(e.id,td.slice(0,4))]).filter(x=>x[1]>yy).map(x=>x[0].name+' ('+Math.round(x[1])+' giờ)'),'Điều 107 BLLĐ (một số ngành được đến 300 giờ, phải thông báo cơ quan lao động)','Kiểm tra ngành nghề có thuộc diện 300 giờ không.','overtime');
 add(1,'Đơn nghỉ đã tới ngày mà chưa duyệt',L.filter(l=>l.status==='Cho'&&String(l.from_date)<=td).map(l=>(P.find(e=>String(e.id)===String(l.user_id))||{}).name||l.name||'?'),'Quy chế nội bộ','Duyệt hoặc từ chối để chấm công và lương đúng.','leave');
 return out.sort((a,b)=>b.level-a.level);
}
function audit(){
 if(!hr())return deny;
 const f=findings();
 if(!f.length)return {text:'Chưa phát hiện rủi ro trong các hạng mục mình kiểm tra được (hợp đồng, lương tối thiểu, tăng ca, đơn tồn). Kết quả phụ thuộc dữ liệu đã nhập.'};
 return {text:'Phát hiện '+f.length+' nhóm rủi ro (🔴 cần xử lý ngay, 🟡 cần theo dõi):',items:f.map(x=>({text:(x.level===2?'🔴 ':'🟡 ')+x.title+' — '+x.names.length+': '+x.names.slice(0,5).join(', ')+(x.names.length>5?'…':'')+'\n↳ Căn cứ: '+x.basis+'\n↳ Đề xuất: '+x.act,buttons:[open(x.route,'Xử lý')].filter(Boolean)})),buttons:[{label:'Xuất Excel',run:exportRisk},ask('Quy trình chấm dứt hợp đồng','tư vấn chấm dứt hợp đồng')]};
}

/* ── Tham mưu quyết định ── */
const ADVICE=[
['dismiss',/sa thai|ky luat|vi pham noi quy/,'Xử lý kỷ luật, sa thải',
 ['Chỉ sa thải trong các trường hợp Điều 125: trộm cắp, tham ô, đánh bạc, cố ý gây thương tích, ma túy tại nơi làm việc; tiết lộ bí mật, xâm phạm tài sản/sở hữu trí tuệ hoặc gây thiệt hại nghiêm trọng; quấy rối tình dục theo nội quy; tái phạm khi đang bị kỷ luật; tự ý bỏ việc 5 ngày cộng dồn/30 ngày hoặc 20 ngày cộng dồn/365 ngày không có lý do chính đáng.','Bước 1: lập biên bản vi phạm, thu thập chứng cứ (công ty có nghĩa vụ chứng minh lỗi).','Bước 2: kiểm tra thời hiệu: 6 tháng, riêng tài chính, tài sản, bí mật là 12 tháng (Điều 123).','Bước 3: họp kỷ luật có người lao động, tổ chức đại diện người lao động; người lao động được tự bào chữa hoặc nhờ luật sư (Điều 122).','Bước 4: ra quyết định đúng thẩm quyền, trong thời hiệu.'],
 'Rủi ro: sai căn cứ hoặc thủ tục có thể bị tuyên trái luật. Không phạt tiền, cắt lương thay kỷ luật (Điều 127). Không kỷ luật khi người lao động nghỉ ốm, thai sản, nuôi con dưới 12 tháng, đang bị tạm giữ.'],
['terminate',/cham dut hop dong|cho nghi viec|duoi viec|khong tai ky|don phuong/,'Công ty chấm dứt hợp đồng',
 ['Chọn đúng căn cứ: hết hạn, thỏa thuận (an toàn nhất), đơn phương theo Điều 36, hoặc thay đổi cơ cấu (Điều 42).','Đơn phương (Điều 36): thường xuyên không hoàn thành công việc theo tiêu chí đã ban hành; ốm đau kéo dài; bất khả kháng; không có mặt sau tạm hoãn; đủ tuổi hưu; bỏ việc từ 5 ngày liên tục; cung cấp thông tin sai khi ký.','Báo trước: 45 ngày (không xác định thời hạn), 30 ngày (12–36 tháng), 3 ngày làm việc (dưới 12 tháng).','Kiểm tra Điều 37: không đơn phương khi đang ốm, nghỉ phép được đồng ý, mang thai, thai sản, nuôi con dưới 12 tháng.','Chốt trong 14 ngày làm việc: lương, phép chưa nghỉ, trợ cấp thôi việc, sổ BHXH (Điều 48).'],
 'Rủi ro nếu trái luật (Điều 41): nhận lại làm việc, trả lương và đóng bảo hiểm những ngày không được làm, cộng ít nhất 2 tháng lương. Khuyến nghị: ưu tiên thỏa thuận chấm dứt bằng văn bản.'],
['layoff',/cat giam|tinh gian|tai co cau|layoff/,'Cắt giảm nhân sự do tái cơ cấu',
 ['Xác định đúng lý do thay đổi cơ cấu, công nghệ hoặc kinh tế (Điều 42).','Lập phương án sử dụng lao động (Điều 44), trao đổi với tổ chức đại diện người lao động.','Cho từ 2 người trở lên: thông báo trước 30 ngày cho người lao động và cơ quan lao động cấp tỉnh.','Trả trợ cấp mất việc: mỗi năm 1 tháng lương, tối thiểu 2 tháng (Điều 47).'],
 'Rủi ro lớn nhất là thiếu phương án sử dụng lao động hoặc thiếu thông báo. Cân nhắc đào tạo lại, điều chuyển, thỏa thuận tự nguyện trước.'],
['transfer',/dieu chuyen|luan chuyen|chuyen cong viec/,'Điều chuyển làm công việc khác',
 ['Nội quy/lý do phải nêu rõ trường hợp được điều chuyển (Điều 29).','Tối đa 60 ngày làm việc cộng dồn mỗi năm nếu người lao động không đồng ý thêm.','Báo trước ít nhất 3 ngày làm việc, ghi rõ thời hạn, bố trí phù hợp sức khỏe.','30 ngày đầu giữ lương cũ nếu lương mới thấp hơn; sau đó ít nhất 85% và không dưới tối thiểu vùng.'],
 'Rủi ro: điều chuyển quá hạn không có đồng ý bằng văn bản, người lao động được quyền từ chối.'],
['salarycut',/giam luong|ha luong|cat luong|tru luong/,'Giảm hoặc khấu trừ lương',
 ['Giảm lương phải được người lao động đồng ý và ký phụ lục hợp đồng (Điều 33).','Khấu trừ chỉ để bồi thường hư hỏng dụng cụ, tài sản (Điều 102), tối đa 30% lương thực trả hằng tháng.','Không dùng phạt tiền hay cắt lương làm hình thức kỷ luật (Điều 127).'],
 'Rủi ro: đơn phương giảm lương là vi phạm, người lao động có thể nghỉ ngay không cần báo trước (Điều 35).'],
['probation',/thu viec/,'Quản lý thử việc',
 ['Thời gian tối đa: 180 ngày (quản lý doanh nghiệp), 60 ngày (cao đẳng trở lên), 30 ngày (trung cấp, nhân viên nghiệp vụ), 6 ngày (khác). Chỉ thử một lần cho một công việc.','Lương thử việc ít nhất 85% lương công việc đó.','Đặt tiêu chí đánh giá ngay ngày đầu, đánh giá trước khi hết hạn và thông báo kết quả.','Đạt: ký hợp đồng ngay. Không đạt: chấm dứt, không cần báo trước.'],
 'Rủi ro: hết thử việc vẫn để làm mà không thông báo, không ký hợp đồng.'],
['otadvice',/tang ca|lam them/,'Bố trí làm thêm giờ',
 ['Phải được người lao động đồng ý (Điều 107).','Không quá 50% giờ làm bình thường trong ngày, 40 giờ/tháng, 200 giờ/năm (một số ngành 300 giờ).','Trả ít nhất 150% ngày thường, 200% ngày nghỉ tuần, 300% ngày lễ (chưa gồm lương ngày lễ); làm đêm cộng thêm.','Không bố trí cho người mang thai từ tháng 7, nuôi con dưới 12 tháng (nếu không đồng ý).'],
 'Rủi ro: vượt trần bị xử phạt. Kiểm tra bằng lệnh "rà soát rủi ro".'],
['maternity',/thai san|mang thai|nuoi con nho/,'Lao động nữ mang thai, nuôi con nhỏ',
 ['Không sa thải hoặc đơn phương chấm dứt vì kết hôn, mang thai, nghỉ thai sản, nuôi con dưới 12 tháng.','Hợp đồng hết hạn trong thời gian này được ưu tiên giao kết mới.','Không làm đêm, thêm giờ, đi công tác xa từ tháng thứ 7 (tháng thứ 6 ở vùng cao, biên giới).','Lập hồ sơ thai sản đúng hạn để hưởng chế độ BHXH.'],
 'Rủi ro pháp lý và uy tín rất cao; xử lý thận trọng, có văn bản.']
];
function advise(q){
 const a=ADVICE.find(x=>x[1].test(q));
 if(!a)return {text:'Mình tham mưu được: '+ADVICE.map(x=>x[2].toLowerCase()).join('; ')+'.'};
 const who=peopleIn(q),items=a[3].map(t=>({text:'• '+t}));
 if(who.length===1&&hr()){const e=who[0],c=contractsOf(e.id)[0],lr=leaveRight(e.start_date,td);
  items.unshift({text:'Hồ sơ '+e.name+': vào '+fd(e.start_date)+(lr?', thâm niên '+lr.years+' năm '+(lr.months%12)+' tháng':'')+'; hợp đồng '+(c?(c.type||'—')+(c.end_date?' đến '+fd(c.end_date):' không thời hạn'):'chưa có trong hệ thống')+'.'})}
 items.push({text:'⚠️ '+a[4]},{text:NOTE});
 return {text:'Tham mưu: '+a[2],items,buttons:[open('cases','Tình huống tương tự'),open('legalLibrary','Tra văn bản'),open('ct','Hợp đồng')].filter(Boolean)};
}

/* ── Quy trình nghiệp vụ ── */
const FLOW=[
['recruit',/tuyen dung|tuyen nguoi/,'Quy trình tuyển dụng','rc',['Lập yêu cầu tuyển dụng: vị trí, số lượng, lý do, ngân sách; duyệt.','Viết mô tả công việc, tiêu chí chấm; không phân biệt đối xử khi đăng tin.','Sàng lọc hồ sơ, xin đồng ý xử lý dữ liệu cá nhân.','Phỏng vấn theo bộ câu hỏi và thang điểm thống nhất.','Gửi đề nghị nhận việc: lương, ngày vào, thử việc.','Ký hợp đồng thử việc/lao động, chuyển sang onboarding.']],
['training',/dao tao/,'Quy trình đào tạo','training',['Xác định nhu cầu từ đánh giá hiệu suất và kế hoạch kinh doanh.','Đặt mục tiêu đo được, lập ngân sách.','Mở khóa học, ghi danh, thông báo lịch.','Đào tạo, điểm danh.','Đánh giá sau khóa và sau 1–3 tháng.','Nếu công ty trả phí lớn: ký hợp đồng đào tạo nghề (Điều 62) trước khi học.']],
['payrollflow',/bang luong|tinh luong/,'Quy trình làm bảng lương','pay',['Khóa công: duyệt đơn nghỉ, giải trình công, tăng ca.','Cập nhật thay đổi: người mới, nghỉ việc, lương, người phụ thuộc.','Chạy "kiểm tra bảng lương" để rà thiếu sót.','Đối chiếu bảo hiểm, thuế, tạm ứng, thưởng.','Trình duyệt, khóa kỳ lương, gửi phiếu lương.','Nộp BHXH và kê khai thuế đúng hạn.']],
['onboard',/onboarding|nhan viec|hoi nhap/,'Quy trình nhận việc','onboarding',['Trước ngày vào: hợp đồng, tài khoản, thiết bị, người hướng dẫn.','Ngày đầu: nội quy, an toàn lao động, bảo mật.','Tuần đầu: mục tiêu thử việc và tiêu chí đánh giá.','Báo tăng BHXH đúng hạn.','Đánh giá giữa kỳ và cuối thử việc.']],
['offboard',/offboarding|nghi viec|thoi viec/,'Quy trình nghỉ việc','offboarding',['Nhận đơn, kiểm tra thời hạn báo trước.','Bàn giao công việc, tài sản, thu hồi quyền truy cập.','Chốt công, phép chưa nghỉ, tạm ứng, trợ cấp.','Thanh toán trong 14 ngày làm việc.','Quyết định chấm dứt, chốt sổ BHXH, chứng từ thuế.','Phỏng vấn nghỉ việc.']]
];
function flow(q){
 const f=FLOW.find(x=>x[1].test(q));
 return {text:f[2],items:f[4].map((t,i)=>({text:(i+1)+'. '+t})),buttons:[open(f[3],'Mở chức năng'),f[0]==='payrollflow'&&hr()?ask('Kiểm tra bảng lương','kiểm tra bảng lương'):null].filter(Boolean)};
}

/* ── Kiểm tra trước khi làm lương ── */
function paycheck(){
 if(!hr())return deny;
 const month=PM,inM=x=>String(x||'').slice(0,7)===month,get=id=>Array.isArray(SL)?SL.find(x=>String(x.user_id)===String(id)):(SL||{})[id];
 const rows=[['Kỳ lương đang chọn',month],['Đã khóa',RUN.some(x=>x.month===month)?'Có':'Chưa'],['Đơn nghỉ chờ duyệt',L.filter(l=>l.status==='Cho'&&inM(l.from_date)).length],['Tăng ca chờ duyệt',(DB.overtime_records||[]).filter(x=>inM(x.work_day)&&x.status==='pending').length],['Giải trình công chờ',(DB.attendance_adjustments||[]).filter(x=>x.status==='pending').length],['Người chưa khai lương',active().filter(e=>!(+(get(e.id)||{}).sal>0)).length]];
 try{const p=payRows(),s=k=>p.reduce((n,r)=>n+(+r[k]||0),0);rows.push(['Số người trong bảng',p.length]);if(p.length&&p[0].net!=null)rows.push(['Tổng thực nhận (tạm tính)',money(s('net'))])}catch(e){}
 return {text:'Kiểm tra trước khi chốt lương (mình không tự khóa hay sửa số):',rows,buttons:[open('pay','Mở bảng lương'),open('leave','Duyệt nghỉ'),open('overtime','Duyệt tăng ca')].filter(Boolean)};
}

/* ── Soạn văn bản (bản nháp, điền sẵn từ hồ sơ) ── */
const B='……………';
const DOCS=[
['offer',/thu moi (nhan viec|lam viec)|thu de nghi/,'THƯ MỜI NHẬN VIỆC',p=>['Kính gửi: '+p.name,'Chúng tôi trân trọng mời bạn vào vị trí '+p.pos+', phòng '+p.dept+'.','Ngày bắt đầu: '+B+'. Địa điểm làm việc: '+B+'.','Thử việc: '+B+' ngày, lương thử việc '+B+' (ít nhất 85% lương chính thức).','Lương chính thức: '+B+'. Phụ cấp: '+B+'.','Vui lòng phản hồi trước ngày '+B+'.']],
['terminate',/quyet dinh (cham dut|nghi viec|thoi viec)/,'QUYẾT ĐỊNH\nVề việc chấm dứt hợp đồng lao động',p=>['Căn cứ Bộ luật Lao động số 45/2019/QH14;','Căn cứ hợp đồng lao động '+p.contract+';','Căn cứ '+B+' (đơn xin nghỉ / thỏa thuận / lý do chấm dứt).','QUYẾT ĐỊNH:','Điều 1. Chấm dứt hợp đồng lao động với '+p.name+', '+p.pos+', phòng '+p.dept+', kể từ ngày '+B+'.','Điều 2. Công ty và người lao động thanh toán các khoản liên quan trong 14 ngày làm việc; công ty hoàn tất xác nhận BHXH và trả lại giấy tờ.','Điều 3. Phòng Nhân sự, Kế toán và ông/bà '+p.name+' chịu trách nhiệm thi hành.']],
['norenew',/(thong bao).{0,20}(khong tai ky|het han hop dong|khong gia han)/,'THÔNG BÁO\nVề việc hết hạn hợp đồng lao động',p=>['Kính gửi: '+p.name+' – '+p.pos+', phòng '+p.dept+'.','Hợp đồng lao động '+p.contract+' sẽ hết hạn. Công ty không tiếp tục giao kết hợp đồng mới.','Ngày làm việc cuối cùng: '+B+'.','Đề nghị bàn giao công việc, tài sản trước ngày trên. Công ty thanh toán đầy đủ quyền lợi theo quy định.']],
['minutes',/bien ban (vi pham|ky luat|su viec)/,'BIÊN BẢN VI PHẠM',p=>['Thời gian lập: '+B+'. Địa điểm: '+B+'.','Người vi phạm: '+p.name+' – '+p.pos+', phòng '+p.dept+'.','Nội dung sự việc: '+B,'Chứng cứ, người chứng kiến: '+B,'Điều khoản nội quy liên quan: '+B,'Ý kiến của người lao động: '+B,'Đại diện tổ chức đại diện người lao động: '+B,'Chữ ký các bên: '+B]],
['confirm',/(giay )?xac nhan (cong tac|lam viec|thu nhap)/,'GIẤY XÁC NHẬN',p=>['Công ty xác nhận ông/bà '+p.name+' hiện làm việc tại phòng '+p.dept+', chức vụ '+p.pos+'.','Ngày vào làm: '+p.start+'.','Mức thu nhập (nếu cần xác nhận): '+B+'.','Giấy này cấp theo đề nghị của người lao động để '+B+'.']],
['trial',/(thong bao).{0,20}ket qua thu viec/,'THÔNG BÁO KẾT QUẢ THỬ VIỆC',p=>['Kính gửi: '+p.name+' – '+p.pos+', phòng '+p.dept+'.','Ngày vào làm: '+p.start+'.','Kết quả: ĐẠT / KHÔNG ĐẠT (chọn một).','Nhận xét theo tiêu chí: '+B,'Nếu đạt: công ty giao kết hợp đồng lao động từ ngày '+B+'.']]
];
function download(name,mime,body){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+body],{type:mime}));a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
const html=s=>String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
function draft(q){
 if(!hr())return deny;
 const d=DOCS.find(x=>x[1].test(q));
 if(!d)return {text:'Mình soạn được các mẫu sau, bấm để chọn:',buttons:[['Thư mời nhận việc','soạn thư mời nhận việc'],['Quyết định chấm dứt HĐLĐ','soạn quyết định chấm dứt hợp đồng'],['Thông báo không tái ký','soạn thông báo không tái ký'],['Biên bản vi phạm','soạn biên bản vi phạm'],['Giấy xác nhận công tác','soạn giấy xác nhận công tác'],['Kết quả thử việc','soạn thông báo kết quả thử việc']].map(x=>ask(x[0],x[1]))};
 const who=peopleIn(q);
 if(who.length>1)return pick(who,q.replace(/ (cho|voi|cua) .*$/,'')+' cho');
 const e=who[0],c=e&&contractsOf(e.id)[0];
 const p={name:e?e.name:B,dept:(e&&e.dept)||B,pos:(e&&e.pos)||B,start:e&&e.start_date?fd(e.start_date):B,contract:c?'ký từ ngày '+fd(c.start_date)+(c.end_date?' đến '+fd(c.end_date):' (không xác định thời hạn)'):'số '+B+' ngày '+B};
 const title=d[2],lines=['CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM','Độc lập – Tự do – Hạnh phúc','',title,'Số: '+B+'          Ngày '+fd(td),'',...d[3](p),'','NGƯỜI CÓ THẨM QUYỀN','(Ký, ghi rõ họ tên, đóng dấu)'];
 const text=lines.join('\n'),file=(d[0]+(e?'-'+norm(e.name).replace(/ /g,'-'):''));
 return {text:'Bản nháp '+title.replace('\n',' ').toLowerCase()+(e?' cho '+e.name:'')+'. Điền chỗ '+B+' và kiểm tra trước khi ký.',items:[{text}],buttons:[
  {label:'Sao chép',primary:true,run:()=>{navigator.clipboard&&navigator.clipboard.writeText(text)}},
  {label:'Tải Word',run:()=>download(file+'.doc','application/msword','<html><meta charset="utf-8"><body style="font-family:Times New Roman;font-size:13pt;white-space:pre-wrap">'+html(text)+'</body></html>')}]};
}
function exportRisk(){
 const cell=v=>{let s=String(v);if(/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};
 const rows=[['Mức độ','Rủi ro','Nhân viên','Căn cứ','Đề xuất']];
 findings().forEach(f=>f.names.forEach(n=>rows.push([f.level===2?'Cao':'Theo dõi',f.title,n,f.basis,f.act])));
 download('rui-ro-nhan-su-'+td+'.csv','text/csv;charset=utf-8',rows.map(r=>r.map(cell).join(',')).join('\r\n'));
}

/* ── Bản tin hôm nay ── */
function brief(){
 const items=[],rows=[],name=id=>(P.find(e=>String(e.id)===String(id))||{}).name||'?';
 const list=a=>a.slice(0,6).join(', ')+(a.length>6?' +'+(a.length-6):'');
 const soon=(d,n)=>d&&d>=td&&days(td,d)<=n;
 const bd=active().filter(e=>{if(!e.birthday)return false;const md=String(e.birthday).slice(5,10);let y=+td.slice(0,4),d=y+'-'+md;if(d<td)d=(y+1)+'-'+md;return soon(d,7)});
 if(bd.length)items.push('🎂 Sinh nhật trong 7 ngày: '+list(bd.map(e=>e.name+' ('+String(e.birthday).slice(5,10).split('-').reverse().join('/')+')')));
 const off=L.filter(l=>l.status==='Duyet'&&l.from_date<=td&&l.to_date>=td);
 rows.push(['Đang nghỉ hôm nay',off.length]);
 if(off.length&&(hr()||isManager()))items.push('🏖 Nghỉ hôm nay: '+list(off.map(l=>name(l.user_id))));
 if(hr()||isManager())rows.push(['Đơn nghỉ chờ duyệt',L.filter(l=>l.status==='Cho').length]);
 else rows.push(['Đơn của bạn chờ duyệt',L.filter(l=>l.status==='Cho'&&String(l.user_id)===String(ME.id)).length]);
 if(hr()){
  const ct=active().map(e=>[e,contractsOf(e.id)[0]]).filter(x=>x[1]&&soon(x[1].end_date,30));
  if(ct.length)items.push('📄 Hợp đồng hết hạn trong 30 ngày: '+list(ct.map(x=>x[0].name+' ('+fd(x[1].end_date)+')')));
  rows.push(['Nhóm rủi ro cần xử lý ngay',findings().filter(f=>f.level===2).length]);
 }
 const hol=[...HOL].filter(d=>soon(d,45)).sort();
 if(hol.length)items.push('📅 Ngày lễ sắp tới: '+list(hol.map(fd)));
 if(![...HOL].some(d=>d.startsWith(String(+td.slice(0,4)+1)))&&td.slice(5,7)>='11'&&hr())items.push('⚠️ Lịch hệ thống chưa có ngày lễ năm '+(+td.slice(0,4)+1)+'. Nên nhập sớm để chấm công và tính phép đúng.');
 return {text:'Bản tin ngày '+fd(td)+':',rows,items:items.map(text=>({text})),buttons:hr()?[![...HOL].some(d=>d.startsWith('2027'))?ask('Thêm ngày lễ 2027','thêm ngày lễ 2027'):null,ask('Rà soát rủi ro','rà soát rủi ro nhân sự'),open('leave','Đơn nghỉ'),open('cfg','Cài đặt ngày lễ')].filter(Boolean):[open('leave','Đơn nghỉ')].filter(Boolean)};
}

/* ── Quyền lợi khi nghỉ việc ── */
const salOf=id=>Array.isArray(SL)?SL.find(x=>String(x.user_id)===String(id)):(SL||{})[id];
function settlement(q){
 let who=peopleIn(q);
 if(/cua (toi|minh)\b/.test(q))who=[ME];
 if(!who.length)return {text:'Cho mình tên nhân viên, ví dụ: "tính quyền lợi nghỉ việc của Nguyễn Văn A ngày 31/1/2027".'};
 if(who.length>1)return pick(who,'tính quyền lợi nghỉ việc của');
 const e=who[0];
 if(!hr()&&String(e.id)!==String(ME.id))return deny;
 const end=parseDates(q)[0]||td,s=salOf(e.id),lr=leaveRight(e.start_date,end);
 if(!lr||!s||!(+s.sal>0))return {text:'Hồ sơ '+e.name+' còn thiếu '+[!lr?'ngày vào làm':'',!s||!(+s.sal>0)?'mức lương':''].filter(Boolean).join(' và ')+' nên chưa tính được.',buttons:[open('emp','Mở hồ sơ nhân sự')].filter(Boolean)};
 const y=end.slice(0,4),from=String(e.start_date).slice(0,4)===y?String(e.start_date).slice(0,10):y+'-01-01';
 /* Tháng được tính phép: đủ từ 50% số ngày của tháng trở lên. */
 let months=0;
 for(let m=+from.slice(5,7);m<=+end.slice(5,7);m++){const last=new Date(+y,m,0).getDate(),a0=m===+from.slice(5,7)?+from.slice(8,10):1,b0=m===+end.slice(5,7)?+end.slice(8,10):last;if(b0-a0+1>=last/2)months++}
 const yearly=12+Math.floor(lr.years/5),earned=Math.round(yearly*months/12*10)/10;
 const used=L.filter(l=>String(l.user_id)===String(e.id)&&l.status==='Duyet'&&String(l.from_date).slice(0,4)===y&&/phép năm|phep nam|annual/i.test(l.type||'')).reduce((n,l)=>n+dl(l.from_date,l.to_date).length,0);
 const left=Math.max(0,Math.round((earned-used)*10)/10),std=(rule('standard_work_days',end)||{}).numeric_value||22,leavePay=+s.sal/std*left;
 const nm=q.match(/khong (?:dong |tham gia )?bhtn (\d+) thang/),noUi=nm?+nm[1]:0,rem=noUi%12,sevYears=Math.floor(noUi/12)+(rem===0?0:rem<=6?0.5:1),sev=lr.months>=12?sevYears*0.5*s.sal:0;
 const adv=(DB.salary_advances||[]).filter(x=>String(x.user_id)===String(e.id)&&['approved','paid'].includes(x.status)&&String(x.pay_month||'').slice(0,7)>=end.slice(0,7)).reduce((n,x)=>n+(+x.amount||0),0);
 return {text:'Ước tính quyền lợi của '+e.name+' nếu nghỉ ngày '+fd(end)+':',rows:[['Thâm niên',lr.years+' năm '+(lr.months%12)+' tháng'],['Phép được hưởng năm '+y,earned+' ngày'],['Đã nghỉ phép',used+' ngày'],['Phép chưa nghỉ',left+' ngày'],['Tiền phép chưa nghỉ',money(leavePay)],['Trợ cấp thôi việc',money(sev)],['Tạm ứng cần trừ',money(adv)],['Tổng (chưa gồm lương tháng cuối)',money(leavePay+sev-adv)]],
  items:[{text:'• Trợ cấp thôi việc (Điều 46) chỉ tính thời gian không tham gia BHTN. Nếu có, gõ thêm "không đóng BHTN 18 tháng".'},{text:'• Không áp dụng trợ cấp khi bị sa thải, tự ý bỏ việc trái luật hoặc đủ điều kiện hưởng lương hưu.'},{text:'• Tính theo lương cơ bản hiện tại và '+std+' ngày công. Kế toán cần đối chiếu lương tính trợ cấp (bình quân 6 tháng) và thuế.'}],buttons:[open('offboarding','Mở offboarding')].filter(Boolean)};
}

/* ── Quỹ lương và giả lập tăng lương ── */
function cost(e,factor){
 const s=salOf(e.id);if(!s)return null;
 const pay=(+s.sal||0)*factor+(+s.al||0),num=(k,f)=>(rule(k,td)||{}).numeric_value||f;
 let employer=0;
 if(s.insured!==false&&+s.sal>0){const mw=num('region_min_wage_'+(s.region||1),0),base=Math.max(s.ins_base!=null?+s.ins_base:s.sal*factor,mw),cap=num('bh_cap_multiplier',20),
  b1=Math.min(base,cap*num('reference_salary',2530000)),b2=mw?Math.min(base,cap*mw):base;
  employer=b1*(num('bhxh_employer_pct',17.5)+num('bhyt_employer_pct',3))/100+b2*num('bhtn_employer_pct',1)/100}
 return {pay,employer};
}
function costReport(q,raw){
 if(!hr())return deny;
 const m=String(raw).match(/tăng lương[^0-9]{0,30}(\d+(?:[.,]\d+)?)\s*(%|phần trăm)?/i)||q.match(/tang luong[^0-9]{0,30}(\d+(?:\.\d+)?)/),pct=m?parseFloat(m[1].replace(',','.')):0;
 const list=active().filter(e=>salOf(e.id));
 if(!list.length)return {text:'Chưa có dữ liệu lương để tính.'};
 const by={};let pay=0,emp=0,pay2=0,emp2=0;
 list.forEach(e=>{const a=cost(e,1),b=cost(e,1+pct/100);pay+=a.pay;emp+=a.employer;pay2+=b.pay;emp2+=b.employer;const d=e.dept||'Khác';by[d]=(by[d]||0)+a.pay+a.employer});
 if(pct){const extra=pay2+emp2-pay-emp;return {text:'Giả lập tăng lương cơ bản '+pct+'% cho '+list.length+' người (không sửa dữ liệu):',rows:[['Chi phí hiện tại mỗi tháng',money(pay+emp)],['Sau khi tăng',money(pay2+emp2)],['Tăng thêm mỗi tháng',money(extra)],['Tăng thêm 12 tháng',money(extra*12)],['Trong đó bảo hiểm công ty đóng thêm (tháng)',money(emp2-emp)]],items:[{text:'Chưa gồm kinh phí công đoàn, thưởng, tăng ca và thuế TNCN của người lao động.'}]}}
 const depts=Object.entries(by).sort((a,b)=>b[1]-a[1]);
 return {text:'Chi phí nhân sự ước tính mỗi tháng ('+list.length+' người, lương + phụ cấp + bảo hiểm công ty đóng):',rows:[['Lương và phụ cấp',money(pay)],['Bảo hiểm công ty đóng',money(emp)],['Tổng mỗi tháng',money(pay+emp)],...depts.slice(0,10).map(d=>['• '+d[0],money(d[1])])],buttons:[ask('Giả lập tăng lương 5%','tăng lương 5% thì tốn thêm bao nhiêu'),ask('Giả lập 10%','tăng lương 10% thì tốn thêm bao nhiêu'),open('pay','Mở bảng lương')].filter(Boolean)};
}

/* ── Lịch nhắc hạn (.ics) cho Google/Outlook/điện thoại ── */
function reminders(){
 if(!hr())return deny;
 const lim=new Date(td+'T12:00:00');lim.setDate(lim.getDate()+120);const max=iso(lim),ev=[];
 active().forEach(e=>{const c=contractsOf(e.id)[0];if(c&&c.end_date&&c.end_date>=td&&c.end_date<=max)ev.push([c.end_date,(ctype(c)==='probation'?'Hết thử việc: ':'Hết hạn hợp đồng: ')+e.name,c.id||e.id])});
 if(!ev.length)return {text:'Không có hợp đồng hay thử việc nào hết hạn trong 120 ngày tới.'};
 const esc=s=>String(s).replace(/[\\;,]/g,m=>'\\'+m).replace(/\r?\n/g,' '),stamp=td.replace(/-/g,'')+'T000000Z';
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//HR Portal//Agent//VI'];
 ev.forEach(x=>lines.push('BEGIN:VEVENT','UID:hr-'+x[2]+'-'+x[0]+'@hr-portal','DTSTAMP:'+stamp,'DTSTART;VALUE=DATE:'+x[0].replace(/-/g,''),'SUMMARY:'+esc(x[1]),'BEGIN:VALARM','TRIGGER:-P15D','ACTION:DISPLAY','DESCRIPTION:'+esc(x[1]),'END:VALARM','END:VEVENT'));
 lines.push('END:VCALENDAR');
 return {text:ev.length+' mốc trong 120 ngày tới. Tải về rồi mở bằng Google Calendar, Outlook hoặc lịch điện thoại; mỗi mốc nhắc trước 15 ngày.',items:ev.sort().slice(0,8).map(x=>({text:fd(x[0])+' · '+x[1]})),buttons:[{label:'Tải lịch (.ics)',primary:true,run:()=>download('nhac-han-nhan-su.ics','text/calendar;charset=utf-8',lines.join('\r\n'))}]};
}

/* ── Nạp ngày lễ 2027 (chỉ các ngày đã cố định), có xác nhận ── */
const HOL2027=[['2027-01-01','Tết Dương lịch'],['2027-02-06','Tết Nguyên đán (mùng 1)'],['2027-04-16','Giỗ Tổ Hùng Vương'],['2027-04-30','Ngày Chiến thắng 30/4'],['2027-05-01','Quốc tế Lao động'],['2027-07-27','Ngày Thương binh – Liệt sĩ 27/7'],['2027-09-02','Quốc khánh'],['2027-11-24','Ngày Văn hóa Việt Nam 24/11']];
function addHolidays(){
 if(!hr())return deny;
 const need=HOL2027.filter(h=>!HOL.has(h[0]));
 if(!need.length)return {text:'Các ngày lễ cố định năm 2027 đã có trong hệ thống. Nhớ kiểm tra thêm 4 ngày Tết còn lại, 1 ngày liền kề Quốc khánh và ngày nghỉ bù.',buttons:[open('cfg','Mở cài đặt')].filter(Boolean)};
 let used=false;
 return {text:'Sẽ thêm '+need.length+' ngày lễ 2027 dưới đây. Chưa gồm 4 ngày Tết còn lại, 1 ngày liền kề Quốc khánh và nghỉ bù (chờ thông báo chính thức / quyết định của công ty).',rows:need.map(h=>[fd(h[0]),h[1]]),buttons:[
  {label:'Xác nhận thêm',primary:true,run:async()=>{if(used)return;used=true;try{const r=await sb.from('holidays').insert(need.map(h=>({day:h[0],name:h[1]})));if(r&&r.error)throw new Error(r.error.message);await load();A.ask('bản tin hôm nay')}catch(err){used=false;alert('Không thêm được: '+(err.message||err))}}},
  open('cfg','Tự nhập trong cài đặt')].filter(Boolean)};
}

const IDEAS=['Nhắc tự động hạn hợp đồng, thử việc qua email hoặc Zalo (cần dịch vụ gửi tin).','Ký điện tử hợp đồng có chữ ký số hợp lệ.','Xuất tờ khai quyết toán thuế và hồ sơ BHXH theo mẫu của cơ quan.','Khảo sát và cảnh báo nguy cơ nghỉ việc.','Sơ đồ kế nhiệm cho vị trí quan trọng.','Cổng ứng viên tự nộp hồ sơ, theo dõi trạng thái.'];

/* ── Đăng ký ── */
const FACT=/bao nhieu|may (ngay|thang)|toi da/;
const reg=(id,name,ex,m,run)=>A.registerSkill({id,priority:true,n:[name,name],d:[name,name],ex:[ex,ex],m,run});
reg('adv-profile','Hồ sơ toàn diện','Thông tin nhân viên …',
 q=>(/^(cho (toi|minh) )?(xem )?(thong tin|ho so|tong quan)\b/.test(q)||/lien he khan cap|lich su cong tac/.test(q)||/(nghi|phep).{0,30}(bao nhieu|may ngay|con lai)|(bao nhieu|may) ngay (nghi|phep)/.test(q)||/(luong|phu cap|tham nien|hop dong)( cua| cho)? /.test(q)&&!/soan|luat|tu van|cham dut|thu viec|toi thieu|tinh /.test(q))&&peopleIn(q).length>0,
 q=>{const f=peopleIn(q);return f.length>1?pick(f,'thông tin'):profile(f[0])});
reg('adv-workdays','Tính ngày làm việc','Từ 1/4 đến 30/4 có bao nhiêu ngày làm việc',
 q=>/(ngay (lam viec|cong|le)|bao nhieu ngay)/.test(q)&&parseDates(q).length>=2&&!/^(xin|tao)\b|xin nghi/.test(q),workdays);
reg('adv-finalize','Quyết toán thuế TNCN','Quyết toán thuế năm 2026 thu nhập 360 triệu 1 người phụ thuộc',q=>/quyet toan/.test(q)&&/thue|tncn|thu nhap/.test(q),finalize);
reg('adv-audit','Rà soát rủi ro','Rà soát rủi ro nhân sự',q=>/(ra soat|kiem tra|canh bao|danh gia).{0,20}(rui ro|tuan thu|phap ly)|rui ro (nhan su|phap ly|lao dong)/.test(q),audit);
reg('adv-paycheck','Kiểm tra bảng lương','Làm bảng lương tháng này',q=>/^(lam|lap|chay|kiem tra|chot|ra soat) (cho (toi|minh) )?bang luong/.test(q),paycheck);
reg('adv-flow','Quy trình nghiệp vụ','Quy trình tuyển dụng',q=>/quy trinh|cac buoc/.test(q)&&FLOW.some(x=>x[1].test(q))&&!/cham dut|sa thai|ky luat/.test(q),flow);
reg('adv-advice','Tham mưu quyết định','Tư vấn chấm dứt hợp đồng',
 q=>ADVICE.some(x=>x[1].test(q))&&!FACT.test(q)&&/tu van|tham muu|co nen|nen (lam|xu ly)|muon|xu ly|the nao de|lam sao|cach |thu tuc|quy trinh|rui ro|duoc khong/.test(q)&&!/^(xin|toi muon xin|tao don)\b/.test(q),advise);
reg('adv-draft','Soạn văn bản HR','Soạn quyết định chấm dứt hợp đồng',q=>/^(soan|viet|tao|lap)\b|^mau\b/.test(q)&&(DOCS.some(x=>x[1].test(q))||/van ban|quyet dinh|thong bao|bien ban/.test(q))&&!/don xin|don nghi/.test(q),draft);
reg('adv-brief','Bản tin hôm nay','Bản tin hôm nay',q=>/ban tin|diem tin|tom tat (hom nay|trong ngay|tuan nay|ngay)|chao buoi sang/.test(q),brief);
reg('adv-settle','Quyền lợi khi nghỉ việc','Tính quyền lợi nghỉ việc của tôi',q=>/(quyen loi|thanh toan|quyet toan|tinh tien).{0,25}(nghi viec|thoi viec)|tien phep (chua nghi|con lai|ton)/.test(q),settlement);
reg('adv-cost','Quỹ lương và giả lập','Chi phí nhân sự theo phòng ban',q=>/quy luong|chi phi (nhan su|luong)/.test(q)||/tang luong.{0,30}\d/.test(q)&&!/toi thieu|co so|luat/.test(q),costReport);
reg('adv-remind','Lịch nhắc hạn','Xuất lịch nhắc hạn hợp đồng',q=>/(xuat|tai|tao).{0,10}lich (nhac|het han)|nhac han (hop dong|thu viec)/.test(q),reminders);
reg('adv-holidays','Nạp ngày lễ 2027','Thêm ngày lễ 2027',q=>/^(them|nap|nhap|cap nhat)\b.{0,20}(ngay le|nghi le|lich le)/.test(q),addHolidays);
/* ── Hỏi gì trả đúng cái đó: một hoặc vài thông tin của một người ── */
const masterOf=async id=>{try{const r=await sb.from('hx_records').select('*').eq('kind','emp_master').eq('user_id',id).limit(1);const x=r&&r.data&&r.data[0];return x?Object.assign({},x,x.data||{}):{}}catch(e){return {}}};
const curContract=e=>contractsOf(e.id)[0];
const leaveUsed=e=>L.filter(l=>String(l.user_id)===String(e.id)&&l.status==='Duyet'&&String(l.from_date).slice(0,4)===td.slice(0,4)&&/phép năm|phep nam|annual/i.test(l.type||'')).reduce((n,l)=>n+dl(l.from_date,l.to_date).length,0);
/* [câu khớp, nhãn, công khai trong công ty?, lấy giá trị] */
const FIELDS=[
[/so dien thoai|\bsdt\b|dien thoai|lien lac/,'Số điện thoại',false,e=>e.phone],
[/\be ?mail\b|thu dien tu/,'Email',true,e=>e.email],
[/ngay sinh|sinh nhat|sinh ngay|sinh nam|bao nhieu tuoi|may tuoi/,'Ngày sinh',false,e=>e.birthday&&fd(e.birthday)+' ('+(+td.slice(0,4)-+String(e.birthday).slice(0,4))+' tuổi)'],
[/ngay vao|vao lam|vao cong ty|bat dau lam/,'Ngày vào làm',false,e=>e.start_date&&fd(e.start_date)],
[/tham nien|lam (duoc )?bao lau|may nam kinh nghiem o/,'Thâm niên',false,e=>{const r=leaveRight(e.start_date,td);return r&&r.years+' năm '+(r.months%12)+' tháng'}],
[/phong ban|phong nao|bo phan|thuoc phong/,'Phòng ban',true,e=>e.dept],
[/chuc vu|chuc danh|vi tri|lam gi/,'Chức vụ',true,e=>e.pos],
[/ma nhan vien|ma so nhan vien|\bmsnv\b/,'Mã nhân viên',true,e=>e.employee_code],
[/ma so thue|\bmst\b/,'Mã số thuế',false,e=>e.tax_code],
[/trang thai|con lam|nghi viec chua/,'Trạng thái',true,e=>empIsActive(e)?'Đang làm việc':'Đã nghỉ việc'],
[/\bluong\b|thu nhap/,'Lương cơ bản',false,e=>{const s=salOf(e.id);return s&&money(s.sal)}],
[/phu cap/,'Phụ cấp',false,e=>{const s=salOf(e.id);return s&&money(s.al)}],
[/loai hop dong|hop dong (gi|loai nao)|\bhop dong\b/,'Hợp đồng',false,e=>{const c=curContract(e);return c&&(c.type||'—')+' · từ '+fd(c.start_date)+(c.end_date?' đến '+fd(c.end_date):', không thời hạn')}],
[/(phep|ngay nghi).{0,20}con|con.{0,20}(phep|ngay nghi)/,'Phép năm còn lại',false,e=>{const r=leaveRight(e.start_date,td);return r&&(Math.round((r.total-leaveUsed(e))*10)/10)+' ngày (theo luật, chưa gồm phép chuyển)'}],
[/da nghi (phep )?(bao nhieu|may)|(bao nhieu|may) ngay (phep )?da nghi/,'Đã nghỉ phép năm nay',false,e=>leaveUsed(e)+' ngày'],
[/phu thuoc/,'Người phụ thuộc',false,e=>(DB.tax_dependents||[]).filter(d=>String(d.user_id)===String(e.id)&&d.status==='verified').length+' người đã xác nhận'],
[/lien he khan cap|nguoi than/,'Liên hệ khẩn cấp',false,e=>[e.emergency_contact_name,e.emergency_contact_phone].filter(Boolean).join(' · ')],
[/tai khoan (ngan hang)?|so tai khoan|\bstk\b|ngan hang/,'Tài khoản ngân hàng',false,(e,m)=>m.bank_no&&m.bank_no+(m.bank_name?' · '+m.bank_name:'')],
[/\bcccd\b|can cuoc|cmnd/,'Số CCCD',false,(e,m)=>m.id_no],
[/dia chi|noi o|cho o/,'Địa chỉ',false,(e,m)=>m.temp_address||m.address||m.permanent_address||e.address],
[/tai san|dang giu/,'Tài sản đang giữ',false,e=>(DB.assets||[]).filter(x=>String(x.user_id)===String(e.id)).map(x=>x.name).join(', ')]
];
const NOTFIELD=/soan|tu van|co nen|giao |xin |tao |them |sua |xoa |quyen loi|phieu luong|quyet dinh|cham dut|sa thai|ky luat|giam luong|tang luong|luat|quy dinh|tinh |quy trinh|kpi|checklist|doi chieu|bang |lich su|thong tin|ho so/;
const mine=q=>/cua (toi|minh)\b|\b(toi|minh) (co|con|la|duoc)\b/.test(q);
const fieldsIn=q=>{const text=q;return FIELDS.filter(f=>f[0].test(text))};
/* Bỏ tên người khỏi câu trước khi dò trường, để tên như "Lương" không bị hiểu là hỏi lương. */
const strip=(q,list)=>list.reduce((s,e)=>s.replace(norm(e.name),' '),q);
async function field(q){
 let who=peopleIn(q);if(!who.length&&mine(q))who=[ME];
 if(who.length>1)return pick(who,strip(q,who).replace(/\b(cua|cho)\b.*$/,'').trim()+' của');
 const e=who[0],self=String(e.id)===String(ME.id),want=fieldsIn(strip(q,who)),master=(hr()||self)&&want.some(f=>f[3].length>1)?await masterOf(e.id):{};
 const rows=want.map(f=>[f[1],!(f[2]||hr()||self)?'Bạn không có quyền xem':(f[3](e,master)||'Chưa có trong hệ thống')]);
 return rows.length===1?{text:rows[0][0]+' của '+e.name+': '+rows[0][1]}:{text:e.name+':',rows};
}
reg('adv-field','Hỏi một thông tin','Số điện thoại của …',
 q=>{if(NOTFIELD.test(q))return false;let who=peopleIn(q);const self=!who.length&&mine(q);if(!who.length&&!self)return false;const f=fieldsIn(strip(q,who));return f.length>0&&!(self&&f.every(x=>/Lương|Tài sản|Phép|Hợp đồng/.test(x[1])))},field);

/* ── Hỏi danh sách: phòng ban, sinh nhật, sĩ số, lương cao/thấp ── */
const depts=()=>[...new Set(active().map(e=>e.dept).filter(Boolean))];
const deptIn=q=>depts().filter(d=>(' '+q+' ').includes(' '+norm(d)+' ')).sort((a,b)=>b.length-a.length)[0];
const names=l=>l.slice(0,30).map(e=>({text:'• '+e.name+(e.pos?' · '+e.pos:'')})).concat(l.length>30?[{text:'… và '+(l.length-30)+' người nữa'}]:[]);
function lists(q){
 const bm=q.match(/sinh (?:nhat )?(?:trong )?thang (\d{1,2}|nay|sau)/);
 if(bm){
  if(!hr())return deny;
  const now=+td.slice(5,7),m=bm[1]==='nay'?now:bm[1]==='sau'?now%12+1:+bm[1],l=active().filter(e=>+String(e.birthday||'').slice(5,7)===m).sort((a,b)=>String(a.birthday).slice(8).localeCompare(String(b.birthday).slice(8)));
  return {text:l.length?'Sinh nhật tháng '+m+' ('+l.length+' người):':'Không có ai sinh trong tháng '+m+' (theo hồ sơ đã nhập ngày sinh).',items:l.map(e=>({text:'• '+fd(e.birthday).slice(0,5)+' · '+e.name}))};
 }
 if(/luong (cao|thap) nhat/.test(q)){
  if(!hr())return deny;
  const hi=/cao nhat/.test(q),d=deptIn(q),l=active().filter(e=>(!d||e.dept===d)&&+(salOf(e.id)||{}).sal>0).sort((a,b)=>(salOf(b.id).sal-salOf(a.id).sal)*(hi?1:-1)).slice(0,5);
  return {text:'Lương cơ bản '+(hi?'cao':'thấp')+' nhất'+(d?' phòng '+d:'')+':',items:l.map(e=>({text:'• '+e.name+': '+money(salOf(e.id).sal)}))};
 }
 const d=deptIn(q);
 if(d){const l=active().filter(e=>e.dept===d);return {text:'Phòng '+d+' có '+l.length+' người:',items:names(l)}}
 if(/phong ban/.test(q))return {text:'Công ty có '+depts().length+' phòng ban:',rows:depts().map(x=>[x,active().filter(e=>e.dept===x).length+' người'])};
 return {text:'Công ty đang có '+active().length+' nhân viên làm việc.'};
}
reg('adv-list','Hỏi danh sách nhân sự','Phòng Kế toán có bao nhiêu người',
 q=>!/soan|tu van|luat|kpi|chi phi|tuyen|bao cao|quy trinh/.test(q)&&(/sinh (nhat )?(trong )?thang (\d|nay|sau)|luong (cao|thap) nhat|(bao nhieu|tong so|may) (nhan vien|nhan su)|(co|gom) (bao nhieu|may) phong ban|danh sach phong ban/.test(q)||(/(phong|bo phan) /.test(q)&&/bao nhieu|may nguoi|gom (ai|nhung ai)|co ai|co nhung ai|danh sach/.test(q)&&!!deptIn(q))),lists);
/* ── So sánh hai người ── */
function compare(q){
 const who=peopleIn2(q);
 if(who.length<2)return {text:'Cho mình đủ họ tên hai người, ví dụ: "so sánh Nguyễn Văn A và Trần Thị B".'};
 const [a,b]=who,v=(e,f)=>{const self=String(e.id)===String(ME.id);return !(f[1]||hr()||self)?'Không có quyền':(f[0](e)||'—')};
 const F=[['Phòng ban',[e=>e.dept,true]],['Chức vụ',[e=>e.pos,true]],['Ngày vào',[e=>e.start_date&&fd(e.start_date),false]],['Thâm niên',[e=>{const r=leaveRight(e.start_date,td);return r&&r.years+' năm '+(r.months%12)+' tháng'},false]],['Lương cơ bản',[e=>{const s=salOf(e.id);return s&&money(s.sal)},false]],['Phụ cấp',[e=>{const s=salOf(e.id);return s&&money(s.al)},false]],['Hợp đồng',[e=>{const c=curContract(e);return c&&(c.type||'—')+(c.end_date?' đến '+fd(c.end_date):'')},false]],['Phép đã nghỉ năm nay',[e=>leaveUsed(e)+' ngày',false]]];
 return {text:'So sánh '+a.name+' và '+b.name+':',rows:F.map(x=>[x[0],v(a,x[1])+'  |  '+v(b,x[1])])};
}
const peopleIn2=q=>{const s=' '+q+' ';return P.filter(e=>e.name&&s.includes(' '+norm(e.name)+' ')).sort((x,y)=>s.indexOf(' '+norm(x.name)+' ')-s.indexOf(' '+norm(y.name)+' '))};

/* ── Lọc nhân viên theo điều kiện ── */
function filter(q){
 if(!hr())return deny;
 const d=deptIn(q),base=active().filter(e=>!d||e.dept===d),where=d?' phòng '+d:'';
 const out=(title,list,line)=>({text:title+where+': '+(list.length?list.length+' người':'không có ai'),items:list.slice(0,25).map(e=>({text:'• '+e.name+(line?' · '+line(e):'')})).concat(list.length>25?[{text:'… và '+(list.length-25)+' người nữa'}]:[])});
 const sal=e=>+(salOf(e.id)||{}).sal||0;
 let m=q.match(/luong (?:co ban )?(tren|duoi|tu|hon) (\d+(?:[.,]\d+)?) ?(trieu|tr)?/);
 if(m){const n=parseFloat(m[2].replace(',','.')),v=n<1000?n*1e6:n,low=m[1]==='duoi';
  return out('Lương cơ bản '+(low?'dưới':m[1]==='tu'?'từ':'trên')+' '+money(v),base.filter(e=>sal(e)>0&&(low?sal(e)<v:m[1]==='tu'?sal(e)>=v:sal(e)>v)).sort((x,y)=>sal(y)-sal(x)),e=>money(sal(e)))}
 m=q.match(/vao (?:lam |cong ty )?(?:trong )?(nam (20\d\d|nay|ngoai|truoc)|thang (\d{1,2}|nay|truoc))/);
 if(m){let key,label;
  if(m[2]){const y=m[2]==='nay'?+td.slice(0,4):/ngoai|truoc/.test(m[2])?+td.slice(0,4)-1:+m[2];key=String(y);label='năm '+y}
  else{const x=new Date(td.slice(0,7)+'-15T12:00:00');if(m[3]==='truoc')x.setMonth(x.getMonth()-1);else if(m[3]!=='nay')x.setMonth(+m[3]-1);key=iso(x).slice(0,7);label='tháng '+key.slice(5)+'/'+key.slice(0,4)}
  return out('Vào làm '+label,base.filter(e=>String(e.start_date||'').startsWith(key)),e=>fd(e.start_date))}
 if(/chua (co|ky) hop dong/.test(q))return out('Chưa có hợp đồng trong hệ thống',base.filter(e=>!curContract(e)));
 if(/(nhieu|it) (ngay )?phep|phep (con )?(nhieu|it) nhat/.test(q)){const few=/\bit\b/.test(q),rest=e=>{const r=leaveRight(e.start_date,td);return r?Math.round((r.total-leaveUsed(e))*10)/10:null},l=base.filter(e=>rest(e)!=null).sort((x,y)=>few?rest(x)-rest(y):rest(y)-rest(x)).slice(0,5);return out('Còn '+(few?'ít':'nhiều')+' phép nhất',l,e=>rest(e)+' ngày')}
 const newest=/moi (vao|nhat)/.test(q),l=base.filter(e=>e.start_date).sort((x,y)=>String(x.start_date).localeCompare(String(y.start_date))*(newest?-1:1)).slice(0,5);
 return out(newest?'Vào làm gần đây nhất':'Thâm niên lâu nhất',l,e=>'vào '+fd(e.start_date));
}
reg('adv-filter','Lọc nhân viên','Ai vào làm năm nay',
 q=>!/soan|tu van|luat|toi thieu|quy dinh|tuyen|xin /.test(q)&&/(\bai\b|nhung ai|nhan vien|nguoi nao|danh sach).*(luong (co ban )?(tren|duoi|tu|hon) \d|vao (lam |cong ty )?(trong )?(nam|thang) |chua (co|ky) hop dong|(nhieu|it) (ngay )?phep|phep (con )?(nhieu|it) nhat|tham nien (cao|lau)|lam (viec )?lau nhat|moi vao|vao lam moi nhat)/.test(q),filter);
reg('adv-compare','So sánh hai nhân viên','So sánh hai nhân viên',q=>/^so sanh /.test(q)&&!/luong (voi )?thang/.test(q)&&(peopleIn2(q).length>=2||/nhan vien|hai nguoi/.test(q)),compare);
reg('adv-ideas','Đề xuất chức năng','Đề xuất thêm chức năng',q=>/de xuat.{0,20}(chuc nang|tinh nang)|(chuc nang|tinh nang) (nao )?(con thieu|nen them)/.test(q),()=>({text:'Những chức năng nên cân nhắc thêm:',items:IDEAS.map(t=>({text:'• '+t}))}));
})();
