/* HR Agent Legal & Payroll extension.
   Local-only: uses the signed-in app's already-loaded, RLS-scoped data and configured legal/payroll rules.
   No external AI API, no network calls, no writes. Calculations are previews, never payroll postings. */
(()=> {
'use strict';
const A=window.hxAgent;
if(!A||typeof A.registerSkill!=='function')return;
const norm=s=>String(s==null?'':s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[đĐ]/g,'d').toLowerCase().replace(/\s+/g,' ').trim();
const tx=(vi,en)=>window.LANG==='en'?en:vi;
const money=n=>Math.round(Number(n)||0).toLocaleString('vi-VN')+' ₫';
const today=()=>new Date().toISOString().slice(0,10);
const ruleRows=()=>Array.isArray(window.DB&&DB.payroll_rules)?DB.payroll_rules:(window.HXD&&HXD.rows?HXD.rows('payroll_rules'):[]);
function rule(key,day){
 const d=day||today(), rows=ruleRows().filter(x=>x.rule_key===key&&x.active!==false&&(!x.effective_from||x.effective_from<=d)&&(!x.effective_to||x.effective_to>=d)).sort((a,b)=>String(b.effective_from||'').localeCompare(String(a.effective_from||'')));
 const r=rows[0]; if(!r)return null;
 const v=r.numeric_value!==null&&r.numeric_value!==undefined&&r.numeric_value!==''?Number(r.numeric_value):r.text_value;
 return {value:v,unit:r.unit||'',law:r.law_doc||'',label:r.label||key,effective_from:r.effective_from||''};
}
function amountFrom(q){
 let m=q.match(/(\d{1,3}(?:[.,]\d{3})+|\d{6,})(?:\s*(?:đ|dong|vnd))?/i);
 if(m)return Number(m[1].replace(/[.,\s]/g,''))||null;
 m=q.match(/(\d+(?:[.,]\d+)?)\s*(?:triệu|trieu|tr|million)\b/i);
 if(m)return Math.round(Number(m[1].replace(',','.'))*1000000)||null;
 return null;
}
function regionFrom(q){
 const m=q.match(/(?:vung|region)\s*([1-4iv]+)/i);if(!m)return null;
 const x=m[1].toLowerCase();return ({i:1,ii:2,iii:3,iv:4,'1':1,'2':2,'3':3,'4':4})[x]||null;
}
function docs(){
 const a=window.HXD&&HXD.rows?HXD.rows('law_docs'):[];
 const b=Array.isArray(window.DB&&DB.law_docs)?DB.law_docs:[];
 const c=Array.isArray(window.DB&&DB.doc_records)?DB.doc_records:[];
 const map=new Map();[...a,...b,...c].forEach(x=>{if(x&&x.title)map.set(String(x.id||x.doc_no||x.title),x)});
 return [...map.values()];
}
const stop=new Set(('va la cua cho voi trong tren duoi theo ve nhu nao gi the mot cac cua va ho so nhan su can toi tu hien hanh ap dung quy dinh van ban luat dieu khoan').split(' '));
function legalSearch(q){
 const terms=norm(q).split(/[^a-z0-9]+/).filter(x=>x.length>1&&!stop.has(x));
 const rows=docs().map(d=>{
  const title=norm(d.title||''),no=norm(d.doc_no||''),tags=norm(d.tags||''),summary=norm(d.summary||''),body=norm(d.content||d.full_text||d.hr_impact||'');
  let score=0;terms.forEach(t=>{if(no.includes(t))score+=9;if(title.includes(t))score+=7;if(tags.includes(t))score+=4;if(summary.includes(t))score+=2;if(body.includes(t))score+=1});
  return {d,score,body};
 }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,5);
 const day=today();
 if(!rows.length)return {text:tx('Chưa tìm thấy văn bản phù hợp trong thư viện HR Portal đã tải. Bạn có thể mở Thư viện Pháp luật để kiểm tra hoặc bổ sung văn bản gốc. Mình không tự suy đoán điều luật khi chưa có nguồn.','No matching document was found in the loaded HR Portal library. Open the legal library to review or add the official source. I will not infer a legal rule without a source.'),buttons:[{label:tx('Mở thư viện pháp luật','Open legal library'),run:()=>{if(typeof window.go==='function')window.go('law')}}]};
 const result=rows.map(({d,body})=>{
  const from=d.effective_from||'',to=d.effective_to||'';
  const status=d.status==='replaced'?tx('Đã thay thế','Replaced'):!from?tx('Chưa xác định hiệu lực','Effective date unknown'):from>day?tx('Chưa có hiệu lực','Not yet effective'):to&&to<day?tx('Đã hết hiệu lực','Expired'):tx('Đang trong thời hạn theo dữ liệu lưu','In force per stored dates');
  const snippet=String(d.summary||d.hr_impact||d.content||'').replace(/\s+/g,' ').slice(0,360);
  return [String(d.doc_no||'Văn bản chưa có số hiệu')+' · '+String(d.title||''),status+(from?' · từ '+from:'')+(to?' · đến '+to:''),snippet||tx('Chưa có nội dung điều khoản; chỉ có metadata.','No clause text stored; metadata only.')];
 });
 return {text:tx('Kết quả tra cứu trong thư viện nội bộ. Trạng thái hiệu lực dưới đây chỉ dựa trên ngày đã lưu; cần đối chiếu bản gốc và văn bản sửa đổi/thay thế trước khi áp dụng.','Search results from the internal library. Status below is based only on stored dates; verify the official text and amendments/replacements before applying.'),items:result.map(x=>({text:x.join('\n')})),buttons:[{label:tx('Mở thư viện pháp luật','Open legal library'),run:()=>{if(typeof window.go==='function')window.go('law')}}]};
}
A.registerSkill({
 id:'legal-library-search',n:['Tra cứu pháp luật HR','Search HR legislation'],d:['Tìm văn bản, số hiệu, chủ đề và nội dung đã lưu trong thư viện nội bộ','Search saved laws, document numbers and HR topics'],ex:['Tra cứu luật BHXH 2024 và quy định tiền lương đóng'],m:q=>/(luat|nghi dinh|thong tu|nghi quyet|quyet dinh|dieu [0-9]|khoan [0-9]|van ban|phap luat|bhxh|bhyt|bhtn|tncn|thue thu nhap|hop dong lao dong|luong toi thieu)/.test(q)&&!/(tinh|tinh toan|bao nhieu tien|cong thuc).test(q),
 run:q=>legalSearch(q)
});
A.registerSkill({
 id:'social-insurance-preview',n:['Ước tính BHXH, BHYT, BHTN','Estimate social insurance'],d:['Tính thử phần người lao động và người sử dụng lao động từ tham số đang cấu hình','Estimate employee/employer contributions from configured rules'],ex:['Tính BHXH trên mức lương đóng 15.000.000 đồng vùng II'],m:q=>/(tinh|tinh toan|uoc tinh|bao nhieu).{0,35}(bhxh|bhyt|bhtn|bao hiem)|(bhxh|bhyt|bhtn).{0,35}(luong|muc dong|bao nhieu)/.test(q),
 run:q=>{
  const base=amountFrom(q);if(!base)return {text:tx('Bạn nhập mức lương làm căn cứ đóng, ví dụ: “Tính BHXH trên mức lương đóng 15.000.000 đồng vùng II”.','Enter the contribution salary base, e.g. “Estimate insurance on 15,000,000 VND, region II”.')};
  const day=today(),ref=rule('reference_salary',day),capMul=rule('bh_cap_multiplier',day);
  const cap=ref&&capMul?Number(ref.value)*Number(capMul.value):null;
  const insBase=cap?Math.min(base,cap):base;
  const keys=['bhxh_employee_pct','bhyt_employee_pct','bhxh_employer_pct','bhyt_employer_pct'];
  const rr=Object.fromEntries(keys.map(k=>[k,rule(k,day)]));
  const missing=keys.filter(k=>!rr[k]||!Number.isFinite(Number(rr[k].value)));
  const rows=[];
  const add=(label,key,b)=>{if(rr[key])rows.push([label,money(b*Number(rr[key].value)/100)+' ('+rr[key].value+'%)'])};
  add('BHXH – NLĐ','bhxh_employee_pct',insBase);add('BHYT – NLĐ','bhyt_employee_pct',insBase);
  add('BHXH – NSDLĐ','bhxh_employer_pct',insBase);add('BHYT – NSDLĐ','bhyt_employer_pct',insBase);
  const region=regionFrom(q),bhtnMul=rule('bhtn_cap_multiplier',day);
  const minWage=region?rule('region_min_wage_'+region,day):null;
  const bhtnBase=region&&minWage&&bhtnMul?Math.min(base,Number(minWage.value)*Number(bhtnMul.value)):null;
  const bhtnKeys=['bhtn_employee_pct','bhtn_employer_pct'];
  if(bhtnBase!==null){
   bhtnKeys.forEach(k=>{const x=rule(k,day);if(x)rows.push([k==='bhtn_employee_pct'?'BHTN – NLĐ':'BHTN – NSDLĐ',money(bhtnBase*Number(x.value)/100)+' ('+x.value+'%)'])});
  }
  const emp=keys.slice(0,2).reduce((s,k)=>s+(rr[k]?insBase*Number(rr[k].value)/100:0),0)+(bhtnBase!==null&&rule('bhtn_employee_pct',day)?bhtnBase*Number(rule('bhtn_employee_pct',day).value)/100:0);
  const er=keys.slice(2).reduce((s,k)=>s+(rr[k]?insBase*Number(rr[k].value)/100:0),0)+(bhtnBase!==null&&rule('bhtn_employer_pct',day)?bhtnBase*Number(rule('bhtn_employer_pct',day).value)/100:0);
  rows.unshift(['Lương đầu vào',money(base)],['Căn cứ sau trần BHXH/BHYT',money(insBase)]);
  if(cap)rows.push(['Trần BHXH/BHYT theo tham số',money(cap)]);
  if(bhtnBase!==null)rows.push(['Căn cứ BHTN theo vùng '+region,money(bhtnBase)]);
  else missing.push('bhtn_cap_multiplier và/hoặc vùng lương tối thiểu để tính trần BHTN');
  rows.push(['Tổng NLĐ (chỉ các mức đã cấu hình)',money(emp)],['Tổng NSDLĐ (chỉ các mức đã cấu hình)',money(er)]);
  return {text:tx('Bảng ước tính theo tham số đang lưu cho ngày '+day+'. Chưa xác định đối tượng tham gia, thành phần tiền lương đóng và trường hợp đặc thù. BHTN chỉ được tính khi có đủ tham số trần và vùng lương.','Estimate using configured parameters for '+day+'. Coverage, included salary components and special cases are not determined. Unemployment insurance is calculated only when its cap and region parameters are available.')+(missing.length?'\nThiếu tham số: '+missing.join(', '):'')+(region?'\nVùng người dùng nhập: '+region:'\nChưa xác định vùng lương.'),rows,buttons:[{label:tx('Mở tham số luật','Open legal parameters'),run:()=>{if(typeof window.go==='function')window.go('law');setTimeout(()=>window.hx&&window.hx.lawGo&&window.hx.lawGo('params'),80)}}]};
 }
});
A.registerSkill({
 id:'pit-preview',n:['Ước tính thuế TNCN','Estimate personal income tax'],d:['Ước tính thuế từ thu nhập tính thuế và số người phụ thuộc theo biểu đã cấu hình','Estimate PIT using configured taxable income and dependents'],ex:['Tính thuế TNCN với thu nhập chịu thuế 25.000.000 đồng và 1 người phụ thuộc'],m:q=>/(tinh|uoc tinh|bao nhieu).{0,30}(thue tncn|thue thu nhap ca nhan|pit)|(thue tncn|thue thu nhap ca nhan).{0,30}(thu nhap|tinh|bao nhieu)/.test(q),
 run:q=>{
  const income=amountFrom(q);if(!income)return {text:tx('Bạn nhập thu nhập chịu thuế/tháng, ví dụ: “Tính thuế TNCN với thu nhập chịu thuế 25.000.000 đồng và 1 người phụ thuộc”.','Enter monthly taxable income, e.g. “Estimate PIT on taxable income of 25,000,000 VND with 1 dependent”.')};
  const m=q.match(/(\d+)\s*(?:nguoi phu thuoc|npt|dependents?)/),dep=m?Math.min(20,Number(m[1])):0,day=today();
  const personal=rule('pit_personal_deduction',day),dependent=rule('pit_dependent_deduction',day);
  if(typeof window.hxPit!=='function'||!personal||!dependent)return {text:tx('Chưa đủ tham số hoặc bộ tính thuế chưa sẵn sàng. Hãy kiểm tra mục Pháp luật HR → Tham số luật.','Tax parameters or the tax calculator are not available. Check HR Legal → Legal parameters.')};
  const taxable=Math.max(0,income-Number(personal.value)-dep*Number(dependent.value));
  let tax;try{tax=Number(window.hxPit(taxable))}catch(e){return {text:tx('Không thể tính thuế bằng bộ tính hiện có: ','The existing tax engine failed: ')+(e.message||e)}}
  if(!Number.isFinite(tax))return {text:tx('Bộ tính thuế trả về kết quả không hợp lệ.','The tax engine returned an invalid result.')};
  return {text:tx('Ước tính thuế theo tham số đang lưu cho ngày '+day+'. Cần xác minh loại cá nhân cư trú/không cư trú, hợp đồng, khoản miễn/giảm và kỳ tính thuế trước khi khấu trừ.','Estimate using stored parameters for '+day+'. Verify residency, contract type, exemptions and tax period before withholding.'),rows:[['Thu nhập chịu thuế đầu vào',money(income)],['Giảm trừ bản thân',money(personal.value)],['Người phụ thuộc',dep],['Giảm trừ người phụ thuộc',money(Number(dependent.value)*dep)],['Thu nhập tính thuế',money(taxable)],['Thuế TNCN ước tính',money(tax)]],buttons:[{label:tx('Mở tham số và công thức thuế','Open tax parameters and formulas'),run:()=>{if(typeof window.go==='function')window.go('law');setTimeout(()=>window.hx&&window.hx.lawGo&&window.hx.lawGo('params'),80)}}]};
 }
});
A.registerSkill({
 id:'payroll-preview',n:['Xem trước bảng tính lương','Preview payroll calculation'],d:['HR xem bảng tính hiện có theo kỳ đang chọn; không chốt hoặc ghi lương','HR previews the existing calculation for the selected period; no posting or closing'],role:'hr',ex:['Tính thử lương cho nhân viên Nguyễn Văn A'],m:q=>/(tinh thu|tinh luong|bang tinh luong|du tinh luong|payroll preview|payroll calculation)/.test(q),
 run:q=>{
  const people=Array.isArray(window.P)?P:[],n=norm(q),matches=people.filter(e=>e&&e.name&&n.includes(norm(e.name)));
  if(matches.length>1)return {text:tx('Có nhiều nhân viên khớp; hãy hỏi lại với họ tên đầy đủ.','Multiple employees match; ask again with the full name.')};
  if(!matches.length)return {text:tx('Chưa xác định được nhân viên từ câu hỏi. Hãy nhập họ tên đầy đủ.','Could not identify the employee. Enter the full name.')};
  if(typeof window.calc!=='function')return {text:tx('Bộ tính lương hiện tại chưa sẵn sàng.','The existing payroll engine is not available.')};
  let r;try{r=window.calc(matches[0])}catch(e){return {text:tx('Không thể tính bằng bộ tính lương hiện có: ','Existing payroll calculation failed: ')+(e.message||e)}}
  if(!r)return {text:tx('Không có dữ liệu tính lương cho nhân viên này.','No payroll calculation data for this employee.')};
  const pm=typeof window.PM==='string'?window.PM:'kỳ đang chọn';
  return {text:tx('Bản xem trước từ công thức bảng lương hiện có · '+pm+'. Chưa chốt và chưa ghi dữ liệu.','Preview from the existing payroll formula · '+pm+'. Not finalized and nothing was written.'),rows:[['Nhân viên',r.name||matches[0].name],['Lương cơ bản',money(r.sal)],['Phụ cấp',money(r.al)],['Tổng thu nhập',money(r.gross)],['BH người lao động',money(r.b)],['Thuế TNCN',money(r.tax)],['Tạm ứng/khấu trừ',money((r.advance||0)+(r.penalty||0)+(r.other_deductions||0))],['Thực lĩnh dự kiến',money(r.net)]],buttons:[{label:tx('Mở bảng lương','Open payroll'),run:()=>{if(typeof window.go==='function')window.go('pay')}}]};
 }
});
})();
