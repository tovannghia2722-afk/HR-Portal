/* HR Agent Legal & Payroll extension.
   Local-only: uses the signed-in app's already-loaded, RLS-scoped data and configured legal/payroll rules.
   No external AI API, no network calls, no writes. Calculations are previews, never payroll postings. */
(()=> {
'use strict';
const A=window.hxAgent;
if(!A||typeof A.registerSkill!=='function')return;
const norm=s=>String(s==null?'':s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[đĐ]/g,'d').toLowerCase().replace(/\s+/g,' ').trim();
const tx=(vi,en)=>(typeof LANG!=='undefined'?LANG:window.LANG)==='en'?en:vi;
const money=n=>Math.round(Number(n)||0).toLocaleString('vi-VN')+' ₫';
const today=()=>{
 try{
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
  const p=Object.fromEntries(parts.filter(x=>x.type!=='literal').map(x=>[x.type,x.value]));
  return p.year+'-'+p.month+'-'+p.day;
 }catch(e){
  const d=new Date();
  return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
 }
};
function dateFor(q){
 const raw=String(q||'');
 const dmy=raw.match(/\b([0-3]?\d)[/. -]([01]?\d)[/. -](20\d{2})\b/);
 if(dmy){
  const day=Number(dmy[1]),month=Number(dmy[2]),year=Number(dmy[3]);
  const check=new Date(Date.UTC(year,month-1,day));
  if(check.getUTCFullYear()===year&&check.getUTCMonth()===month-1&&check.getUTCDate()===day)
   return year+'-'+String(month).padStart(2,'0')+'-'+String(day).padStart(2,'0');
 }
 const m=raw.match(/(?:thang|ky|tu)\s*(\d{1,2})[\/-](20\d{2})/i);
 if(m&&+m[1]>=1&&+m[1]<=12)return m[2]+'-'+String(+m[1]).padStart(2,'0')+'-01';
 const y=raw.match(/\b(20\d{2})\b/);
 return y?y[1]+'-01-01':today();
}
const ruleRows=()=>typeof DB!=='undefined'&&Array.isArray(DB.payroll_rules)?DB.payroll_rules:(window.HXD&&HXD.rows?HXD.rows('payroll_rules'):[]);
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
 const b=typeof DB!=='undefined'&&Array.isArray(DB.law_docs)?DB.law_docs:[];
 const c=typeof DB!=='undefined'&&Array.isArray(DB.doc_records)?DB.doc_records:[];
 const map=new Map();
 [...b,...c,...a].forEach(x=>{
  if(!x||!x.title)return;
  const key=String(x.id||x.doc_no||x.title);
  const old=map.get(key)||{};
  map.set(key,{...old,...x});
 });
 return [...map.values()];
}
const stop=new Set(('va la cua cho voi trong tren duoi theo ve nhu nao gi the mot cac cua va ho so nhan su can toi hien hanh ap dung quy dinh van ban luat dieu khoan ve cua tai').split(' '));
function officialUrl(value){
 try{
  const u=new URL(String(value||'')),host=u.hostname.toLowerCase();
  const trusted=host==='vanban.chinhphu.vn'||host==='vbpl.vn'||host==='baochinhphu.vn'||host==='chinhphu.vn'||host.endsWith('.chinhphu.vn');
  return u.protocol==='https:'&&trusted?u.href:null;
 }catch(e){return null}
}
function requestedLegalReference(q){
 const text=norm(q),a=text.match(/\bdieu\s+(\d{1,3})\b/),c=text.match(/\bkhoan\s+(\d{1,2}[a-z]?)\b/);
 return {article:a?Number(a[1]):null,clause:c?c[1]:null};
}
function legalExcerpt(d,ref){
 const raw=String(d.content||d.full_text||d.summary||d.hr_impact||'').replace(/\s+/g,' ').trim();
 if(!ref||!ref.article)return raw.slice(0,520);
 const articlePattern=new RegExp('Điều\\s+'+ref.article+'\\b','gi');
 const matches=[...raw.matchAll(articlePattern)];
 const clausePattern=ref.clause?new RegExp('khoản\\s+'+ref.clause+'\\b','i'):null;
 const chosen=matches.find(m=>!clausePattern||clausePattern.test(raw.slice(Math.max(0,m.index-220),Math.min(raw.length,m.index+760))));
 if(!chosen)return tx('Thư viện chưa lưu trích đoạn chính xác cho Điều '+ref.article+(ref.clause?' khoản '+ref.clause:'')+'. Không suy diễn điều khoản; hãy mở nguồn chính thức để đối chiếu.','The library has no exact saved excerpt for Article '+ref.article+(ref.clause?', Clause '+ref.clause:'')+'. No provision is inferred; open the official source to verify it.');
 const start=Math.max(0,chosen.index-170),tailStart=chosen.index+chosen[0].length;
 const next=raw.slice(tailStart).search(/\bĐiều\s+\d+\b/i);
 const end=next>=0?tailStart+next:Math.min(raw.length,chosen.index+760);
 let excerpt=raw.slice(start,end).trim();
 if(clausePattern){const cm=clausePattern.exec(excerpt);if(cm&&cm.index>110)excerpt=excerpt.slice(cm.index-90)}
 return tx('Trích đoạn theo điều khoản đã lưu: ','Saved article-level excerpt: ')+excerpt.slice(0,620);
}
function legalStatus(d,day){
 const from=d.effective_from||'',to=d.effective_to||'';
 if(d.status==='replaced')return tx('Đã bị thay thế','Replaced');
 if(!from)return tx('Chưa xác định hiệu lực','Effective date unknown');
 if(from>day)return tx('Chưa có hiệu lực','Not yet effective');
 if(to&&to<day)return tx('Đã hết hiệu lực','Expired');
 return tx('Còn hiệu lực theo ngày đã lưu','In force per stored dates');
}
async function legalSearch(q){
 const raw=String(q||'').trim();
 const terms=norm(raw).split(/[^a-z0-9]+/).filter(x=>x.length>1&&!stop.has(x));
 const requested=requestedLegalReference(raw),day=today();
 const docRows=docs();
 const sectionRows=[];
 let sectionSearchAvailable=false;
 const client=window.sb||(typeof sb!=='undefined'?sb:null);
 if(client&&terms.length){
  try{
   const ftsTerms=raw.normalize('NFC').toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu,' ')
    .split(/\s+/)
    .filter(token=>token.length>1&&!stop.has(norm(token)))
    .slice(0,10)
    .map(token=>token.replace(/['():&|!<>]/g,''));
   const query=ftsTerms.filter(Boolean).join(' OR ');
   if(query){
    const result=await client.from('law_doc_sections')
     .select('law_doc_id,section_type,article_no,article_title,clause_no,point_ref,heading,content,page_start,page_end,ordinal')
     .eq('is_active',true)
     .textSearch('search_vector',query,{config:'simple',type:'websearch'})
     .limit(60);
    if(!result.error){
     sectionSearchAvailable=true;
     sectionRows.push(...(result.data||[]));
    }
   }
  }catch(_){}
 }
 const sectionGroups=new Map();
 sectionRows.forEach(section=>{
  const key=String(section.law_doc_id);
  if(!sectionGroups.has(key))sectionGroups.set(key,[]);
  sectionGroups.get(key).push(section);
 });
 const ranked=docRows.map(doc=>{
  const title=norm(doc.title||''),no=norm(doc.doc_no||''),tags=norm(doc.tags||''),
   summary=norm(doc.summary||''),impact=norm(doc.hr_impact||''),body=norm(doc.content||doc.full_text||'');
  let score=0;
  terms.forEach(term=>{
   if(no===term)score+=18;else if(no.includes(term))score+=10;
   if(title.includes(term))score+=7;
   if(tags.includes(term))score+=5;
   if(summary.includes(term))score+=3;
   if(impact.includes(term))score+=2;
   if(body.includes(term))score+=4;
  });
  if(requested.article&&body.includes('dieu '+requested.article))score+=16;
  if(requested.clause&&body.includes('khoan '+requested.clause))score+=8;
  const matches=sectionGroups.get(String(doc.id))||[];
  if(matches.length)score+=12+Math.min(matches.length,5);
  if(requested.article&&matches.some(x=>String(x.article_no)===String(requested.article)))score+=30;
  if(requested.clause&&matches.some(x=>String(x.clause_no)===String(requested.clause)))score+=20;
  return {d:doc,score,matches};
 }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,6);
 if(!ranked.length)return {
  text:tx('Chưa tìm thấy văn bản hoặc điều khoản khớp trong thư viện đã lưu. Thử số hiệu văn bản, chủ đề hoặc điều khoản cụ thể. Trợ lý không tự bịa điều luật khi chưa có nguồn.','No matching document or provision was found in the saved library. Try a document number, topic, or specific article. The assistant will not invent legal provisions without a source.'),
  buttons:[{label:tx('Mở thư viện pháp luật','Open legal library'),run:()=>{if(typeof window.go==='function')window.go('law')}}]
 };
 const relationsByDoc=new Map();
 if(client&&ranked.length){
  const ids=ranked.map(row=>row.d.id);
  try{
   const [outgoing,incoming]=await Promise.all([
    client.from('law_doc_relations')
     .select('source_document_id,target_document_id,relation_type,source_article,target_article,notes,verification_status')
     .in('source_document_id',ids).eq('verification_status','verified').limit(100),
    client.from('law_doc_relations')
     .select('source_document_id,target_document_id,relation_type,source_article,target_article,notes,verification_status')
     .in('target_document_id',ids).eq('verification_status','verified').limit(100)
   ]);
   const relationRows=[...(outgoing.error?[]:outgoing.data||[]),...(incoming.error?[]:incoming.data||[])];
   const seen=new Set();
   relationRows.forEach(rel=>{
    const key=[rel.source_document_id,rel.target_document_id,rel.relation_type,rel.source_article,rel.target_article].join('|');
    if(seen.has(key))return;
    seen.add(key);
    const from=docRows.find(row=>String(row.id)===String(rel.source_document_id));
    const to=docRows.find(row=>String(row.id)===String(rel.target_document_id));
    if(!from||!to)return;
    const typeLabel={
     amends:'sửa đổi/bổ sung',replaces:'thay thế',implements:'hướng dẫn/ quy định chi tiết',
     consolidates:'hợp nhất',suspends:'tạm ngưng/bãi bỏ một phần',guides:'hướng dẫn áp dụng',related:'liên quan'
    }[rel.relation_type]||rel.relation_type;
    const summary={
     document:from,
     target:to,
     relation:rel,
     text:(from.doc_no||from.title)+' '+typeLabel+' '+(to.doc_no||to.title)+
      (rel.source_article?' · điều nguồn '+rel.source_article:'')+
      (rel.target_article?' · điều đích '+rel.target_article:'')
    };
    [String(from.id),String(to.id)].forEach(id=>{
     if(!relationsByDoc.has(id))relationsByDoc.set(id,[]);
     relationsByDoc.get(id).push(summary);
    });
   });
  }catch(_){}
 }
 const items=ranked.map(({d,matches})=>{
  const no=String(d.doc_no||tx('Chưa có số hiệu','No document number'));
  const title=String(d.title||'');
  const exact=matches
   .filter(section=>!requested.article||String(section.article_no)===String(requested.article))
   .filter(section=>!requested.clause||String(section.clause_no)===String(requested.clause))
   .sort((a,b)=>(a.ordinal||0)-(b.ordinal||0))
   .slice(0,3);
  const citations=exact.length?exact:matches.slice(0,2);
  const excerpts=citations.map(section=>{
   const cite=[
    section.article_no?'Điều '+section.article_no+(section.article_title?'. '+section.article_title:''):'',
    section.clause_no?'khoản '+section.clause_no:'',
    section.point_ref?'điểm '+section.point_ref:'',
    section.page_start?'trang '+section.page_start+(section.page_end&&section.page_end!==section.page_start?'-'+section.page_end:''):''
   ].filter(Boolean).join(' · ');
   return (cite?'['+cite+'] ':'')+String(section.content||section.heading||'').slice(0,680);
  }).filter(Boolean);
  const snippet=excerpts.length?excerpts.join('\n…\n'):legalExcerpt(d,requested);
  const dates=(d.issued_date?tx('Ban hành ','Issued ')+d.issued_date+' · ':'')+
   (d.effective_from?tx('Hiệu lực ','Effective ')+d.effective_from:'')+
   (d.effective_to?' · '+tx('Đến ','Until ')+d.effective_to:'');
  const related=(relationsByDoc.get(String(d.id))||[]).map(item=>item.text);
  const relationNote=related.length
   ? '\nChuỗi văn bản đã xác minh: '+[...new Set(related)].slice(0,5).join(' | ')
   : '';
  const detail=tx('Trạng thái: ','Status: ')+legalStatus(d,day)+(dates?' · '+dates:'')+
   '\n'+(snippet||tx('Chưa có toàn văn/điều khoản trong thư viện.','No full text or article excerpt is stored.'))+relationNote;
  const buttons=[];
  const source=officialUrl(d.url);
  if(source)buttons.push({label:tx('Mở nguồn chính thức','Open official source'),run:()=>window.open(source,'_blank','noopener,noreferrer')});
  return {text:no+' · '+title+'\n'+detail,buttons};
 });
 return {
  text:tx(
   sectionSearchAvailable
    ?'Kết quả từ thư viện pháp luật HR Portal. Trích đoạn Điều/Khoản/Điểm và số trang được lấy từ phiên bản toàn văn đang hoạt động; vẫn phải đối chiếu nguồn gốc và chuỗi sửa đổi trước khi áp dụng.'
    :'Kết quả từ danh mục luật nội bộ. Chưa có chỉ mục toàn văn hoạt động hoặc chưa cài migration nhập toàn văn; kết quả chỉ là metadata/tóm tắt, không phải trích dẫn Điều/Khoản chính xác.',
   sectionSearchAvailable
    ?'Results from the HR Portal legal library. Article/clause/point excerpts and page references are from the active full-text version; verify the official source and amendment chain before applying.'
    :'Results from the internal legal catalogue. No active full-text index is available or the ingestion migration is not installed; results are metadata/summaries, not exact article or clause citations.'
  ),
  items,
  buttons:[{label:tx('Mở thư viện pháp luật','Open legal library'),run:()=>{if(typeof window.go==='function')window.go('law')}}]
 };
}

A.registerSkill({
 id:'legal-library-search',n:['Tra cứu pháp luật HR','Search HR legislation'],d:['Tìm văn bản, số hiệu, chủ đề và trích điều khoản trong thư viện nội bộ; mở nguồn Chính phủ','Search laws, topics and saved article excerpts; open official government sources'],ex:['Tra cứu Điều 28 Luật BHXH và hạn báo tăng năm 2027'],m:q=>/(luat|nghi dinh|thong tu|nghi quyet|quyet dinh|dieu [0-9]|khoan [0-9]|van ban|phap luat|bhxh|bhyt|bhtn|tncn|thue thu nhap|hop dong lao dong|luong toi thieu|nghi le)/.test(q)&&!/(tinh|tinh toan|bao nhieu tien|cong thuc)/.test(q),
 run:async q=>{
  if(window.HXD&&typeof HXD.load==='function'){
   await HXD.load('law_docs');
   if(HXD.err&&HXD.err.law_docs)throw new Error(tx('Không tải được thư viện văn bản: ','Could not load the legal library: ')+HXD.err.law_docs);
  }
  return await legalSearch(q);
 }
});
A.registerSkill({
 id:'social-insurance-preview',n:['Ước tính BHXH, BHYT, BHTN','Estimate social insurance'],d:['Tính thử phần người lao động và người sử dụng lao động; tự dừng nếu thiếu tỷ lệ, trần hoặc vùng lương','Estimate employee/employer contributions; blocks incomplete rates, caps or region data'],ex:['Tính BHXH, BHYT, BHTN trên mức lương đóng 15.000.000 đồng vùng II'],m:q=>/(tinh|tinh toan|uoc tinh|bao nhieu).{0,35}(bhxh|bhyt|bhtn|bao hiem)|(bhxh|bhyt|bhtn).{0,35}(luong|muc dong|bao nhieu)/.test(q),
 run:q=>{
  const base=amountFrom(q);
  if(!base)return {text:tx('Bạn nhập mức lương làm căn cứ đóng và vùng lương, ví dụ: “Tính BHXH, BHYT, BHTN trên mức lương đóng 15.000.000 đồng vùng II”.','Enter the contribution salary base and region, e.g. “Estimate social, health and unemployment insurance on VND 15,000,000, region II”.')};
  const day=dateFor(q),region=regionFrom(q);
  const rateKeys=['bhxh_employee_pct','bhyt_employee_pct','bhtn_employee_pct','bhxh_employer_pct','bhyt_employer_pct','bhtn_employer_pct'];
  const rates=Object.fromEntries(rateKeys.map(k=>[k,rule(k,day)]));
  const missing=[];
  if(!region)missing.push('vùng lương (I, II, III hoặc IV)');
  rateKeys.forEach(k=>{
   const r=rates[k],v=r?Number(r.value):NaN;
   if(!r||!Number.isFinite(v)||v<0||v>100)missing.push(k+(r?' (giá trị phải từ 0 đến 100%)':''));
  });
  const reference=rule('reference_salary',day);
  const bhMultiplier=rule('bh_cap_multiplier',day);
  const bhtnMultiplier=rule('bhtn_cap_multiplier',day);
  const regionMinimum=region?rule('region_min_wage_'+region,day):null;
  const positiveParams=[
   ['reference_salary',reference],
   ['bh_cap_multiplier',bhMultiplier],
   ['bhtn_cap_multiplier',bhtnMultiplier],
   [region?'region_min_wage_'+region:'region_min_wage_(vùng)',regionMinimum]
  ];
  positiveParams.forEach(([key,r])=>{
   const v=r?Number(r.value):NaN;
   if(!r||!Number.isFinite(v)||v<=0)missing.push(key);
  });
  if(missing.length)return {
   text:tx('Chưa tính để tránh trả kết quả thiếu hoặc sai căn cứ. Cần bổ sung tham số có hiệu lực cho ngày '+day+': ','Calculation blocked to avoid an incomplete or incorrect result. Configure these parameters effective on '+day+': ')+[...new Set(missing)].join(', '),
   rows:[],
   buttons:[{label:tx('Mở tham số pháp luật','Open legal parameters'),run:()=>{if(typeof window.go==='function')window.go('law');setTimeout(()=>window.hx&&window.hx.lawGo&&window.hx.lawGo('params'),80)}}]
  };
  const bhCap=Number(reference.value)*Number(bhMultiplier.value);
  const bhtnCap=Number(regionMinimum.value)*Number(bhtnMultiplier.value);
  if(!Number.isFinite(bhCap)||bhCap<=0||!Number.isFinite(bhtnCap)||bhtnCap<=0)return {text:tx('Không thể tính: trần đóng suy ra từ tham số không hợp lệ.','Cannot calculate: the configured contribution ceiling is invalid.'),rows:[]};
  const insBase=Math.min(base,bhCap),bhtnBase=Math.min(base,bhtnCap);
  const contribution=(key,salary)=>Math.round(salary*Number(rates[key].value)/100);
  const employee=contribution('bhxh_employee_pct',insBase)+contribution('bhyt_employee_pct',insBase)+contribution('bhtn_employee_pct',bhtnBase);
  const employer=contribution('bhxh_employer_pct',insBase)+contribution('bhyt_employer_pct',insBase)+contribution('bhtn_employer_pct',bhtnBase);
  const rows=[
   ['Lương đầu vào',money(base)],
   ['Căn cứ BHXH/BHYT sau trần',money(insBase)],
   ['Trần BHXH/BHYT theo tham số',money(bhCap)],
   ['Căn cứ BHTN theo vùng '+region,money(bhtnBase)],
   ['Trần BHTN theo vùng '+region,money(bhtnCap)],
   ['BHXH – NLĐ',money(contribution('bhxh_employee_pct',insBase))+' ('+rates.bhxh_employee_pct.value+'%)'],
   ['BHYT – NLĐ',money(contribution('bhyt_employee_pct',insBase))+' ('+rates.bhyt_employee_pct.value+'%)'],
   ['BHTN – NLĐ',money(contribution('bhtn_employee_pct',bhtnBase))+' ('+rates.bhtn_employee_pct.value+'%)'],
   ['BHXH – NSDLĐ',money(contribution('bhxh_employer_pct',insBase))+' ('+rates.bhxh_employer_pct.value+'%)'],
   ['BHYT – NSDLĐ',money(contribution('bhyt_employer_pct',insBase))+' ('+rates.bhyt_employer_pct.value+'%)'],
   ['BHTN – NSDLĐ',money(contribution('bhtn_employer_pct',bhtnBase))+' ('+rates.bhtn_employer_pct.value+'%)'],
   ['Tổng NLĐ',money(employee)],
   ['Tổng NSDLĐ',money(employer)],
   ['Tổng đóng',money(employee+employer)]
  ];
  return {
   text:tx('Bảng ước tính theo tham số đang lưu, có hiệu lực ngày '+day+'. Người dùng phải tự xác định đúng đối tượng tham gia và thành phần tiền lương làm căn cứ đóng; hệ thống không tự kết luận ngoại lệ hoặc thay thế bước kiểm tra hồ sơ.','Estimate based on configured parameters effective '+day+'. The user must confirm coverage and included salary components; the system does not infer exceptions or replace case review.'),
   rows,
   buttons:[{label:tx('Mở tham số pháp luật','Open legal parameters'),run:()=>{if(typeof window.go==='function')window.go('law');setTimeout(()=>window.hx&&window.hx.lawGo&&window.hx.lawGo('params'),80)}}]
  };
 }
});
A.registerSkill({
 id:'pit-preview',n:['Ước tính thuế TNCN','Estimate personal income tax'],d:['Ước tính thuế lương theo thu nhập sau bảo hiểm bắt buộc và trước giảm trừ gia cảnh','Estimate wage PIT from income after compulsory insurance and before family deductions'],ex:['Tính thuế TNCN với thu nhập sau BH bắt buộc 25.000.000 đồng và 1 người phụ thuộc'],m:q=>/(tinh|uoc tinh|bao nhieu).{0,30}(thue tncn|thue thu nhap ca nhan|pit)|(thue tncn|thue thu nhap ca nhan).{0,30}(thu nhap|tinh|bao nhieu)/.test(q),
 run:q=>{
  if(/kinh doanh|doanh thu|cung cap suat an|ty le tren doanh thu|business/.test(q))return {text:tx('Câu hỏi thuộc thu nhập từ kinh doanh, không phải khấu trừ lương. Bộ tính này chỉ ước tính TNCN từ tiền lương/tiền công. Hãy tra Luật 33/2026/QH16 và văn bản hướng dẫn trước khi xác định nghĩa vụ thuế kinh doanh.','This concerns business income, not payroll withholding. This calculator estimates PIT on salary/wage income only. Review Law 33/2026/QH16 and its implementing guidance before determining business tax.'),buttons:[{label:tx('Tra cứu Luật 33/2026/QH16','Search Law 33/2026/QH16'),run:()=>A.ask(tx('Tra cứu Luật 33/2026/QH16 Điều 5 khoản 5a và Điều 7 khoản 3, khoản 5 về thu nhập kinh doanh','Search Law 33/2026/QH16 Article 5 Clause 5a and Article 7 Clauses 3 and 5 business income'))}]};
  if(/\bgross\b|luong gop|luong truoc khau tru/.test(q)&&!/(sau khi tru bao hiem|after (mandatory )?insurance)/.test(q))return {text:tx('Bạn đang nhập lương Gross. Mục này chỉ nhận thu nhập tháng sau khi đã trừ các khoản bảo hiểm bắt buộc được trừ, nhưng trước giảm trừ bản thân/người phụ thuộc. Hãy dùng máy tính Gross ↔ Net để mô phỏng từ lương Gross.','You entered Gross salary. This preview requires monthly income after deductible compulsory insurance, but before personal/dependent deductions. Use the Gross ↔ Net calculator to simulate from Gross salary.'),buttons:[{label:tx('Mở máy tính Gross ↔ Net','Open Gross ↔ Net calculator'),run:()=>{if(typeof window.go==='function')window.go('netcalc')}}]};
  const income=amountFrom(q);if(!income)return {text:tx('Bạn nhập thu nhập tháng sau khi trừ bảo hiểm bắt buộc, trước giảm trừ gia cảnh. Ví dụ: “Tính thuế TNCN với thu nhập sau BH bắt buộc 25.000.000 đồng và 1 người phụ thuộc”.','Enter monthly income after compulsory insurance, before family deductions. Example: “Estimate PIT on VND 25,000,000 after compulsory insurance, with 1 dependent”.')};
  const m=q.match(/(\d+)\s*(?:nguoi phu thuoc|npt|dependents?)/),dep=m?Number(m[1]):0,day=dateFor(q);
  if(dep<0||dep>20)return {text:tx('Số người phụ thuộc phải nằm trong khoảng 0–20; hãy kiểm tra lại dữ liệu.','The number of dependents must be between 0 and 20; check the input.')};
  const personal=rule('pit_personal_deduction',day),dependent=rule('pit_dependent_deduction',day);
  const personalValue=personal?Number(personal.value):NaN,dependentValue=dependent?Number(dependent.value):NaN;
  if(typeof window.hxPit!=='function'||!Number.isFinite(personalValue)||personalValue<0||!Number.isFinite(dependentValue)||dependentValue<0)return {text:tx('Chưa đủ tham số hoặc bộ tính thuế chưa sẵn sàng. Hãy kiểm tra mục Pháp luật HR → Tham số luật.','Tax parameters or the tax calculator are not available. Check HR Legal → Legal parameters.')};
  const taxable=Math.max(0,income-personalValue-dep*dependentValue);
  let tax;const oldPM=PM;try{PM=day.slice(0,7);tax=Number(window.hxPit(taxable))}catch(e){return {text:tx('Không thể tính thuế bằng bộ tính hiện có: ','The existing tax engine failed: ')+(e.message||e)}}finally{PM=oldPM}
  if(!Number.isFinite(tax)||tax<0)return {text:tx('Bộ tính thuế trả về kết quả không hợp lệ.','The tax engine returned an invalid result.')};
  return {text:tx('Ước tính theo tham số đang lưu cho kỳ '+day.slice(0,7)+'. Đầu vào phải là thu nhập từ tiền lương/tiền công sau bảo hiểm bắt buộc được trừ và trước giảm trừ gia cảnh; chưa tự xác định cư trú, miễn/giảm khác hoặc các trường hợp đặc thù.','Estimate uses stored parameters for '+day.slice(0,7)+'. Input must be wage/salary income after deductible compulsory insurance and before family deductions; residency, other exemptions and special cases are not inferred.'),rows:[['Thu nhập sau BH bắt buộc, trước giảm trừ gia cảnh',money(income)],['Giảm trừ bản thân',money(personalValue)],['Người phụ thuộc',dep],['Giảm trừ người phụ thuộc',money(dependentValue*dep)],['Thu nhập tính thuế sau giảm trừ gia cảnh',money(taxable)],['Thuế TNCN ước tính',money(tax)]],buttons:[{label:tx('Mở tham số và công thức thuế','Open tax parameters and formulas'),run:()=>{if(typeof window.go==='function')window.go('law');setTimeout(()=>window.hx&&window.hx.lawGo&&window.hx.lawGo('params'),80)}}]};
 }
});
A.registerSkill({
 id:'payroll-preview',n:['Xem trước bảng tính lương','Preview payroll calculation'],d:['HR xem bảng tính hiện có theo kỳ đang chọn; không chốt hoặc ghi lương','HR previews the existing calculation for the selected period; no posting or closing'],role:'hr',ex:['Tính thử lương cho nhân viên Nguyễn Văn A'],m:q=>/(tinh thu|tinh luong|bang tinh luong|du tinh luong|payroll preview|payroll calculation)/.test(q),
 run:q=>{
  const people=typeof P!=='undefined'&&Array.isArray(P)?P:[],n=norm(q),matches=people.filter(e=>e&&e.name&&n.includes(norm(e.name)));
  if(matches.length>1)return {text:tx('Có nhiều nhân viên khớp; hãy hỏi lại với họ tên đầy đủ.','Multiple employees match; ask again with the full name.')};
  if(!matches.length)return {text:tx('Chưa xác định được nhân viên từ câu hỏi. Hãy nhập họ tên đầy đủ.','Could not identify the employee. Enter the full name.')};
  if(typeof window.calc!=='function')return {text:tx('Bộ tính lương hiện tại chưa sẵn sàng.','The existing payroll engine is not available.')};
  let r;const targetMonth=dateFor(q).slice(0,7),oldPM=PM;try{PM=targetMonth;r=window.calc(matches[0])}catch(e){return {text:tx('Không thể tính bằng bộ tính lương hiện có: ','Existing payroll calculation failed: ')+(e.message||e)}}finally{PM=oldPM}
  if(!r)return {text:tx('Không có dữ liệu tính lương cho nhân viên này.','No payroll calculation data for this employee.')};
  const pm=targetMonth||'kỳ đang chọn';
  return {text:tx('Bản xem trước từ công thức bảng lương hiện có · '+pm+'. Chưa chốt và chưa ghi dữ liệu.','Preview from the existing payroll formula · '+pm+'. Not finalized and nothing was written.'),rows:[['Nhân viên',r.name||matches[0].name],['Lương cơ bản',money(r.sal)],['Phụ cấp',money(r.al)],['Tổng thu nhập',money(r.gross)],['BH người lao động',money(r.b)],['Thuế TNCN',money(r.tax)],['Tạm ứng/khấu trừ',money((r.advance||0)+(r.penalty||0)+(r.other_deductions||0))],['Thực lĩnh dự kiến',money(r.net)]],buttons:[{label:tx('Mở bảng lương','Open payroll'),run:()=>{if(typeof window.go==='function')window.go('pay')}}]};
 }
});

function amountAfter(q,labels){
 const pattern=new RegExp('(?:'+labels+')\\s*(?:la|=|:)?\\s*(\\d{1,3}(?:[.,]\\d{3})+|\\d{6,}|\\d+(?:[.,]\\d+)?)\\s*(trieu|tr|million)?','i');
 const m=String(q||'').match(pattern);if(!m)return null;
 const n=Number(m[1].replace(/[.,]/g,''));if(!Number.isFinite(n)||n<=0)return null;
 return m[2]?Math.round(n*1000000):n;
}
function openNetCalc(){
 if(typeof window.go==='function')window.go('netcalc');
}
A.registerSkill({
 id:'gross-net-preview',n:['Tính thử Gross ↔ Net','Gross ↔ Net preview'],d:['Mô phỏng Gross sang Net hoặc Net ngược về Gross bằng máy tính lương đã có','Simulate Gross-to-Net or Net-to-Gross using the existing payroll calculator'],ex:['Tính Net từ Gross 20.000.000 đồng, phụ cấp 2.000.000, 1 người phụ thuộc, vùng II, tháng 01/2027'],m:q=>/(gross.{0,40}\bnet\b|\bnet\b.{0,40}gross|luong gop|luong thuc linh|thuc nhan|mo phong luong)/.test(q),
 run:q=>{
  const api=window.hx&&window.hx.ncPreview;
  if(typeof api!=='function')return {text:tx('Máy tính Gross ↔ Net chưa sẵn sàng. Hãy mở trang Máy tính Gross ↔ Net để sử dụng.','Gross ↔ Net calculator is not ready. Open the Gross ↔ Net calculator page.'),buttons:[{label:tx('Mở máy tính Gross ↔ Net','Open Gross ↔ Net calculator'),run:openNetCalc}]};
  const n2g=/(net.{0,20}(gross|muon|mong muon|target)|gross.{0,20}(can tra|de dat)|luong thuc linh mong muon)/.test(q);
  const main=n2g?amountAfter(q,'net|thuc nhan|luong thuc linh|target'):amountAfter(q,'gross|luong gop|luong co ban');
  const fallback=main||amountFrom(q);
  if(!fallback)return {text:tx('Bạn nhập mức Gross hoặc Net mục tiêu. Ví dụ: “Gross 20 triệu, phụ cấp 2 triệu, 1 người phụ thuộc, vùng II, kỳ 01/2027”.','Enter a Gross amount or target Net. Example: “Gross 20 million, 2 million allowance, 1 dependent, region II, period 01/2027”.')};
  const day=dateFor(q),depMatch=q.match(/(\d+)\s*(?:nguoi phu thuoc|npt|dependents?)/),dep=depMatch?Math.max(0,Math.min(20,+depMatch[1])):0;
  const explicitRegion=regionFrom(q),region=explicitRegion||1;
  const allowance=amountAfter(q,'phu cap|allowance')||0;
  const bonus=amountAfter(q,'thuong|bonus')||0;
  const tax=/(khong cu tru|non.?resident)/.test(q)?'nonres':/(khau tru 10|flat.?10)/.test(q)?'flat10':'prog';
  let result;
  try{result=api({mode:n2g?'n2g':'g2n',ym:day.slice(0,7),sal:n2g?0:fallback,target:n2g?fallback:0,al:allowance,bonus,dep,region,tax})}
  catch(e){return {text:tx('Không thể mô phỏng bằng máy tính hiện có: ','The existing calculator could not simulate this: ')+(e&&e.message||e)}}
  if(!result||!Number.isFinite(Number(result.net)))return {text:tx('Máy tính không trả về kết quả hợp lệ. Kiểm tra lại tham số và kỳ áp dụng luật.','The calculator returned an invalid result. Check its parameters and effective period.')};
  const moneyOrDash=x=>money(Number(x)||0);
  return {text:tx('Kết quả mô phỏng từ máy tính Gross ↔ Net hiện có · kỳ '+result.ym+'. Không ghi hoặc chốt bảng lương.','Simulation from the existing Gross ↔ Net calculator · period '+result.ym+'. No payroll data was written or closed.'),rows:[
   ['Chiều tính',n2g?'Net → Gross':'Gross → Net'],
   ['Lương cơ bản Gross',moneyOrDash(result.sal)],['Phụ cấp',moneyOrDash(result.al)],['Thưởng',moneyOrDash(result.bonus)],['Tổng thu nhập Gross',moneyOrDash(result.gross)],
   ['BHXH người lao động',moneyOrDash(result.xh)],['BHYT người lao động',moneyOrDash(result.yt)],['BHTN người lao động',moneyOrDash(result.tn)],
   ['Thu nhập chịu thuế',moneyOrDash(result.taxable_income)],['Giảm trừ bản thân',moneyOrDash(result.pers_ded)],['Giảm trừ người phụ thuộc',moneyOrDash(result.dep_ded)],
   ['Thu nhập tính thuế',moneyOrDash(result.ttax)],['Thuế TNCN',moneyOrDash(result.tax)],['Thực nhận Net',moneyOrDash(result.net)],
   ['BH phần công ty',moneyOrDash(result.er)],['Kinh phí công đoàn',moneyOrDash(result.kpcd)],['Tổng chi phí công ty',moneyOrDash(result.total_cost)]
  ],buttons:[{label:tx('Mở máy tính chi tiết','Open detailed calculator'),run:openNetCalc}]};
 }
});
A.registerSkill({
 id:'overtime-preview',n:['Ước tính tiền làm thêm giờ','Overtime pay estimate'],d:['Ước tính OT ban ngày theo tiền lương giờ làm căn cứ, giờ OT và loại ngày','Estimate daytime overtime from hourly wage basis, hours and day type'],ex:['Tính OT 4 giờ ngày thường trên lương làm căn cứ 20 triệu, 22 ngày công, 8 giờ/ngày'],m:q=>/(tinh|uoc tinh|bao nhieu).{0,35}(ot|tang ca|lam them gio)|(ot|tang ca|lam them gio).{0,30}(tien|luong|gio)/.test(q),
 run:q=>{
  if(/ban dem|ca dem|night/.test(q))return {text:tx('Câu hỏi có làm thêm ban đêm. Công thức ban đêm cần xét đồng thời phần làm đêm và phần làm thêm ban đêm theo Điều 98 và quy chế đang áp dụng; trợ lý chưa tự ước tính trường hợp này để tránh cộng sai hệ số. Hãy dùng bảng lương/OT hiện tại hoặc cung cấp ca làm và kiểm tra quy chế.','This includes night overtime. Night calculations must combine night-work and night-overtime premiums under Article 98 and the active company policy. This skill does not estimate night overtime to avoid applying an incorrect combined rate. Use the existing payroll/overtime workflow and verify the shift rules.')};
  const base=amountAfter(q,'luong lam can cu|luong tinh ot|luong co ban|salary basis')||amountFrom(q);
  const hm=q.match(/(\d+(?:[.,]\d+)?)\s*(?:gio|h|hours?)\b/),hours=hm?Number(hm[1].replace(',','.')):null;
  if(!base||!hours||hours<=0||hours>300)return {text:tx('Nhập tiền lương làm căn cứ tính OT và số giờ. Ví dụ: “OT 4 giờ ngày thường trên lương làm căn cứ 20.000.000 đồng”.','Enter the overtime wage basis and number of hours. Example: “4 weekday overtime hours on a 20,000,000 VND wage basis”.')};
  const day=dateFor(q),workDays=Number((rule('standard_work_days',day)||{}).value)||22,workHours=Number((rule('standard_work_hours',day)||{}).value)||8;
  const holiday=/(ngay le|tet|holiday)/.test(q),weekly=/(nghi hang tuan|chu nhat|weekend|weekly rest)/.test(q);
  const key=holiday?'ot_holiday_multiplier':weekly?'ot_weekly_rest_multiplier':'ot_weekday_multiplier';
  const min=holiday?3:weekly?2:1.5,configured=rule(key,day),multiplier=Math.max(min,configured?Number(configured.value):min);
  const hourly=base/workDays/workHours,pay=hourly*hours*multiplier;
  return {text:tx('Ước tính OT ban ngày theo mức tối thiểu Điều 98 Bộ luật Lao động và tham số HR Portal. Giả định số ngày/giờ công chuẩn theo cấu hình; tiền lương đầu vào phải là căn cứ tính OT hợp lệ của trường hợp cụ thể.','Daytime overtime estimate using the minimum multiplier in Article 98 of the Labour Code and HR Portal parameters. Standard workdays/hours follow the configuration; the input wage must be the legally correct overtime wage basis for this case.'),rows:[
   ['Kỳ áp dụng',day],['Loại ngày',holiday?'Ngày lễ/Tết':weekly?'Ngày nghỉ hằng tuần':'Ngày làm việc bình thường'],
   ['Lương làm căn cứ',money(base)],['Ngày công chuẩn',workDays],['Giờ bình thường/ngày',workHours],
   ['Đơn giá giờ',money(hourly)],['Giờ OT',hours],['Hệ số áp dụng',multiplier+'x'],['Tiền OT ước tính',money(pay)]
  ],buttons:[{label:tx('Mở bảng lương','Open payroll'),run:()=>{if(typeof window.go==='function')window.go('pay')}}]};
 }
});
A.registerSkill({
 id:'bhxh-registration-deadline',n:['Mốc 30 ngày báo tăng BHXH','BHXH registration deadline'],d:['Ước tính mốc 30 ngày từ ngày người lao động thuộc diện tham gia BHXH bắt buộc','Estimate the 30-day employer filing window from the worker eligibility date'],role:'hr',ex:['Tính mốc 30 ngày báo tăng BHXH từ ngày 10/03/2027'],m:q=>/(30 ngay|30 days|han bao tang|bao tang bhxh|nop ho so tham gia bhxh|dang ky bhxh).{0,40}(tu ngay|ngay|tu|from|eligible)|(bhxh|bao hiem xa hoi).{0,35}(30 ngay|han bao tang)/.test(q),
 run:q=>{
  const m=q.match(/(?:tu ngay|ngay thuoc doi tuong tu|ngay bat dau|from|eligible from)\s*(\d{1,2})[\/-](\d{1,2})[\/-](20\d{2})/)||q.match(/(?:tu ngay|ngay thuoc doi tuong tu|ngay bat dau|from|eligible from)\s*(20\d{2})-(\d{1,2})-(\d{1,2})/);
  if(!m)return {text:tx('Bạn nhập ngày người lao động bắt đầu thuộc diện BHXH bắt buộc. Ví dụ: “Tính mốc 30 ngày báo tăng BHXH từ ngày 10/03/2027”.','Enter the date the worker becomes subject to compulsory social insurance. Example: “Calculate the 30-day filing window from 10/03/2027”.')};
  const iso=m[1].length===4?m[1]+'-'+String(m[2]).padStart(2,'0')+'-'+String(m[3]).padStart(2,'0'):m[3]+'-'+String(m[2]).padStart(2,'0')+'-'+String(m[1]).padStart(2,'0');
  const d=new Date(iso+'T12:00:00');if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==iso)return {text:tx('Ngày nhập không hợp lệ.','The supplied date is invalid.')};
  const target=new Date(d);target.setDate(target.getDate()+30);
  const fmt=x=>x.toLocaleDateString('vi-VN',{day:'2-digit',month:'2-digit',year:'numeric'});
  const effective=iso>='2027-03-01';
  return {text:tx('Mốc tham chiếu để HR theo dõi hồ sơ đăng ký BHXH bắt buộc. Cách tính ngày cuối cùng cần đối chiếu quy tắc tính thời hạn và hướng dẫn của cơ quan BHXH; đây không phải thông báo pháp lý tự động.','Reference date for tracking compulsory social-insurance registration. Confirm the statutory deadline-counting rule and social-insurance authority guidance; this is not an automated legal notice.'),rows:[
   ['Ngày bắt đầu thuộc diện',fmt(d)],['Mốc + 30 ngày lịch',fmt(target)],['Căn cứ cập nhật',effective?'Luật 53/2026/QH16 (hiệu lực 01/03/2027)':'Luật BHXH và văn bản đang có hiệu lực tại ngày bắt đầu'],
   ['Hồ sơ cần kiểm tra','Tờ khai/đăng ký tham gia, thông tin định danh và dữ liệu quan hệ lao động']
  ],buttons:[{label:tx('Tra cứu Luật 53/2026/QH16','Search Law 53/2026'),run:()=>A.ask(tx('Tra cứu Luật 53/2026/QH16 Điều 28 hồ sơ đăng ký BHXH trong 30 ngày','Search Law 53/2026/QH16 Article 28 30-day employer registration'))}]};
 }
});
A.registerSkill({
 id:'hr-2027-readiness',n:['Checklist chuẩn bị HR 2027','HR 2027 readiness checklist'],d:['Danh sách việc HR cần rà soát theo các thay đổi có hiệu lực năm 2027','HR action list for statutory changes taking effect in 2027'],role:'hr',ex:['Lập checklist HR cần chuẩn bị cho năm 2027'],m:q=>/(checklist|ke hoach|chuan bi|can lam gi|readiness|action list).{0,35}(hr |nhan su )?2027|2027.{0,30}(hr|nhan su|checklist|ke hoach)/.test(q),
 run:()=>({text:tx('Checklist chuẩn bị theo các văn bản đã lưu. Các mục là gợi ý công việc; HR cần đối chiếu toàn văn, hướng dẫn địa phương và quy chế đơn vị trước khi ban hành.','Preparation checklist based on the saved legal records. These are work prompts; HR should verify full texts, local guidance and company policies before issuing changes.'),items:[
  {text:'01/01/2027 · Lương tối thiểu: rà soát vùng từng cơ sở, mức lương tháng/giờ, HĐLĐ, phụ lục, thỏa ước và quy chế lương.'},
  {text:'01/03/2027 · Lịch nghỉ: thêm ngày 27/07 và 24/11 vào lịch nghỉ, chấm công, ca trực, quy tắc làm việc ngày lễ và bảng lương.'},
  {text:'01/03/2027 · BHXH: cập nhật checklist hồ sơ đăng ký trong 30 ngày, quy trình sổ BHXH điện tử và luồng giải trình hồ sơ chế độ nộp trễ.'},
  {text:'01/03/2027 · Nội quy lao động: kiểm tra thẩm quyền/đầu mối đăng ký nội quy theo phân cấp mới; cập nhật biểu mẫu và quy trình cho thuê lại lao động nếu đơn vị có sử dụng.'},
  {text:'01/03/2027 · BHYT & nhân lực y tế: rà soát Luật 54/2026/QH16, văn bản hợp nhất 212/2026/VBHN-LQ-VPQH về BHYT và 214/2026/VBHN-LQ-VPQH về khám bệnh, chữa bệnh; kiểm tra hồ sơ chuyên môn/hành nghề theo đúng điều khoản và ngày áp dụng.'},
  {text:'22/12/2026 · Khiếu nại lao động/ATVSLĐ: cập nhật đầu mối tiếp nhận, phân loại, lưu chứng cứ và theo dõi thời hạn theo Nghị định 451/2026/NĐ-CP sau khi rà soát toàn văn; theo dõi kế hoạch triển khai Luật 54 tại Quyết định 2565/QĐ-TTg.'},
  {text:'01/03/2027 · ATVSLĐ: rà soát Luật 57/2026/QH16 và cập nhật nội dung liên quan sau khi đối chiếu toàn văn và văn bản hướng dẫn.'},
  {text:'Thuế TNCN 2027: tách thu nhập lương/tiền công khỏi thu nhập kinh doanh; Luật 33/2026/QH16 sửa Điều 5 và Điều 7 về cá nhân kinh doanh, không tự động áp dụng vào công thức khấu trừ lương. Đối chiếu VBHN 192/2026 và hướng dẫn.'},
  {text:'Thuế suất/giảm trừ lương: kiểm tra Điều 8–10 VBHN 192/2026/VBHN-LQ-VPQH và tham số đúng kỳ trước khi chốt; không dùng một bộ công thức cho mọi loại thu nhập.'}
 ],buttons:[{label:tx('Mở thư viện pháp luật','Open legal library'),run:()=>{if(typeof window.go==='function')window.go('law')}}]})
});
A.registerSkill({
 id:'holiday-2027-preview',n:['Ngày nghỉ mới năm 2027','New statutory holidays 2027'],d:['Tra cứu hai ngày nghỉ được bổ sung từ 01/03/2027 và tác động tới lịch HR','Review two additional statutory holidays effective 01/03/2027 and HR calendar impact'],ex:['Năm 2027 có ngày nghỉ lễ mới nào?'],m:q=>/(nghi le|ngay nghi|holiday|ngay le).{0,35}(2027|moi|27\/07|24\/11)|(2027).{0,35}(nghi le|ngay nghi|holiday)/.test(q),
 run:()=>{
  const dates=[['2027-07-27','Ngày Tổ quốc tri ân và Ngày Thương binh, liệt sĩ'],['2027-11-24','Ngày Văn hóa Việt Nam']];
  const days=['Chủ nhật','Thứ hai','Thứ ba','Thứ tư','Thứ năm','Thứ sáu','Thứ bảy'];
  return {text:tx('Hai ngày nghỉ lễ được bổ sung theo sửa đổi Bộ luật Lao động tại Luật 52/2026/QH16, có hiệu lực từ 01/03/2027. Hãy cấu hình lịch nghỉ và kiểm tra cách tính lương nếu làm việc vào ngày lễ.','Two additional statutory holidays under the Labour Code amendments in Law 52/2026/QH16, effective 01/03/2027. Configure the holiday calendar and verify statutory pay rules if work is performed on those dates.'),rows:dates.map(([iso,name])=>{const d=new Date(iso+'T12:00:00');return [name,fmtDate(d)+' · '+days[d.getDay()]]}),buttons:[{label:tx('Tra cứu Luật 52/2026/QH16','Search Law 52/2026'),run:()=>A.ask(tx('Tra cứu Luật 52/2026/QH16 Điều 112 ngày nghỉ lễ 27/07 và 24/11','Search Law 52/2026/QH16 Article 112 holidays 27 July and 24 November'))}]};
 }
});
function fmtDate(d){return d.toLocaleDateString('vi-VN',{day:'2-digit',month:'2-digit',year:'numeric'})}
/* 2027 official legal package. Import is HR-only and requires an explicit click.
   Source URLs point to the Government legal portal; no production schema changes. */
const LEGAL_2027_DOCS=[
 {doc_no:'399/2026/NĐ-CP',title:'Nghị định 399/2026/NĐ-CP – mức lương tối thiểu từ 01/01/2027',doc_type:'Nghị định',issuer:'Chính phủ',issued_date:'2026-11-02',url:'https://vanban.chinhphu.vn/?docid=220166&pageid=27160',tags:'lương tối thiểu 2027; vùng I; vùng II; vùng III; vùng IV; lương giờ; địa bàn áp dụng',group_key:'luong,ld',effective_from:'2027-01-01',summary:'Từ 01/01/2027: Vùng I 5.700.000 đồng/tháng và 27.400 đồng/giờ; Vùng II 5.080.000 và 24.400; Vùng III 4.450.000 và 21.400; Vùng IV 4.040.000 và 19.400. Nghị định 293/2025/NĐ-CP hết hiệu lực cùng ngày.',hr_impact:'Rà soát địa bàn hoạt động của từng cơ sở/chi nhánh, lương theo tháng/giờ, hợp đồng, thỏa ước và quy chế. Không cắt giảm chế độ có lợi hơn đã thỏa thuận hợp pháp.',content:'Điều 3 khoản 1: lương tối thiểu tháng/giờ: Vùng I 5.700.000/27.400; Vùng II 5.080.000/24.400; Vùng III 4.450.000/21.400; Vùng IV 4.040.000/19.400 đồng. Điều 3 khoản 3: cơ sở/chi nhánh áp dụng theo địa bàn; khu/cụm hoạt động trên nhiều vùng có thể áp dụng vùng cao nhất theo điều kiện quy định. Điều 4: mức tối thiểu tháng/giờ áp dụng theo hình thức trả lương. Điều 5 khoản 1–3: hiệu lực 01/01/2027; thay thế NĐ 293/2025; rà soát HĐLĐ, thỏa ước và quy chế; không xóa/cắt chế độ OT, làm đêm và quyền lợi hợp pháp có lợi hơn.'},
 {doc_no:'52/2026/QH16',title:'Luật 52/2026/QH16 – sửa đổi Bộ luật Lao động và Luật Việc làm cùng một số luật liên quan',doc_type:'Luật',issuer:'Quốc hội',issued_date:'2026-11-21',url:'https://vanban.chinhphu.vn/?classid=1&docid=220665&orggroupid=1&pageid=27160',tags:'Bộ luật Lao động 2027; cho thuê lại lao động; ngày nghỉ; 27/07; 24/11; đăng ký nội quy lao động; dịch vụ việc làm',group_key:'ld,bhtn,nn,qc',effective_from:'2027-03-01',summary:'Có hiệu lực 01/03/2027. Sửa đổi một số điều của Bộ luật Lao động, Luật Lưu trữ, Luật Bình đẳng giới, Luật Hoạt động chữ thập đỏ và Luật Việc làm. HR cần rà soát cho thuê lại lao động, lịch nghỉ và thẩm quyền/đầu mối đăng ký nội quy lao động.',hr_impact:'Cập nhật lịch nghỉ từ 2027; rà soát hoạt động cho thuê lại lao động và thông báo nghĩa vụ; cập nhật quy trình đăng ký nội quy lao động theo phân cấp mới; rà soát các thủ tục việc làm liên quan.',content:'Luật có hiệu lực 01/03/2027. Điều 1: sửa đổi Bộ luật Lao động. Nội dung đã đối chiếu trên bản ký: quy định hoạt động cho thuê lại lao động chỉ do doanh nghiệp đủ điều kiện, đã thông báo với cơ quan nhà nước có thẩm quyền và đối với một số công việc nhất định; bổ sung trách nhiệm/thông báo trong quan hệ cho thuê lại lao động. Điều 1 bổ sung ngày nghỉ 27/07 (Ngày Tổ quốc tri ân và Ngày Thương binh, liệt sĩ) và 24/11 (Ngày Văn hóa Việt Nam) vào Điều 112; đồng thời sửa quy định về đăng ký nội quy lao động để có thể ủy quyền cấp xã trong trường hợp luật quy định. Các phần sửa đổi Luật Việc làm và luật khác cần mở bản gốc để đối chiếu theo nghiệp vụ.'},
 {doc_no:'53/2026/QH16',title:'Luật 53/2026/QH16 – sửa đổi, bổ sung Luật Bảo hiểm xã hội',doc_type:'Luật',issuer:'Quốc hội',issued_date:'2026-11-21',url:'https://vanban.chinhphu.vn/?docid=220666&pageid=27160',tags:'Luật BHXH 2027; đăng ký BHXH 30 ngày; sổ BHXH điện tử; hồ sơ chế độ; giải trình hồ sơ trễ hạn',group_key:'bhxh,bhtn,bhyt',effective_from:'2027-03-01',summary:'Có hiệu lực 01/03/2027. Sửa đổi Luật BHXH: hồ sơ đăng ký BHXH bắt buộc của người sử dụng lao động nộp trong 30 ngày kể từ khi NLĐ thuộc diện tham gia; sổ BHXH điện tử là mặc định; hồ sơ hưởng chế độ nộp trễ phải kèm văn bản giải trình.',hr_impact:'Đưa hạn 30 ngày vào checklist tiếp nhận nhân sự và báo tăng BHXH; cập nhật SOP lưu/tra cứu sổ BHXH điện tử; theo dõi hạn nộp hồ sơ chế độ và lưu văn bản giải trình khi nộp trễ.',content:'Luật có hiệu lực 01/03/2027. Điều 1 sửa Điều 11: người nộp hồ sơ giải quyết chế độ BHXH quá hạn phải giải trình bằng văn bản; nếu việc nộp/giải quyết trễ gây thiệt hại quyền lợi hợp pháp thì trách nhiệm bồi thường thực hiện theo pháp luật, trừ lỗi của người thụ hưởng. Điều 1 sửa Điều 18 về trách nhiệm giải quyết đúng hạn; sửa khoản 2 Điều 25: sổ BHXH được cấp bằng bản điện tử, bản giấy cấp khi người tham gia yêu cầu và có giá trị pháp lý như bản điện tử. Điều 1 sửa Điều 28: người sử dụng lao động kê khai và nộp hồ sơ tham gia BHXH bắt buộc trong 30 ngày kể từ ngày NLĐ thuộc đối tượng tham gia; trường hợp tự kê khai cũng áp dụng thời hạn theo luật.'},
 {doc_no:'54/2026/QH16',title:'Luật 54/2026/QH16 – sửa đổi các luật về y tế, bao gồm Luật Bảo hiểm y tế',doc_type:'Luật',issuer:'Quốc hội',issued_date:'2026-11-21',url:'https://vanban.chinhphu.vn/?classid=1&docid=220667&pageid=27160&typegroupid=3',tags:'BHYT; bảo hiểm y tế; khám bệnh chữa bệnh; dược; nhân lực y tế; 2027',group_key:'bhyt,kcb,duoc,yt',effective_from:'2027-03-01',summary:'Luật sửa đổi, bổ sung một số điều của Luật Trẻ em, Luật Người khuyết tật, Luật Khám bệnh, chữa bệnh, Luật Dược, Luật Người cao tuổi và Luật Bảo hiểm y tế. Ban hành ngày 21/11/2026, hiệu lực 01/03/2027.',hr_impact:'Đối với cơ sở y tế, rà soát các nội dung liên quan BHYT, điều kiện chuyên môn và quy trình phối hợp chuyên môn sau khi đọc đúng điều khoản sửa đổi; không suy ra thay đổi về quyền lợi hoặc mức đóng chỉ từ tên luật.'},
 {doc_no:'212/2026/VBHN-LQ-VPQH',title:'Văn bản hợp nhất 212/2026/VBHN-LQ-VPQH – Luật Bảo hiểm y tế',doc_type:'Văn bản hợp nhất',issuer:'Văn phòng Quốc hội',issued_date:'2026-12-23',url:'https://vanban.chinhphu.vn/?docid=220827&pageid=27160',tags:'BHYT; bảo hiểm y tế; văn bản hợp nhất; 2026; 2027; cơ sở khám chữa bệnh',group_key:'bhyt,yt',effective_from:'',summary:'Văn bản hợp nhất Luật Bảo hiểm y tế do Văn phòng Quốc hội công bố ngày 23/12/2026. Đây là bản hợp nhất để tra cứu; khi xác định ngày áp dụng phải kiểm tra điều khoản hiệu lực của từng nội dung sửa đổi.',hr_impact:'Dùng làm điểm tra cứu tập trung cho nghiệp vụ BHYT tại cơ sở khám chữa bệnh; HR/Payroll cần đối chiếu điều khoản sửa đổi, đối tượng và hướng dẫn thực hiện trước khi cập nhật quy trình hoặc mức đóng.'},
 {doc_no:'214/2026/VBHN-LQ-VPQH',title:'Văn bản hợp nhất 214/2026/VBHN-LQ-VPQH – Luật Khám bệnh, chữa bệnh',doc_type:'Văn bản hợp nhất',issuer:'Văn phòng Quốc hội',issued_date:'2026-12-23',url:'https://vanban.chinhphu.vn/?classid=0&docid=220829&pageid=27160',tags:'khám bệnh chữa bệnh; nhân lực y tế; giấy phép hành nghề; đăng ký hành nghề; văn bản hợp nhất',group_key:'kcb,yt,ld',effective_from:'',summary:'Văn bản hợp nhất Luật Khám bệnh, chữa bệnh do Văn phòng Quốc hội công bố ngày 23/12/2026. Văn bản hợp nhất phục vụ tra cứu, không tự tạo một ngày hiệu lực mới cho các quy định được hợp nhất.',hr_impact:'Hỗ trợ HR cơ sở y tế rà soát hồ sơ hành nghề, chức danh chuyên môn, đăng ký hành nghề và yêu cầu nhân sự; phải kiểm tra điều khoản và văn bản hướng dẫn đúng thời điểm áp dụng.'},
 {doc_no:'2565/QĐ-TTg',title:'Quyết định 2565/QĐ-TTg – kế hoạch thi hành Luật 54/2026/QH16',doc_type:'Quyết định',issuer:'Thủ tướng Chính phủ',issued_date:'2026-12-22',url:'https://vanban.chinhphu.vn/?classid=0&docid=220796&pageid=27160',tags:'kế hoạch thi hành; Luật 54/2026/QH16; BHYT; khám bệnh chữa bệnh; dược; 2027',group_key:'bhyt,kcb,duoc,yt,qc',effective_from:'2026-12-22',summary:'Ban hành kế hoạch triển khai thi hành Luật 54/2026/QH16, liên quan các sửa đổi về y tế và bảo hiểm y tế; ban hành ngày 22/12/2026.',hr_impact:'Theo dõi nhiệm vụ và văn bản hướng dẫn triển khai Luật 54/2026/QH16; phân công đầu mối HR phối hợp phòng BHYT, chuyên môn, pháp chế và tổ chức cán bộ.'},
 {doc_no:'451/2026/NĐ-CP',title:'Nghị định 451/2026/NĐ-CP – giải quyết khiếu nại trong lĩnh vực lao động và an toàn, vệ sinh lao động',doc_type:'Nghị định',issuer:'Chính phủ',issued_date:'2026-12-22',url:'https://vanban.chinhphu.vn/?classid=1&docid=220795&pageid=27160',tags:'khiếu nại lao động; khiếu nại; an toàn vệ sinh lao động; ATVSLĐ; người lao động; 2026',group_key:'ld,atvs,ldnn',effective_from:'2026-12-22',summary:'Quy định việc giải quyết khiếu nại trong lĩnh vực lao động, an toàn, vệ sinh lao động và người lao động Việt Nam đi làm việc ở nước ngoài theo hợp đồng. Ban hành và có hiệu lực ngày 22/12/2026.',hr_impact:'Rà soát quy trình tiếp nhận, phân loại, bảo toàn chứng cứ, theo dõi thời hạn và phối hợp giải quyết khiếu nại; cần đọc toàn văn để xác định đúng thẩm quyền, trình tự và thời hạn theo từng trường hợp.'},
 {doc_no:'192/2026/VBHN-LQ-VPQH',title:'Văn bản hợp nhất 192/2026/VBHN-LQ-VPQH – Luật Thuế thu nhập cá nhân',doc_type:'Văn bản hợp nhất',issuer:'Văn phòng Quốc hội',issued_date:'2026-12-21',url:'https://vanban.chinhphu.vn/?classid=0&docid=220788&pageid=27160',tags:'PIT; TNCN; biểu thuế 5 bậc; giảm trừ gia cảnh; năm 2027; Luật 109/2025; Luật 09/2026; Luật 33/2026',group_key:'tncn,luong',effective_from:'2026-07-01',summary:'Hợp nhất Luật Thuế TNCN 109/2025/QH15, đã được sửa đổi bởi Luật 09/2026/QH16 và Luật 33/2026/QH16. Luật 33/2026 có hiệu lực từ 01/01/2027; một số khoản áp dụng từ kỳ tính thuế năm 2027.',hr_impact:'Kiểm tra cấu hình kỳ tính thuế, bậc thuế, giảm trừ gia cảnh, bảo hiểm được trừ và các sửa đổi có mốc áp dụng năm 2027 trước khi chốt payroll/khấu trừ.',content:'Phần mở đầu văn bản xác định Luật 109/2025/QH15 hiệu lực 01/07/2026; Luật 09/2026/QH16 hiệu lực 24/04/2026; Luật 33/2026/QH16 hiệu lực 01/01/2027. Điều 8 khoản 2: thu nhập tính thuế từ tiền lương, tiền công trừ các khoản bảo hiểm bắt buộc và các khoản giảm trừ theo Điều 10, Điều 11. Điều 9: biểu thuế lũy tiến tháng gồm 5 bậc: đến 10 triệu 5%; trên 10–30 triệu 10%; trên 30–60 triệu 20%; trên 60–100 triệu 30%; trên 100 triệu 35%. Điều 10: giảm trừ bản thân 15,5 triệu đồng/tháng; mỗi người phụ thuộc 6,2 triệu đồng/tháng. Phải xác định đúng kỳ tính thuế và các điều khoản có thời điểm áp dụng riêng.'},
 {doc_no:'33/2026/QH16 (Luật sửa đổi thuế)',title:'Luật 33/2026/QH16 – sửa đổi Luật Thuế TNCN (nguồn giới thiệu của Bộ Tài chính)',doc_type:'Luật',issuer:'Quốc hội',issued_date:'2026-11-20',url:'https://congbao.chinhphu.vn/van-ban/luat-so-33-2026-qh16-472129/72241.htm',tags:'thuế TNCN; Luật 33/2026/QH16; Điều 3 Luật 33; Điều 5 khoản 5a; Điều 7 khoản 3; khoản 5; cá nhân kinh doanh; suất ăn bệnh viện; kỳ tính thuế 2027',group_key:'tncn',effective_from:'2027-01-01',summary:'Luật được thông qua ngày 20/11/2026, hiệu lực 01/01/2027. Điều 3 sửa Luật TNCN: bổ sung miễn thuế cho cá nhân cư trú có thu nhập kinh doanh cung cấp suất ăn cho cơ sở giáo dục/cơ sở khám chữa bệnh; sửa cách lựa chọn phương pháp tính thuế của cá nhân kinh doanh có doanh thu đến 10 tỷ đồng. Khoản sửa đổi về lựa chọn phương pháp áp dụng từ kỳ tính thuế 2027.',hr_impact:'Phân biệt thu nhập từ kinh doanh với tiền lương/tiền công khi tư vấn và cấu hình thuế. Không áp dụng quy tắc doanh thu/cá nhân kinh doanh vào phép tính khấu trừ lương. Đơn vị y tế chỉ cần rà soát điều kiện nếu có hoạt động cung cấp suất ăn bởi cá nhân kinh doanh cư trú; phải kiểm tra hướng dẫn chi tiết và hồ sơ chứng minh.',content:'Điều 5 Luật Thuế TNCN – khoản 5a (được bổ sung bởi Điều 3 Luật 33/2026/QH16): miễn thuế TNCN của cá nhân cư trú đối với thu nhập từ kinh doanh cung cấp suất ăn cho cơ sở giáo dục, giáo dục nghề nghiệp, giáo dục đại học hoặc cơ sở khám bệnh, chữa bệnh theo pháp luật chuyên ngành. Điều 7 Luật Thuế TNCN – khoản 3 và khoản 5 (được sửa đổi bởi Điều 3 Luật 33/2026/QH16): cá nhân kinh doanh có doanh thu năm trên ngưỡng không phải nộp thuế đến 10 tỷ đồng được lựa chọn tính thuế theo thu nhập tính thuế hoặc theo tỷ lệ trên doanh thu tính thuế; Chính phủ được giao điều chỉnh ngưỡng doanh thu và thời gian áp dụng ổn định. Điều 4 Luật 33/2026/QH16: Luật có hiệu lực từ 01/01/2027; khoản 2 Điều 3 áp dụng từ kỳ tính thuế năm 2027. Phạm vi HR tiền lương: phần sửa đổi TNCN tại Điều 3 Luật 33 hướng vào thu nhập kinh doanh, không phải sửa công thức thu nhập từ tiền lương/tiền công tại Điều 8, biểu thuế lương tại Điều 9 hoặc giảm trừ gia cảnh tại Điều 10 của Luật TNCN hợp nhất 192/2026/VBHN-LQ-VPQH. Đây là bản tóm lược từ bài giới thiệu chính thức của Bộ Tài chính trên Cổng Chính sách Chính phủ; mở nguồn để đối chiếu văn bản gốc và hướng dẫn thi hành.'},
 {doc_no:'43/2026/QH16',title:'Nghị quyết 43/2026/QH16 – giảm 30% thuế TNCN từ kinh doanh và thuế TNDN',doc_type:'Nghị quyết',issuer:'Quốc hội',issued_date:'2026-08-24',url:'https://vanban.chinhphu.vn/?docid=219330&pageid=27160',tags:'TNCN kinh doanh; giảm 30% thuế; cá nhân cư trú; doanh thu không quá 10 tỷ; thuế TNDN; kỳ tính thuế 2026 2027',group_key:'tncn,tndn',effective_from:'2026-08-24',summary:'Điều 1 khoản 1: giảm 30% số thuế TNCN phải nộp của kỳ tính thuế 2026 và 2027 từ thu nhập kinh doanh của cá nhân cư trú có doanh thu năm không quá 10 tỷ đồng. Điều 1 khoản 2: giảm 30% số thuế TNDN phải nộp năm 2026 và 2027 cho doanh nghiệp/tổ chức đủ điều kiện có doanh thu năm không quá 10 tỷ đồng, có ngoại lệ đối với doanh nghiệp hình thành do chia/tách sau ngày Nghị quyết có hiệu lực mà tổng doanh thu vượt ngưỡng. Điều 2: hiệu lực 24/08/2026, áp dụng cho kỳ tính thuế 2026 và 2027; Chính phủ quy định chi tiết.',hr_impact:'Không áp dụng ưu đãi TNCN từ thu nhập kinh doanh vào lương nhân viên. Đơn vị chỉ liên quan nếu có nghiệp vụ khấu trừ/kê khai/nộp thay cho cá nhân kinh doanh hoặc cần phối hợp hồ sơ thuế TNDN của đơn vị. Đọc Nghị định 398/2026/NĐ-CP để xử lý thủ tục và điều kiện chi tiết.',content:'Điều 1 khoản 1: giảm 30% số thuế TNCN phải nộp của kỳ tính thuế năm 2026 và 2027 đối với thu nhập từ kinh doanh của cá nhân cư trú có mức doanh thu hằng năm không quá 10 tỷ đồng. Điều 1 khoản 2: giảm 30% số thuế TNDN phải nộp năm 2026 và 2027 đối với thu nhập của doanh nghiệp, tổ chức thành lập theo pháp luật Việt Nam có mức doanh thu hằng năm không quá 10 tỷ đồng; loại trừ doanh nghiệp hình thành từ chia/tách sau ngày Nghị quyết có hiệu lực nếu tổng doanh thu vượt 10 tỷ đồng; số giảm TNDN được tính trên số thuế phải nộp sau ưu đãi khác. Điều 2 khoản 1: Nghị quyết có hiệu lực từ 24/08/2026, áp dụng cho kỳ tính thuế năm 2026 và 2027. Điều 2 khoản 2: Chính phủ quy định chi tiết. Nội dung ưu đãi PIT nêu tại khoản 1 Điều 1 dành cho thu nhập từ kinh doanh, không phải tiền lương/tiền công của người lao động.'},
 {doc_no:'398/2026/NĐ-CP',title:'Nghị định 398/2026/NĐ-CP – giảm 30% thuế TNCN từ kinh doanh và thuế TNDN theo Nghị quyết 43/2026/QH16',doc_type:'Nghị định',issuer:'Chính phủ',issued_date:'2026-10-29',url:'https://congbao.chinhphu.vn/van-ban/nghi-dinh-so-398-2026-nd-cp-470896.htm',tags:'TNCN cá nhân kinh doanh; giảm 30% thuế; doanh thu không quá 10 tỷ; Nghị quyết 43/2026/QH16; mẫu 01; mẫu 02; khấu trừ khai thay nộp thay',group_key:'tncn',effective_from:'2026-10-29',summary:'Điều 2: giảm 30% số thuế TNCN phải nộp của kỳ tính thuế 2026 và 2027 từ thu nhập kinh doanh đối với cá nhân cư trú có doanh thu năm không quá 10 tỷ đồng. Bao gồm hộ/cá nhân kinh doanh; tổ chức khấu trừ, khai thay, nộp thay cho cá nhân kinh doanh đủ điều kiện thực hiện theo mẫu 02. Không phải chính sách giảm 30% thuế trên lương tiền công của nhân viên.',hr_impact:'Tách riêng thu nhập kinh doanh của cá nhân cư trú với tiền lương/tiền công. HR/Payroll chỉ xử lý nhánh này khi đơn vị thực sự khấu trừ, khai thay, nộp thay thuế cho cá nhân kinh doanh và có căn cứ doanh thu đủ điều kiện; không giảm 30% PIT khấu trừ từ bảng lương nhân viên.',content:'Điều 1: Nghị định hướng dẫn giảm thuế TNCN và TNDN theo Nghị quyết 43/2026/QH16. Điều 2 khoản 1: giảm 30% số thuế TNCN phải nộp của kỳ tính thuế 2026 và 2027 từ thu nhập kinh doanh của cá nhân cư trú có doanh thu năm không quá 10 tỷ đồng; đối tượng gồm cá nhân cư trú có hoạt động sản xuất, kinh doanh, hộ kinh doanh và người được ủy quyền đại diện hộ kinh doanh. Điều 2 khoản 2: số giảm tính trên thuế phải nộp phát sinh từ toàn bộ thu nhập hoạt động sản xuất, kinh doanh của cá nhân kinh doanh. Điều 2 khoản 4 điểm b: tổ chức, cá nhân khấu trừ, khai thay, nộp thay thuế TNCN cho cá nhân kinh doanh đủ điều kiện giảm 30% số thuế phải khấu trừ/khai thay/nộp thay và kê khai theo Mẫu 02; đây là nghĩa vụ thay cho cá nhân kinh doanh, không phải khấu trừ tiền lương nhân viên. Điều 2 khoản 4 điểm c: nếu tổng doanh thu thực tế trong năm vượt 10 tỷ đồng thì không được giảm, phải kê khai điều chỉnh và nộp bổ sung theo quy định. Điều 4: có hiệu lực từ 29/10/2026 và áp dụng cho kỳ tính thuế 2026, 2027.'},
 {doc_no:'158/2025/NĐ-CP',title:'Nghị định 158/2025/NĐ-CP – hướng dẫn BHXH bắt buộc',doc_type:'Nghị định',issuer:'Chính phủ',issued_date:'2025-06-25',url:'https://vanban.chinhphu.vn/?classid=0&docid=214189&pageid=27160',tags:'BHXH bắt buộc; đối tượng; tiền lương đóng; chế độ; hồ sơ',group_key:'bhxh',effective_from:'2025-07-01',summary:'Quy định chi tiết và hướng dẫn thi hành một số điều của Luật BHXH về BHXH bắt buộc.',hr_impact:'Đối chiếu nhóm đối tượng, căn cứ đóng, hồ sơ và quy trình tham gia BHXH bắt buộc. Bản ghi hiện là metadata/tóm tắt; mở nguồn để tra điều khoản cụ thể.'},
 {doc_no:'188/2025/NĐ-CP',title:'Nghị định 188/2025/NĐ-CP – hướng dẫn Luật Bảo hiểm y tế',doc_type:'Nghị định',issuer:'Chính phủ',issued_date:'2025-07-01',url:'https://vanban.chinhphu.vn/?classid=1&docid=214515&pageid=27160&typegroupid=4',tags:'BHYT; đối tượng; mức đóng; thẻ BHYT; quyền lợi',group_key:'bhyt',effective_from:'2025-08-15',summary:'Quy định chi tiết và hướng dẫn thi hành một số điều của Luật Bảo hiểm y tế.',hr_impact:'Rà soát đối tượng tham gia, mức đóng, thời điểm báo tăng/giảm, cấp thẻ và quyền lợi. Mở nguồn chính thức để tra nội dung điều khoản.'},
 {doc_no:'374/2025/NĐ-CP',title:'Nghị định 374/2025/NĐ-CP – hướng dẫn bảo hiểm thất nghiệp',doc_type:'Nghị định',issuer:'Chính phủ',issued_date:'2025-12-31',url:'https://vanban.chinhphu.vn/?docid=216493&pageid=27160&typegroupid=4',tags:'BHTN; đối tượng; đóng; hưởng; hồ sơ trợ cấp thất nghiệp',group_key:'bhtn',effective_from:'2026-01-01',summary:'Quy định chi tiết một số điều của Luật Việc làm về bảo hiểm thất nghiệp.',hr_impact:'Rà soát quy trình tham gia, báo tăng/giảm, xác nhận quá trình đóng và hỗ trợ NLĐ hoàn thiện hồ sơ hưởng trợ cấp thất nghiệp.'},
 {doc_no:'283/2026/NĐ-CP',title:'Nghị định 283/2026/NĐ-CP – xử phạt lao động và BHXH',doc_type:'Nghị định',issuer:'Chính phủ',issued_date:'2026-07-15',url:'https://vanban.chinhphu.vn/?classid=1&docid=218871&pageid=27160',tags:'xử phạt hành chính; lao động; BHXH; đi làm việc ở nước ngoài; Nghị định 12/2022',group_key:'tt,ld,bhxh',effective_from:'2026-09-10',summary:'Quy định xử phạt vi phạm hành chính trong lĩnh vực lao động, BHXH và người lao động Việt Nam đi làm việc ở nước ngoài theo hợp đồng. Có hiệu lực 10/09/2026.',hr_impact:'Rà soát mức phạt và hành vi vi phạm theo nghị định mới; Nghị định 12/2022/NĐ-CP hết hiệu lực từ 10/09/2026 theo quy định thay thế.'},
 {doc_no:'356/2025/NĐ-CP',title:'Nghị định 356/2025/NĐ-CP – hướng dẫn Luật Bảo vệ dữ liệu cá nhân',doc_type:'Nghị định',issuer:'Chính phủ',issued_date:'2025-12-31',url:'https://vanban.chinhphu.vn/?docid=216387&pageid=27160&typegroupid=4',tags:'dữ liệu cá nhân; HR data; xử lý dữ liệu; bảo vệ dữ liệu; đánh giá tác động',group_key:'dl',effective_from:'2026-01-01',summary:'Quy định chi tiết một số điều và biện pháp thi hành Luật Bảo vệ dữ liệu cá nhân.',hr_impact:'Rà soát mục đích xử lý dữ liệu nhân sự, thông báo/đồng ý, phân quyền, lưu trữ, chuyển dữ liệu và hồ sơ đánh giá tác động theo quy định áp dụng.'},
 {doc_no:'219/2025/NĐ-CP',title:'Nghị định 219/2025/NĐ-CP – người lao động nước ngoài tại Việt Nam',doc_type:'Nghị định',issuer:'Chính phủ',issued_date:'2025-08-07',url:'https://vanban.chinhphu.vn/?docid=214840&pageid=27160',tags:'lao động nước ngoài; giấy phép lao động; miễn giấy phép; sử dụng lao động nước ngoài',group_key:'nn,ld',effective_from:'2025-08-07',summary:'Quy định về người lao động nước ngoài làm việc tại Việt Nam.',hr_impact:'Rà soát hồ sơ giải trình nhu cầu, giấy phép/miễn giấy phép, thời hạn, vị trí, báo cáo và thủ tục khi thay đổi/chấm dứt.'},
 {doc_no:'253/2026/NĐ-CP',title:'Nghị định 253/2026/NĐ-CP – hướng dẫn Luật Thuế thu nhập cá nhân',doc_type:'Nghị định',issuer:'Chính phủ',issued_date:'2026-06-30',url:'https://vanban.chinhphu.vn/?classid=0&docid=218684&pageid=27160',tags:'TNCN; thu nhập chịu thuế; miễn thuế; tiền lương tiền công; giảm trừ',group_key:'tncn',effective_from:'2026-07-01',summary:'Quy định chi tiết một số điều và biện pháp tổ chức, hướng dẫn thi hành Luật Thuế TNCN.',hr_impact:'Rà soát phân loại khoản chi chịu/không chịu thuế, các khoản miễn/giảm, khấu trừ và chứng từ theo hướng dẫn hiện hành.'},
 {doc_no:'87/2026/TT-BTC',title:'Thông tư 87/2026/TT-BTC – hướng dẫn thuế TNCN',doc_type:'Thông tư',issuer:'Bộ Tài chính',issued_date:'2026-06-30',url:'https://vanban.chinhphu.vn/?docid=218772&pageid=27160',tags:'TNCN; tiền lương; khấu trừ; chứng từ; giảm trừ',group_key:'tncn',effective_from:'2026-07-01',summary:'Quy định chi tiết một số điều của Luật Thuế TNCN và Nghị định 253/2026/NĐ-CP.',hr_impact:'Dùng để rà soát cách khấu trừ và chứng từ thuế tiền lương; mở nguồn để kiểm tra từng điều kiện và biểu mẫu.'},
 {doc_no:'110/2025/UBTVQH15',title:'Nghị quyết 110/2025/UBTVQH15 – giảm trừ gia cảnh TNCN',doc_type:'Nghị quyết',issuer:'Ủy ban Thường vụ Quốc hội',issued_date:'2025-10-17',url:'https://vanban.chinhphu.vn/?docid=215927&pageid=27160',tags:'giảm trừ gia cảnh; TNCN; 15,5 triệu; 6,2 triệu; người phụ thuộc',group_key:'tncn',effective_from:'2026-01-01',summary:'Điều chỉnh mức giảm trừ gia cảnh áp dụng từ 01/01/2026; mức hiện hành được thể hiện tại Điều 10 Luật TNCN hợp nhất 192/2026/VBHN-LQ-VPQH.',hr_impact:'Đối chiếu giảm trừ bản thân và người phụ thuộc theo kỳ tính thuế; chỉ tính một lần cho mỗi người phụ thuộc theo điều kiện pháp luật.'},
 {doc_no:'09/2026/QH16',title:'Luật 09/2026/QH16 – sửa đổi một số luật thuế, bao gồm Luật Thuế TNCN',doc_type:'Luật',issuer:'Quốc hội',issued_date:'2026-04-24',url:'https://vanban.chinhphu.vn/?docid=218095&pageid=27160',tags:'TNCN; thuế GTGT; thuế TNDN; thuế tiêu thụ đặc biệt; sửa đổi thuế',group_key:'tncn',effective_from:'2026-04-24',summary:'Luật sửa đổi, bổ sung một số điều của Luật Thuế TNCN, Luật Thuế GTGT, Luật Thuế TNDN và Luật Thuế tiêu thụ đặc biệt; có hiệu lực 24/04/2026.',hr_impact:'Dùng cùng văn bản hợp nhất 192/2026 để xác định các điều khoản đã được sửa đổi; không áp dụng độc lập bản cũ chưa hợp nhất.'},
 {doc_no:'57/2026/QH16',title:'Luật 57/2026/QH16 – sửa đổi Luật An toàn, vệ sinh lao động',doc_type:'Luật',issuer:'Quốc hội',issued_date:'2026-11-21',url:'https://vanban.chinhphu.vn/?classid=1&docid=220671&pageid=27160&typegroupid=3',tags:'an toàn vệ sinh lao động; ATVSLĐ; tai nạn lao động; bệnh nghề nghiệp',group_key:'atvs,ld',effective_from:'2027-03-01',summary:'Luật sửa đổi, bổ sung một số điều của Luật An toàn, vệ sinh lao động; có hiệu lực 01/03/2027.',hr_impact:'Đưa vào rà soát ATVSLĐ năm 2027; cần mở toàn văn để xác định điều khoản, biểu mẫu và trách nhiệm cụ thể trước khi cập nhật quy trình.'},
 {doc_no:'2559/QĐ-TTg',title:'Quyết định 2559/QĐ-TTg – kế hoạch thi hành Luật 52/2026/QH16',doc_type:'Quyết định',issuer:'Thủ tướng Chính phủ',issued_date:'2026-12-21',url:'https://vanban.chinhphu.vn/?docid=220758&pageid=27160',tags:'kế hoạch thi hành; Luật 52/2026/QH16; Bộ luật Lao động; Luật Việc làm',group_key:'ld,bhtn,qc',effective_from:'2026-12-21',summary:'Ban hành kế hoạch triển khai thi hành Luật 52/2026/QH16, văn bản có liên quan đến việc chuẩn bị thực thi các sửa đổi pháp luật lao động và việc làm.',hr_impact:'Theo dõi các nhiệm vụ hướng dẫn/triển khai và mốc chuẩn bị văn bản dưới luật trước ngày Luật 52/2026/QH16 có hiệu lực 01/03/2027.'}
];
const LEGAL_2027_RULES=[
 ['bhtn_cap_multiplier','Trần đóng BHTN = 20 × lương tối thiểu vùng',20,'lần','bhtn','2026-01-01','Luật Việc làm 74/2025/QH15'],
 ['bhtn_cap_multiplier','Trần đóng BHTN = 20 × lương tối thiểu vùng – 2027',20,'lần','bhtn','2027-01-01','Luật Việc làm 74/2025/QH15'],
 ['region_min_wage_1','Lương tối thiểu vùng I – 2027',5700000,'đ/tháng','luong','2027-01-01','NĐ 399/2026/NĐ-CP'],
 ['region_min_wage_2','Lương tối thiểu vùng II – 2027',5080000,'đ/tháng','luong','2027-01-01','NĐ 399/2026/NĐ-CP'],
 ['region_min_wage_3','Lương tối thiểu vùng III – 2027',4450000,'đ/tháng','luong','2027-01-01','NĐ 399/2026/NĐ-CP'],
 ['region_min_wage_4','Lương tối thiểu vùng IV – 2027',4040000,'đ/tháng','luong','2027-01-01','NĐ 399/2026/NĐ-CP']
];
A.registerSkill({
 id:'legal-2027-package',n:['Cập nhật bộ luật HR 2027','Update HR legal pack 2027'],d:['Nạp có kiểm soát các văn bản và mức lương tối thiểu 2027 đã đối chiếu nguồn Chính phủ','Import verified 2027 legal documents and minimum-wage parameters'],role:'hr',ex:['Cập nhật bộ dữ liệu pháp luật HR 2027'],m:q=>/(cap nhat|nap|them|import|update|load).{0,30}(luat|phap luat|van ban|du lieu).{0,20}2027|bo (du lieu )?(luat|phap luat) 2027/.test(q),
 run:()=>({text:tx('Gói cập nhật HR 2026–2027 gồm '+LEGAL_2027_DOCS.length+' văn bản pháp luật trọng tâm và '+LEGAL_2027_RULES.length+' tham số bảo hiểm/lương tối thiểu. Dữ liệu mới được thêm theo ngày hiệu lực; thông tin HR đã biên tập sẽ được giữ nguyên, chỉ điền những trường nguồn còn trống. Bấm xác nhận để nạp vào thư viện và payroll_rules.','The HR 2026–2027 update contains '+LEGAL_2027_DOCS.length+' core legal documents and '+LEGAL_2027_RULES.length+' insurance/minimum-wage parameters. Records are added by effective date; existing HR-edited fields are preserved and only blank source fields are filled. Confirm to import into the legal library and payroll_rules.'),rows:[['Văn bản trọng tâm',LEGAL_2027_DOCS.length],['Trích yếu/metadata đã chuẩn bị',LEGAL_2027_DOCS.length],['Tham số bảo hiểm/lương',LEGAL_2027_RULES.length],['Hiệu lực lương tối thiểu 2027','01/01/2027'],['Hiệu lực các luật sửa đổi 2027','01/03/2027']],buttons:[
  {label:tx('Xác nhận nạp dữ liệu 2027','Confirm 2027 import'),primary:true,run:async()=>{
   try{
    if(!window.HXD||typeof HXD.load!=='function'||typeof HXD.save!=='function')throw new Error('Kho dữ liệu pháp luật chưa sẵn sàng.');
    await HXD.load('law_docs',true);if(HXD.err.law_docs)throw new Error('Không tải được law_docs: '+HXD.err.law_docs);
    await HXD.load('payroll_rules',true);if(HXD.err.payroll_rules)throw new Error('Không tải được payroll_rules: '+HXD.err.payroll_rules);
    let docsAdded=0,docsUpdated=0,rulesAdded=0;
    const fillFields=['doc_type','issuer','issued_date','url','tags','group_key','effective_from','effective_to','summary','hr_impact','content'];
    for(const d of LEGAL_2027_DOCS){
     const hit=HXD.rows('law_docs').find(x=>String(x.doc_no||'').trim()===d.doc_no);
     if(!hit){await HXD.save('law_docs',d);docsAdded++;continue}
     const patch={id:hit.id};
     fillFields.forEach(k=>{if((hit[k]===null||hit[k]===undefined||hit[k]==='')&&d[k]!==null&&d[k]!==undefined&&d[k]!=='')patch[k]=d[k]});
     if(Object.keys(patch).length>1){await HXD.save('law_docs',patch);docsUpdated++}
    }
    for(const p of LEGAL_2027_RULES){if(HXD.rows('payroll_rules').some(x=>x.rule_key===p[0]&&x.effective_from===p[5]))continue;const saved=await HXD.save('payroll_rules',{rule_key:p[0],label:p[1],numeric_value:p[2],unit:p[3],group_key:p[4],effective_from:p[5],law_doc:p[6],active:true});if(Array.isArray(window.DB&&DB.payroll_rules)&&saved&&!DB.payroll_rules.some(x=>String(x.id)===String(saved.id)))DB.payroll_rules.push(saved);rulesAdded++}
    if(typeof window.draw==='function')window.draw();
    A.respond(tx('Đã thêm '+docsAdded+' văn bản, bổ sung '+docsUpdated+' văn bản đã có và nạp '+rulesAdded+' tham số. Nội dung HR đã nhập được giữ nguyên; kiểm tra phân vùng địa bàn và quy chế công ty trước khi áp dụng.','Added '+docsAdded+' documents, enriched '+docsUpdated+' existing records and imported '+rulesAdded+' parameters. HR-authored content was preserved; verify region mapping and company policies before applying.'));
   }catch(e){A.respond(tx('Không thể nạp dữ liệu 2027: ','Could not import the 2027 pack: ')+(e&&e.message||e))}
  }},
  {label:tx('Để sau','Later'),run:()=>{}}
 ]})
});
})();