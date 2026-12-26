/* HR Agent – kế toán tiền lương: phiếu lương, bút toán, nghĩa vụ phải nộp, hạn nộp,
   danh sách chi lương, đối chiếu kỳ. Chỉ đọc số của bảng lương hệ thống, không sửa dữ liệu. */
(()=>{
'use strict';
const A=window.hxAgent;
if(!A||typeof A.registerSkill!=='function')return;
const norm=s=>String(s==null?'':s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[đĐ]/g,'d').toLowerCase().replace(/[^a-z0-9/ ]+/g,' ').replace(/\s+/g,' ').trim();
const money=n=>Math.round(+n||0).toLocaleString('vi-VN')+' ₫';
const fd=k=>k.split('-').reverse().join('/');
const sum=(list,f)=>list.reduce((n,r)=>n+(+f(r)||0),0);
const canGo=r=>!!ROUTES[r]&&!(window.hxHidden&&window.hxHidden.has(r))&&(!ROUTES[r].mgmt||hr());
const open=(r,label)=>canGo(r)?{label,run:()=>{A.close();go(r)}}:null;
const ask=(label,q)=>({label,run:()=>A.ask(q)});
const deny={text:'Việc này cần quyền HR/kế toán lương.'};
const emp=id=>P.find(e=>String(e.id)===String(id))||{};
function download(name,rows){
 const cell=v=>{let s=String(v==null?'':v);if(typeof v!=='number'&&/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
/* Kỳ lương theo câu hỏi ("tháng 11", "tháng 11/2026"), mặc định kỳ đang chọn. */
function monthOf(q){
 const m=q.match(/thang (\d{1,2})(?:(?:\/| nam )(20\d\d))?(?!\d)/);
 if(m&&+m[1]>=1&&+m[1]<=12)return (m[2]||PM.slice(0,4))+'-'+String(+m[1]).padStart(2,'0');
 if(/thang truoc/.test(q)){const d=new Date(PM+'-15T12:00:00');d.setMonth(d.getMonth()-1);return iso(d).slice(0,7)}
 return PM;
}
function rowsFor(month){
 const cur=PM;try{PM=month;return {month,rows:payRows(),locked:RUN.some(x=>x.month===month)}}finally{PM=cur}
}
const label=d=>'tháng '+d.month.slice(5)+'/'+d.month.slice(0,4)+(d.locked?' (đã khóa)':' (tạm tính, chưa khóa)');
const gross=r=>(+r.sal||0)+(+r.al||0)+(+r.bonus||0)+(+r.ot||0)-(+r.dd||0)-(+r.penalty||0);
/* Khoản khác = phần chênh để thực nhận khớp đúng bảng lương. */
const other=r=>Math.round((+r.net||0)-(gross(r)-(+r.b||0)-(+r.tax||0)-(+r.advance||0)));
const rate=(k,f)=>{const v=payrollRule(k,f);return (+v||f)/100};
function parts(r){
 /* Suy ra mức lương đóng bảo hiểm từ khoản đã trừ, để phần công ty khớp bảng lương. */
 const b1=(+r.xh||0)/rate('bhxh_employee_pct',8),b2=(+r.tn||0)/rate('bhtn_employee_pct',1);
 return {bhxh:Math.round(b1*rate('bhxh_employer_pct',17.5)),bhyt:Math.round(b1*rate('bhyt_employer_pct',3)),bhtn:Math.round(b2*rate('bhtn_employer_pct',1)),kpcd:Math.round(b1*rate('kpcd_employer_pct',2))};
}
function totals(rows){
 const t={gross:sum(rows,gross),xh:sum(rows,r=>r.xh),yt:sum(rows,r=>r.yt),tn:sum(rows,r=>r.tn),tax:sum(rows,r=>r.tax),adv:sum(rows,r=>r.advance),net:sum(rows,r=>r.net),other:sum(rows,other),er:{bhxh:0,bhyt:0,bhtn:0,kpcd:0}};
 rows.forEach(r=>{const p=parts(r);for(const k in p)t.er[k]+=p[k]});
 return t;
}
const empty=d=>({text:'Chưa có dữ liệu bảng lương cho '+label(d)+'.',buttons:[open('pay','Mở bảng lương')].filter(Boolean)});

/* ── Bút toán lương ── */
const costAcc=dept=>/san xuat|phan xuong|nha may|cong nhan/.test(norm(dept))?'622':/kinh doanh|ban hang|marketing|sales/.test(norm(dept))?'641':'642';
function entries(d){
 const out=[],add=(desc,dr,cr,v)=>{v=Math.round(v);if(v)out.push(v>0?[desc,dr,cr,v]:[desc,cr,dr,-v])};
 const groups={};d.rows.forEach(r=>{const a=costAcc(emp(r.id).dept);(groups[a]=groups[a]||[]).push(r)});
 Object.keys(groups).sort().forEach(a=>{const t=totals(groups[a]);
  add('Lương, phụ cấp, thưởng phải trả',a,'334',t.gross+t.other);
  add('BHXH công ty đóng',a,'3383',t.er.bhxh);add('BHYT công ty đóng',a,'3384',t.er.bhyt);add('BHTN công ty đóng',a,'3386',t.er.bhtn);add('Kinh phí công đoàn',a,'3382',t.er.kpcd)});
 const t=totals(d.rows);
 add('BHXH trừ vào lương','334','3383',t.xh);add('BHYT trừ vào lương','334','3384',t.yt);add('BHTN trừ vào lương','334','3386',t.tn);
 add('Thuế TNCN khấu trừ','334','3335',t.tax);add('Bù trừ tạm ứng','334','141',t.adv);
 add('Chi lương qua ngân hàng','334','112',t.net);
 return out;
}
function journal(q){
 if(!hr())return deny;
 const d=rowsFor(monthOf(q));if(!d.rows.length)return empty(d);
 const e=entries(d);
 return {text:'Bút toán lương '+label(d)+', '+d.rows.length+' người:',items:e.map(x=>({text:'Nợ '+x[1]+' / Có '+x[2]+' · '+money(x[3])+'\n'+x[0]})),
  rows:[['Chi phí lương (622/641/642)',money(sum(e.filter(x=>/^6/.test(x[1])),x=>x[3]))],['Thực chi cho người lao động',money(totals(d.rows).net)]],
  buttons:[{label:'Xuất Excel',primary:true,run:()=>download('but-toan-luong-'+d.month+'.csv',[['Kỳ','Diễn giải','TK Nợ','TK Có','Số tiền'],...e.map(x=>[d.month,...x])])},ask('Số phải nộp','tổng hợp phải nộp tháng '+(+d.month.slice(5))+'/'+d.month.slice(0,4))]};
}

/* ── Nghĩa vụ phải nộp và hạn ── */
function workday(y,m,day){const d=new Date(y,m,day,12);while(d.getDay()===0||d.getDay()===6||HOL.has(iso(d)))d.setDate(d.getDate()+1);return iso(d)}
const bhDue=month=>{const y=+month.slice(0,4),m=+month.slice(5);return workday(y,m,new Date(y,m+1,0).getDate())};
const pitDue=month=>{const y=+month.slice(0,4),qn=Math.ceil(+month.slice(5)/3),ny=qn===4?y+1:y,nm=qn===4?0:qn*3;return {quarter:'quý '+qn+'/'+y,date:workday(ny,nm,new Date(ny,nm+1,0).getDate())}};
function obligations(q){
 if(!hr())return deny;
 const d=rowsFor(monthOf(q));if(!d.rows.length)return empty(d);
 const t=totals(d.rows),p=pitDue(d.month);
 const bh=t.xh+t.er.bhxh,y=t.yt+t.er.bhyt,tn=t.tn+t.er.bhtn;
 return {text:'Nghĩa vụ phát sinh từ lương '+label(d)+':',rows:[['BHXH (người lao động + công ty)',money(bh)],['BHYT',money(y)],['BHTN',money(tn)],['Cộng nộp cơ quan BHXH',money(bh+y+tn)],['Kinh phí công đoàn 2%',money(t.er.kpcd)],['Thuế TNCN đã khấu trừ',money(t.tax)],['Hạn BHXH, BHYT, BHTN, công đoàn',fd(bhDue(d.month))],['Hạn khai, nộp TNCN '+p.quarter,fd(p.date)]],
  items:[{text:'Kinh phí công đoàn do mình tính thêm theo tham số 2% trên lương đóng BHXH; cột chi phí công ty của bảng lương chưa gồm khoản này.'},{text:'Hạn là ngày làm việc (đã lùi nếu rơi vào cuối tuần hoặc ngày lễ có trong hệ thống). Công ty có quy định hoặc gia hạn riêng thì theo văn bản đó.'}],
  buttons:[ask('Bút toán','bút toán lương tháng '+(+d.month.slice(5))+'/'+d.month.slice(0,4)),ask('Lịch hạn nộp','lịch hạn nộp kế toán')]};
}
function deadlines(){
 if(!hr())return deny;
 const list=[];
 for(let i=-1;i<3;i++){const x=new Date(td.slice(0,7)+'-15T12:00:00');x.setMonth(x.getMonth()+i);const m=iso(x).slice(0,7);list.push([bhDue(m),'BHXH, BHYT, BHTN, công đoàn tháng '+m.slice(5)+'/'+m.slice(0,4)]);if(+m.slice(5)%3===0){const p=pitDue(m);list.push([p.date,'Khai và nộp thuế TNCN '+p.quarter])}}
 const fy=td.slice(5)<='04-02'?+td.slice(0,4)-1:+td.slice(0,4);
 list.push([workday(fy+1,2,31),'Quyết toán thuế TNCN năm '+fy+' (công ty quyết toán)']);
 const next=list.filter(x=>x[0]>=td).sort().slice(0,7);
 return {text:'Hạn nộp sắp tới:',rows:next.map(x=>[fd(x[0]),x[1]]),items:[{text:'Thuế TNCN từ tiền lương khai theo quý (áp dụng trong năm 2026). Đối chiếu lại nếu công ty thuộc trường hợp khác.'}]};
}

/* ── Danh sách chi lương ── */
async function bank(q){
 if(!hr())return deny;
 const d=rowsFor(monthOf(q));if(!d.rows.length)return empty(d);
 await HXD.load('hx_records',false).catch(()=>{});
 let recs=HXD.rows?HXD.rows('emp_master'):[];
 if(!recs.length){const r=await sb.from('hx_records').select('*').eq('kind','emp_master').limit(1000);recs=r&&r.data||[]}
 const info=id=>{const r=recs.find(x=>String(x.user_id||(x.data||{}).user_id)===String(id))||{};return Object.assign({},emp(id),r.data||{},r)};
 const list=d.rows.map(r=>{const i=info(r.id);return {name:r.name,no:String(i.bank_no||'').trim(),bank:i.bank_name||'',holder:i.bank_holder||r.name,net:Math.round(+r.net||0)}});
 const ok=list.filter(x=>x.no&&x.net>0),missing=list.filter(x=>!x.no&&x.net>0),bad=list.filter(x=>x.net<=0);
 const items=[];
 if(missing.length)items.push({text:'⚠️ Thiếu số tài khoản ('+missing.length+'): '+missing.slice(0,8).map(x=>x.name).join(', ')+(missing.length>8?'…':'')});
 if(bad.length)items.push({text:'⚠️ Thực nhận bằng 0 hoặc âm, cần kiểm tra: '+bad.slice(0,8).map(x=>x.name).join(', ')});
 if(ok.some(x=>x.no.startsWith('0')))items.push({text:'Có số tài khoản bắt đầu bằng 0: khi mở bằng Excel, nhập cột này dạng văn bản để không mất số 0.'});
 if(!d.locked)items.push({text:'⚠️ Kỳ này chưa khóa. Khóa bảng lương trước khi gửi ngân hàng.'});
 return {text:'Danh sách chi lương '+label(d)+':',rows:[['Đủ thông tin chuyển khoản',ok.length+' người'],['Tổng tiền trong file',money(sum(ok,x=>x.net))],['Chưa đưa vào file',(missing.length+bad.length)+' người']],items,
  buttons:[ok.length?{label:'Tải file chi lương',primary:true,run:()=>download('chi-luong-'+d.month+'.csv',[['STT','Họ tên','Chủ tài khoản','Số tài khoản','Ngân hàng','Số tiền','Nội dung'],...ok.map((x,i)=>[i+1,x.name,x.holder,x.no,x.bank,x.net,'Luong T'+d.month.slice(5)+'/'+d.month.slice(0,4)])])}:null,open('emp','Bổ sung hồ sơ'),open('pay','Mở bảng lương')].filter(Boolean)};
}

/* ── Đối chiếu với kỳ trước ── */
function compare(q){
 if(!hr())return deny;
 const d=rowsFor(monthOf(q.replace(/thang truoc/,''))),x=new Date(d.month+'-15T12:00:00');x.setMonth(x.getMonth()-1);
 const pm=iso(x).slice(0,7);
 if(!RUN.some(r=>r.month===pm))return {text:'Chưa có bảng lương đã khóa của tháng '+pm.slice(5)+'/'+pm.slice(0,4)+' để đối chiếu.',buttons:[open('pay','Mở bảng lương')].filter(Boolean)};
 const b=rowsFor(pm),old=new Map(b.rows.map(r=>[String(r.id),r])),now=new Set(d.rows.map(r=>String(r.id)));
 const added=d.rows.filter(r=>!old.has(String(r.id))),gone=b.rows.filter(r=>!now.has(String(r.id)));
 const diff=d.rows.filter(r=>old.has(String(r.id))).map(r=>{const o=old.get(String(r.id));return {name:r.name,delta:r.net-o.net,pct:o.net?(r.net-o.net)/Math.abs(o.net)*100:100}}).filter(r=>Math.abs(r.pct)>=10).sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta));
 return {text:'Đối chiếu '+label(d)+' với tháng '+pm.slice(5)+'/'+pm.slice(0,4)+':',rows:[['Tổng thực nhận kỳ này',money(sum(d.rows,r=>r.net))],['Kỳ trước',money(sum(b.rows,r=>r.net))],['Chênh lệch',money(sum(d.rows,r=>r.net)-sum(b.rows,r=>r.net))],['Người mới trong bảng',added.length],['Người không còn trong bảng',gone.length],['Lệch từ 10% trở lên',diff.length]],
  items:diff.slice(0,8).map(r=>({text:'• '+r.name+': '+(r.delta>0?'+':'−')+money(Math.abs(r.delta))+' ('+Math.round(r.pct)+'%)'}))};
}

/* ── Phiếu lương diễn giải ── */
function slip(q){
 const d=rowsFor(monthOf(q));
 let ids=P.filter(e=>e.name&&(' '+q+' ').includes(' '+norm(e.name)+' ')).map(e=>String(e.id));
 if(/cua (toi|minh)|luong (toi|minh)/.test(q))ids=[String(ME.id)];
 if(!ids.length){const w=q.split(' ');for(let n=Math.min(5,w.length);n>1&&!ids.length;n--)for(let i=0;i+n<=w.length;i++){const k=' '+w.slice(i,i+n).join(' ')+' ';ids.push(...P.filter(e=>(' '+norm(e.name)+' ').includes(k)).map(e=>String(e.id)))}}
 if(!ids.length)return {text:'Cho mình tên người cần xem, ví dụ: "phiếu lương của Nguyễn Văn A tháng 11".'};
 if(new Set(ids).size>1)return {text:'Có nhiều người trùng tên, bạn chọn:',buttons:[...new Set(ids)].slice(0,8).map(i=>ask(emp(i).name,'phiếu lương của '+emp(i).name))};
 if(!hr()&&ids[0]!==String(ME.id))return deny;
 const r=d.rows.find(x=>String(x.id)===ids[0]);if(!r)return empty(d);
 const o=other(r),rows=[['Lương cơ bản',money(r.sal)],['Phụ cấp',money(r.al)],['Thưởng',money(r.bonus)],['Tăng ca',money(r.ot)],['Trừ nghỉ không lương'+(r.u?' ('+r.u+' ngày)':''),money(-r.dd)],['Khoản trừ khác trên bảng',money(-r.penalty)],['BHXH',money(-r.xh)],['BHYT',money(-r.yt)],['BHTN',money(-r.tn)],['Thu nhập tính thuế',money(r.ttax)],['Thuế TNCN',money(-r.tax)],['Tạm ứng đã trừ',money(-r.advance)]];
 if(o)rows.push([o>0?'Khoản cộng khác':'Khoản trừ khác',money(o)]);
 rows.push(['Thực nhận',money(r.net)]);
 return {text:'Phiếu lương '+r.name+', '+label(d)+':',rows:rows.filter(x=>x[1]!==money(0)||x[0]==='Thực nhận'),items:r.penalty>0?[{text:'⚠️ Nếu khoản trừ này là phạt tiền kỷ luật thì trái Điều 127 BLLĐ; cần xem lại căn cứ.'}]:[],buttons:[open(hr()?'pay':'payslip',hr()?'Mở bảng lương':'Mở phiếu lương')].filter(Boolean)};
}

const reg=(id,name,ex,m,run,role)=>A.registerSkill({id,priority:true,n:[name,name],d:[name,name],ex:[ex,ex],role,m,run});
reg('acc-journal','Bút toán lương','Bút toán lương tháng này',q=>/but toan|hach toan|dinh khoan/.test(q),journal);
reg('acc-due','Hạn nộp','Lịch hạn nộp kế toán',q=>/han (nop|dong) (thue|bhxh|bao hiem|cong doan|to khai)|lich (han nop|ke toan|nop thue)/.test(q)&&!/dang ky/.test(q),deadlines);
reg('acc-duty','Số phải nộp','Tổng hợp phải nộp tháng này',q=>/(tong hop|bang|so tien).{0,20}(phai nop|nghia vu)|phai nop (bao nhieu|thang)|(bao hiem|thue) thang (nay|\d+).{0,20}(phai )?nop|nghia vu (thue|nop)/.test(q),obligations);
reg('acc-bank','Danh sách chi lương','Danh sách chi lương qua ngân hàng',q=>/(danh sach|file|bang ke) (chi|tra|chuyen) ?(khoan )?luong|chi luong (qua )?ngan hang|chuyen khoan luong/.test(q),bank);
reg('acc-compare','Đối chiếu lương','Đối chiếu lương với tháng trước',q=>/(doi chieu|so sanh).{0,15}luong|luong.{0,20}(so voi|chenh lech).{0,10}thang truoc/.test(q),compare);
reg('acc-slip','Phiếu lương','Phiếu lương của tôi',q=>/phieu luong|giai thich (bang )?luong|(vi sao|tai sao) luong|chi tiet luong/.test(q)&&!/^(xem )?phieu luong( thang \d+)?( (nam )?20\d\d)?$/.test(q),slip);
reg('acc-scope','Phạm vi kế toán','Kế toán làm được gì',q=>/ke toan (lam duoc|giup duoc) gi|thue gtgt|thue vat|tndn|bao cao tai chinh|can doi ke toan|hoa don (dien tu|gtgt|vat)/.test(q),
 ()=>({text:'Mình làm kế toán tiền lương: phiếu lương, bút toán, BHXH/công đoàn/TNCN phải nộp, hạn nộp, danh sách chi lương, đối chiếu kỳ, quyết toán TNCN. Thuế GTGT, TNDN, hóa đơn và sổ sách tổng hợp chưa có dữ liệu trong hệ thống này nên mình không làm.',buttons:[ask('Bút toán lương','bút toán lương tháng này'),ask('Số phải nộp','tổng hợp phải nộp tháng này'),ask('Hạn nộp','lịch hạn nộp kế toán'),ask('Chi lương','danh sách chi lương qua ngân hàng')]}));
})();
