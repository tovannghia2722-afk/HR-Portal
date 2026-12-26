'use strict';
/* Kiểm tra các câu hỏi mẫu vào đúng kỹ năng HR Agent (chạy bằng Node, giả lập DOM tối thiểu). */
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const root=path.join(__dirname,'..');
const node=()=>new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>'':k in t?t[k]:node(),set:(t,k,v)=>{t[k]=v;return true},apply:()=>node()});
const ctx={console,setTimeout,clearTimeout,setInterval:()=>0,URL,Blob,Intl,localStorage:{getItem:()=>null,setItem(){}},navigator:{},
  ME:{id:'u0',name:'Quản trị HR',role:'hr'},P:[{id:'u5',name:'Trần Minh An',dept:'Kế toán',status:'active'}],L:[],C:[],A:[],SL:[],AT:[],ADJ:[],RUN:[],DB:{},QUOTA:12,HOL:new Set(),HD:[],PM:'2026-12',LANG:'vi',MODE:'me',td:'2026-12-26',
  ROUTES:{},I18N:{vi:{},en:{}},V:{},MANAGER_ALLOWED:new Set(),CMD:[],
  hr:()=>true,isManager:()=>false,t:k=>k,iso:d=>d.toISOString().slice(0,10),dl:()=>[],go(){},draw(){},load:async()=>{},empIsActive:()=>true,
  document:{getElementById:()=>null,createElement:()=>node(),head:{appendChild(){}},body:{appendChild(){}},addEventListener(){},querySelector:()=>null,querySelectorAll:()=>[],activeElement:null}};
ctx.window=ctx;ctx.addEventListener=()=>{};
vm.createContext(ctx);
for(const f of ['hr-agent.js','hr-agent-legal.js','hr-law-kb.js','hr-agent-modules.js','hr-agent-advisor.js','hr-agent-accounting.js','hr-agent-insights.js'])
  vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),ctx,{filename:f});
const CASES=[
  ['xin nghỉ phép ngày 5/1','leave-new'],['số ngày phép còn lại','leave-balance'],['ai nghỉ hôm nay','off'],['duyệt đơn nghỉ','approve'],
  ['thông tin nhân viên Trần Minh An','adv-profile'],['rà soát rủi ro nhân sự','adv-audit'],['tư vấn chấm dứt hợp đồng','adv-advice'],['quy trình tuyển dụng','adv-flow'],
  ['soạn quyết định chấm dứt hợp đồng','adv-draft'],['bản tin hôm nay','adv-brief'],['thêm ngày lễ 2027','adv-holidays'],['chi phí nhân sự theo phòng ban','adv-cost'],
  ['ai đang giữ laptop','mod-assets'],['công việc quá hạn','mod-work'],['hôm nay có gì cần xử lý','mod-overview'],
  ['bút toán lương tháng này','acc-journal'],['tổng hợp phải nộp tháng này','acc-duty'],['lịch hạn nộp kế toán','acc-due'],['danh sách chi lương qua ngân hàng','acc-bank'],['phiếu lương của Trần Minh An','acc-slip'],
  ['trợ giúp','ins-menu'],['liên hệ khẩn cấp của Trần Minh An','adv-field'],['số điện thoại của Trần Minh An','adv-field'],['Trần Minh An lương bao nhiêu','adv-field'],['công ty có bao nhiêu nhân viên','adv-list'],['sinh nhật tháng này','adv-list'],['ai vào làm năm nay','adv-filter'],['nhân viên nào lương trên 15 triệu','adv-filter'],['so sánh hai nhân viên','adv-compare'],['ai chưa có hợp đồng','adv-filter'],['lịch sử công tác của Trần Minh An','adv-profile'],['hồ sơ nào còn thiếu thông tin','ins-quality'],['bảng phép năm toàn công ty','ins-leave'],['ai đi trễ nhiều nhất tháng này','ins-late'],['giao checklist nhận việc cho Trần Minh An','ins-assign'],['báo cáo nhân sự tháng này','ins-monthly']
];
const wrong=CASES.map(([q,want])=>{const hit=ctx.hxAgent.resolveSkill(q);return hit&&hit.id===want?null:`${q} → ${hit?hit.id:'không khớp'} (mong đợi ${want})`}).filter(Boolean);
assert.deepStrictEqual(wrong,[],'Định tuyến sai:\n'+wrong.join('\n'));
console.log(`Agent routing: ${CASES.length}/${CASES.length} OK`);
