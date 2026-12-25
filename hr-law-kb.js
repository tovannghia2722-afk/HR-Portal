/* Kho kiến thức luật HR 2026–2027, chạy tại chỗ (không API, không cần nạp PDF).
   Là câu trả lời tóm tắt có số hiệu văn bản; toàn văn vẫn tra bằng skill legal-library-search.
   Sửa luật = sửa mảng K bên dưới và đổi CHECKED. */
(()=>{
'use strict';
const A=window.hxAgent;
if(!A||typeof A.registerSkill!=='function')return;
const CHECKED='26/12/2026';
const norm=s=>String(s==null?'':s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[đĐ]/g,'d').toLowerCase().replace(/\s+/g,' ').trim();
const tx=(vi,en)=>(typeof LANG!=='undefined'?LANG:window.LANG)==='en'?en:vi;
const BL='Bộ luật Lao động 45/2019/QH14';
const BH='Luật BHXH 41/2024/QH15';
/* [mã, câu kích hoạt (không dấu), tiêu đề, các dòng, căn cứ] */
const K=[
['minwage',/luong toi thieu/,'Lương tối thiểu vùng',[['2026 · Vùng I / II','5.310.000 / 4.730.000 ₫'],['2026 · Vùng III / IV','4.140.000 / 3.700.000 ₫'],['Từ 01/01/2027 · Vùng I / II','5.700.000 / 5.080.000 ₫'],['Từ 01/01/2027 · Vùng III / IV','4.450.000 / 4.040.000 ₫'],['Theo giờ 2027 (I–IV)','27.400 · 24.400 · 21.400 · 19.400 ₫']],'NĐ 293/2025/NĐ-CP (2026); NĐ 399/2026/NĐ-CP (từ 2027)'],
['refwage',/luong co so|muc tham chieu/,'Lương cơ sở / mức tham chiếu',[['Từ 01/07/2024','2.340.000 ₫'],['Từ 01/07/2026','2.530.000 ₫'],['Trần đóng BHXH, BHYT (20 lần)','50.600.000 ₫']],'NĐ 161/2026/NĐ-CP; '+BH],
['insrate',/(ty le|muc|phan tram).{0,15}(dong )?(bhxh|bhyt|bhtn|bao hiem)|(bhxh|bhyt|bhtn|bao hiem).{0,20}(bao nhieu|ty le|phan tram|tran)|tran (dong )?(bhxh|bhyt|bhtn|bao hiem)/,'Tỷ lệ và trần đóng bảo hiểm (lao động Việt Nam)',[['Người lao động: BHXH + BHYT + BHTN','8% + 1,5% + 1% = 10,5%'],['Doanh nghiệp: BHXH + BHYT + BHTN','17,5% + 3% + 1% = 21,5%'],['Kinh phí công đoàn (doanh nghiệp)','2%'],['Trần BHXH, BHYT từ 01/07/2026','50.600.000 ₫'],['Trần BHTN','20 lần lương tối thiểu vùng']],BH+'; Luật BHYT 51/2024/QH15; Luật Việc làm 74/2025/QH15'],
['brackets',/bieu thue|bac thue|thue suat.{0,20}(tncn|thu nhap ca nhan)/,'Biểu thuế TNCN tiền lương, 5 bậc, từ kỳ 2026 (thu nhập tính thuế/tháng)',[['Đến 10 triệu','5%'],['Trên 10 đến 30 triệu','10%'],['Trên 30 đến 60 triệu','20%'],['Trên 60 đến 100 triệu','30%'],['Trên 100 triệu','35%']],'Luật Thuế TNCN 109/2025/QH15'],
['deduct',/giam tru|nguoi phu thuoc/,'Giảm trừ khi tính thuế TNCN từ 2026',[['Bản thân','15.500.000 ₫/tháng'],['Mỗi người phụ thuộc','6.200.000 ₫/tháng'],['Y tế (cả năm, đủ điều kiện)','tối đa 23 triệu'],['Giáo dục (cả năm, đủ điều kiện)','tối đa 24 triệu']],'NQ 110/2025/UBTVQH15; NĐ 253/2026/NĐ-CP'],
['exempt',/(mien|khong tinh).{0,15}thue|thue.{0,30}(tien an|an ca|lam them|tang ca|ca dem)|(tien an|an ca).{0,20}thue|vang lai|khau tru 10/,'Khoản miễn thuế và khấu trừ vãng lai',[['Tiền làm thêm giờ, làm đêm (từ kỳ 2026)','Miễn thuế phần theo luật'],['Lương ngày phép chưa nghỉ','Miễn thuế'],['Ăn giữa ca bằng tiền (từ 01/07/2026)','tối đa 1.200.000 ₫/tháng'],['Khấu trừ 10% vãng lai','từ 5.000.000 ₫/lần']],'Luật 109/2025/QH15; NĐ 253/2026/NĐ-CP'],
['probation',/thu viec/,'Thử việc',[['Người quản lý doanh nghiệp','tối đa 180 ngày'],['Cần trình độ từ cao đẳng','tối đa 60 ngày'],['Trung cấp, công nhân kỹ thuật, nghiệp vụ','tối đa 30 ngày'],['Công việc khác','tối đa 6 ngày làm việc'],['Lương thử việc','ít nhất 85% lương công việc']],BL+', Điều 25–26'],
['notice',/bao truoc|don phuong cham dut|nghi viec.{0,20}(bao nhieu ngay|may ngay)/,'Thời hạn báo trước khi đơn phương chấm dứt HĐLĐ',[['HĐ không xác định thời hạn','ít nhất 45 ngày'],['HĐ xác định 12–36 tháng','ít nhất 30 ngày'],['HĐ dưới 12 tháng','ít nhất 3 ngày làm việc'],['Lưu ý','Một số ngành nghề đặc thù và trường hợp được nghỉ không cần báo trước']],BL+', Điều 35–36'],
['severance',/tro cap (thoi viec|mat viec)/,'Trợ cấp thôi việc, mất việc',[['Điều kiện','Làm việc thường xuyên từ đủ 12 tháng'],['Thôi việc','mỗi năm 1/2 tháng lương'],['Mất việc','mỗi năm 1 tháng lương, ít nhất 2 tháng'],['Thời gian tính','Trừ thời gian đã đóng BHTN và đã được trả trợ cấp']],BL+', Điều 46–47'],
['unemploy',/tro cap that nghiep|huong that nghiep|bao hiem that nghiep.{0,15}(huong|dieu kien)/,'Trợ cấp thất nghiệp',[['Điều kiện chính','đóng đủ 12 tháng trong 24 tháng trước khi nghỉ'],['Mức hưởng','60% bình quân 6 tháng đóng gần nhất'],['Tối đa','5 lần lương tối thiểu vùng'],['Thời gian','đóng 12–36 tháng hưởng 3 tháng; thêm 12 tháng được 1 tháng; tối đa 12']],'Luật Việc làm 74/2025/QH15; NĐ 374/2025/NĐ-CP'],
['maternity',/thai san|sinh con|vo sinh/,'Chế độ thai sản',[['Lao động nữ','6 tháng'],['Sinh con thứ hai (từ 01/07/2026)','7 tháng'],['Chồng: sinh thường','5 ngày làm việc'],['Chồng: vợ sinh con thứ hai','10 ngày làm việc'],['Chồng: mổ hoặc con dưới 32 tuần','7 ngày; sinh đôi mổ 14 ngày'],['Trợ cấp một lần mỗi con','2 lần mức tham chiếu (5.060.000 ₫)'],['Mức hưởng hằng tháng','100% bình quân lương đóng 6 tháng']],BH+'; Luật Dân số 113/2025/QH15'],
['sick',/om dau|nghi om/,'Chế độ ốm đau (điều kiện làm việc bình thường)',[['Đóng dưới 15 năm','30 ngày làm việc/năm'],['Đóng 15 đến dưới 30 năm','40 ngày'],['Đóng từ 30 năm','60 ngày'],['Mức hưởng','75% lương làm căn cứ đóng']],BH+', Điều 43–45'],
['annual',/phep nam|nghi hang nam|ngay phep.{0,20}(theo luat|quy dinh)/,'Phép năm',[['Điều kiện bình thường','12 ngày làm việc'],['Nặng nhọc độc hại, chưa thành niên, khuyết tật','14 ngày'],['Đặc biệt nặng nhọc, độc hại','16 ngày'],['Thâm niên','cứ đủ 5 năm thêm 1 ngày'],['Làm chưa đủ 12 tháng','tính theo tỷ lệ']],BL+', Điều 113–114'],
['personal',/viec rieng|nghi cuoi|ket hon.{0,20}nghi|tang che|nghi hieu|(cha|me|bo|vo|chong).{0,10}(mat|qua doi|chet)/,'Nghỉ việc riêng',[['Bản thân kết hôn (hưởng lương)','3 ngày'],['Con kết hôn (hưởng lương)','1 ngày'],['Cha mẹ (kể cả bên vợ/chồng), vợ/chồng, con mất','3 ngày hưởng lương'],['Ông bà, anh chị em ruột mất; cha mẹ, anh chị em ruột kết hôn','1 ngày không lương']],BL+', Điều 115'],
['holiday',/nghi le|ngay le|nghi tet/,'Ngày nghỉ lễ, Tết hưởng lương',[['Đến 28/02/2027','11 ngày theo Điều 112'],['Từ 01/03/2027','13 ngày, thêm 27/07 và 24/11'],['Gồm','1/1; Tết âm 5 ngày; Giỗ Tổ 10/3 âm; 30/4; 1/5; Quốc khánh 2 ngày; 2 ngày mới'],['Lưu ý','Nhớ thêm ngày lễ vào Cài đặt để tính phép đúng']],BL+'; Luật 52/2026/QH16'],
['otlimit',/(gioi han|toi da|khong qua).{0,25}(lam them|tang ca|ot)|(lam them|tang ca|ot).{0,25}(toi da|gioi han)|thoi gio lam viec/,'Thời giờ làm việc và giới hạn làm thêm',[['Giờ làm bình thường','8 giờ/ngày, 48 giờ/tuần'],['Làm thêm trong tháng','không quá 40 giờ'],['Làm thêm trong năm','200 giờ; một số trường hợp 300 giờ'],['Làm thêm trong ngày','không quá 50% giờ làm bình thường']],BL+', Điều 105, 107'],
['otrate',/(luong|he so|tra).{0,25}(lam them|tang ca|ot\b|ban dem|ca dem)|(lam them|tang ca|ot|ca dem).{0,25}(he so|bao nhieu phan tram)/,'Tiền lương làm thêm giờ, làm đêm (mức tối thiểu)',[['Ngày thường','150%'],['Ngày nghỉ hằng tuần','200%'],['Ngày lễ, Tết','300%, chưa kể lương ngày lễ'],['Làm ban đêm','thêm ít nhất 30%'],['Làm thêm ban đêm','thêm 20% lương ban ngày']],BL+', Điều 98'],
['retire',/nghi huu|tuoi huu|luong huu/,'Tuổi nghỉ hưu và điều kiện lương hưu',[['Năm 2026 · Nam / Nữ','61 tuổi 6 tháng / 57 tuổi'],['Năm 2027 · Nam / Nữ','61 tuổi 9 tháng / 57 tuổi 4 tháng'],['Số năm đóng tối thiểu','15 năm'],['Lưu ý','Có trường hợp nghỉ sớm hơn hoặc muộn hơn']],BL+', Điều 169; '+BH]
];
const EXCLUDE=/(xin|muon|cho (em|toi|minh)) (nghi(?! (huu|viec))|phep)|^(xin|tao|gui|dang ky|duyet|mo|tinh|uoc tinh|lap|cap nhat|nap|them|tim|tra cuu) |cua (toi|minh|ban ay)|toi con|con lai|cho duyet|checklist|danh sach|\bai\b.{0,15}nghi|\d{1,3}(?:[.,]\d{3}){2,}|\d{6,}|\d+ ?(trieu|tr)\b|hom nay|ngay mai|thang nay|\bdieu \d|\bkhoan \d/;
const find=q=>EXCLUDE.test(q)?[]:K.filter(k=>k[1].test(q)).slice(0,2);
const search=q=>({label:tx('Tìm toàn văn trong thư viện','Search the full-text library'),run:()=>window.hxAgent.ask(tx('tra cứu văn bản ','search law ')+q)});
A.registerSkill({id:'law-knowledge',priority:true,n:['Hỏi đáp luật nhân sự','HR law answers'],d:['Trả lời ngay: lương tối thiểu, BHXH, thuế, phép, thai sản, hợp đồng… kèm căn cứ','Instant answers on wages, insurance, tax, leave and contracts, with sources'],ex:['Nghỉ thai sản mấy tháng','Lương tối thiểu vùng 2027'],
 m:q=>find(q).length>0,
 run:q=>{
  const n=norm(q),hit=find(n),one=k=>({text:'📘 '+k[2]+'\n'+k[3].map(r=>'• '+r[0]+': '+r[1]).join('\n')+'\nCăn cứ: '+k[4]});
  if(!hit.length)return {text:tx('Chưa có chủ đề này trong kho kiến thức.','This topic is not in the knowledge base.'),buttons:[search(q)]};
  const note=tx('Tóm tắt, rà soát ngày '+CHECKED+'. Đối chiếu toàn văn trước khi quyết định cho trường hợp cụ thể.','Summary (Vietnamese), reviewed '+CHECKED+'. Check the full text before deciding a specific case.');
  return {text:hit.map(k=>one(k).text).join('\n\n')+'\n\n'+note,buttons:[search(q)]};
 }
});
})();
