// Chữ cố định trên ảnh báo giá, dịch sẵn sang Anh, Trung, Hàn.
// Ngôn ngữ báo giá: 'vi' | 'en' | 'zh' | 'ko' (song ngữ Việt + ngôn ngữ đó)

export const LANGS = [
  { id: 'vi', label: 'Việt' },
  { id: 'en', label: 'Việt–Anh' },
  { id: 'zh', label: 'Việt–Trung' },
  { id: 'ko', label: 'Việt–Hàn' },
];

// [vi, en, zh, ko]. {n} được thay bằng số.
export const T = {
  sub: ['Đại lý ủy quyền chính hãng Ford Việt Nam', 'Authorized dealer of Ford Vietnam', '福特越南官方授权经销商', '포드 베트남 공식 딜러'],
  date: ['Ngày', 'Date', '日期', '날짜'],
  no: ['Số', 'No.', '编号', '번호'],
  title: ['BÁO GIÁ CHI PHÍ MUA XE', 'VEHICLE PURCHASE QUOTATION', '购车费用报价单', '차량 구매 비용 견적서'],
  normalColor: ['Màu thường', 'Standard color', '普通颜色', '일반 색상'],
  personal: ['Khách hàng cá nhân', 'Individual customer', '个人客户', '개인 고객'],
  company: ['Khách hàng công ty', 'Corporate customer', '企业客户', '법인 고객'],
  regAt: ['Đăng ký tại {p}', 'Registered in {p}', '{p}登记', '{p} 등록'],
  biz: ['Kinh doanh vận tải', 'Commercial transport', '营运车辆', '운송 사업용'],
  nonBiz: ['Không kinh doanh vận tải', 'Non-commercial use', '非营运车辆', '비사업용'],
  secA: ['GIÁ XE (ĐÃ BAO GỒM VAT)', 'VEHICLE PRICE (VAT INCLUDED)', '车价（含增值税）', '차량 가격 (VAT 포함)'],
  list: ['Giá niêm yết', 'List price', '牌价', '정가'],
  discount: ['Giảm giá tiền mặt', 'Cash discount', '现金优惠', '현금 할인'],
  secB: ['CHI PHÍ ĐĂNG KÝ, ĐĂNG KIỂM, BẢO HIỂM', 'REGISTRATION, INSPECTION & INSURANCE', '登记、年检及保险费用', '등록·검사·보험 비용'],
  tax: ['Thuế trước bạ', 'Registration tax', '契税（登记费）', '취득세'],
  inspection: ['Phí đăng kiểm', 'Inspection fee', '年检费', '차량 검사비'],
  road: ['Phí bảo trì đường bộ ({n} năm)', 'Road maintenance fee ({n} year)', '道路养护费（{n}年）', '도로 유지비 ({n}년)'],
  plate: ['Lệ phí cấp biển', 'License plate fee', '车牌费', '번호판 발급비'],
  tnds: ['Bảo hiểm TNDS bắt buộc ({n} năm)', 'Compulsory liability insurance ({n} year)', '交强险（{n}年）', '의무 책임보험 ({n}년)'],
  body: ['Bảo hiểm thân vỏ ({n} năm)', 'Vehicle body insurance ({n} year)', '车身险（{n}年）', '자차 보험 ({n}년)'],
  secC: ['QUÀ TẶNG, PHỤ KIỆN', 'GIFTS & ACCESSORIES', '赠品及配件', '사은품 및 액세서리'],
  secD: ['DỊCH VỤ ĐĂNG KÝ, ĐĂNG KIỂM', 'REGISTRATION SERVICES', '登记服务费', '등록 대행 서비스'],
  free: ['Tặng', 'Free', '赠送', '증정'],
  total: ['TỔNG CHI PHÍ LĂN BÁNH', 'TOTAL ON-ROAD COST', '落地总价', '총 출고 비용'],
  valid: ['Báo giá có hiệu lực đến hết ngày {d}.', 'This quotation is valid until {d}.', '本报价有效期至{d}。', '본 견적은 {d}까지 유효합니다.'],
  slogan: ['UY TÍN - TẬN TÂM - CHUYÊN NGHIỆP', 'Reputable - Dedicated - Professional', '诚信 - 用心 - 专业', '신뢰 - 정성 - 전문성'],
  payPlan: ['KẾ HOẠCH THANH TOÁN', 'PAYMENT PLAN', '付款计划', '결제 계획'],
  payCar: ['Thanh toán tiền xe (A)', 'Vehicle payment (A)', '支付车款 (A)', '차량 대금 결제 (A)'],
  payCarOwn: ['Khách thanh toán tiền xe (A) phần còn lại', 'Customer pays remaining vehicle price (A)', '客户支付剩余车款 (A)', '고객 부담 차량 대금 잔액 (A)'],
  payBank: ['Ngân hàng giải ngân', 'Bank disbursement', '银行放款', '은행 대출 실행'],
  payOther: ['Thanh toán đăng ký, phụ kiện, dịch vụ (B + C + D)', 'Registration, accessories & services (B + C + D)', '登记、配件及服务费 (B + C + D)', '등록·액세서리·서비스 (B + C + D)'],
  loanTitle: ['HỖ TRỢ MUA XE TRẢ GÓP', 'INSTALLMENT SUPPORT', '分期购车支持', '할부 구매 지원'],
  loanAmount: ['Ngân hàng hỗ trợ ({n}% giá xe)', 'Bank loan ({n}% of vehicle price)', '银行贷款（车价的{n}%）', '은행 대출 (차량 가격의 {n}%)'],
  prepare: ['Khách hàng cần chuẩn bị', 'Customer needs to prepare', '客户需准备', '고객 준비 금액'],
  term: ['Thời hạn vay', 'Loan term', '贷款期限', '대출 기간'],
  termVal: ['{n} năm', '{n} years', '{n}年', '{n}년'],
  rate: ['Lãi suất', 'Interest rate', '利率', '금리'],
  rateVal: ['{a}%/năm trong {m} tháng đầu, sau đó ước tính khoảng {b}%/năm', '{a}%/year for the first {m} months, then an estimated {b}%/year', '前{m}个月年利率{a}%，之后预计约{b}%', '첫 {m}개월 연 {a}%, 이후 약 연 {b}% (예상)'],
  firstPay: ['Trả tháng đầu tiên', 'First month payment', '首月还款', '첫 달 상환액'],
  afterPay: ['Trả tháng thứ {n}', 'Payment in month {n}', '第{n}个月还款', '{n}개월차 상환액'],
  loanNote: ['Trả góp tính theo dư nợ giảm dần, lãi suất tham khảo theo ngân hàng tại thời điểm vay.', 'Reducing-balance method; rates are for reference and subject to the bank at the time of the loan.', '按递减余额计算，利率仅供参考，以贷款时银行政策为准。', '원금균등 상환 기준이며, 금리는 대출 시점 은행 정책에 따릅니다.'],
  pDeposit: ['Đặt cọc ký hợp đồng', 'Deposit upon contract signing', '签约定金', '계약 보증금'],
  pExtra: ['Các khoản thanh toán thêm', 'Additional payments', '追加付款', '추가 납부액'],
  pDue: ['CÒN CẦN THANH TOÁN', 'REMAINING AMOUNT DUE', '尚需支付', '잔여 납부액'],
  pDueL: ['Còn cần thanh toán', 'Amount due', '尚需支付', '잔여 납부액'],
  pCar: ['Thanh toán phần còn lại tiền xe', 'Remaining vehicle payment', '剩余车款', '차량 대금 잔액'],
  pOtherRest: ['Thanh toán đăng ký, phụ kiện, dịch vụ (phần còn lại)', 'Registration, accessories & services (remaining)', '登记、配件及服务费（剩余部分）', '등록·액세서리·서비스 (잔액)'],
  pPaid: ['Đã thanh toán', 'Paid', '已付款', '납부 완료'],
  pUnpaid: ['Chưa thanh toán', 'Unpaid', '未付款', '미납'],
  pBankPays: ['Ngân hàng thanh toán', 'Paid by the bank', '银行支付', '은행 지급'],
  pBankL: ['Ngân hàng giải ngân ({n}%)', 'Bank disbursement ({n}%)', '银行放款（{n}%）', '은행 대출 실행 ({n}%)'],
  lLoan: ['Ngân hàng cho vay', 'Bank loan', '银行贷款', '은행 대출'],
  lPct: ['{n}% giá xe', '{n}% of vehicle price', '车价的{n}%', '차량 가격의 {n}%'],
  lPctAbout: ['khoảng {n}% giá xe', 'about {n}% of vehicle price', '约车价的{n}%', '차량 가격의 약 {n}%'],
  lMonths: ['{n} tháng', '{n} months', '{n}个月', '{n}개월'],
  lPrep: ['Khách chuẩn bị', 'Customer prepares', '客户准备', '고객 준비'],
  lPrepSub: ['gồm chi phí lăn bánh', 'incl. on-road costs', '含上路费用', '등록 비용 포함'],
  lRange: ['Tháng 1 – {m}', 'Months 1 – {m}', '第1–{m}个月', '1–{m}개월'],
  lFrom: ['Từ tháng {n}, ước tính khoảng', 'From month {n}, estimated', '第{n}个月起，预计约', '{n}개월차부터, 예상 약'],
  lWhole: ['Cả thời hạn vay', 'Whole loan term', '整个贷款期', '전체 대출 기간'],
  lPerYear: ['{a}%/năm', '{a}%/year', '年利率{a}%', '연 {a}%'],
  lFirst: ['Tháng đầu trả', 'First month', '首月还款', '첫 달 상환'],
  lLater: ['Tháng {n} trả khoảng {x}, sau đó giảm dần, tháng cuối còn khoảng {y}', 'Month {n}: about {x}, then decreasing to about {y} in the last month', '第{n}个月约还款{x}，之后逐月递减，最后一个月约{y}', '{n}개월차 약 {x}, 이후 점차 감소하여 마지막 달 약 {y}'],
  lDecr: ['Giảm dần, tháng cuối còn {y}', 'Decreasing to {y} in the last month', '逐月递减，最后一个月{y}', '점차 감소하여 마지막 달 {y}'],
  // Báo giá trình sếp (PDF)
  pdfTitle: ['BÁO GIÁ XE', 'VEHICLE QUOTATION', '车辆报价单', '차량 견적서'],
  quoteNo: ['Số báo giá', 'Quotation No.', '报价编号', '견적 번호'],
  validTo: ['Hiệu lực đến', 'Valid until', '有效期至', '유효기간'],
  dear: ['Kính gửi', 'To', '致', '수신'],
  s1: ['THÔNG TIN XE VÀ GIÁ BÁN', 'VEHICLE INFORMATION & PRICE', '车辆信息及售价', '차량 정보 및 판매가'],
  listShort: ['Niêm yết', 'List price', '牌价', '정가'],
  offer: ['Ưu đãi', 'Discount', '优惠', '할인'],
  salePrice: ['Giá bán (đã VAT)', 'Selling price (VAT incl.)', '售价（含增值税）', '판매가 (VAT 포함)'],
  s2: ['DỰ TOÁN CHI PHÍ LĂN BÁNH', 'ESTIMATED ON-ROAD COST', '落地费用预算', '출고 비용 예상'],
  item: ['Hạng mục', 'Item', '项目', '항목'],
  estNote: ['Chi phí đăng ký, đăng kiểm mang tính dự toán theo quy định hiện hành.', 'Registration and inspection costs are estimates based on current regulations.', '登记及检测费用按现行规定估算。', '등록·검사 비용은 현행 규정에 따른 예상 금액입니다.'],
  sPay: ['KẾ HOẠCH THANH TOÁN VÀ TRẢ GÓP', 'PAYMENT PLAN & INSTALLMENT', '付款计划与分期', '결제 계획 및 할부'],
  bLoanSec: ['HỖ TRỢ MUA XE TRẢ GÓP · {n} năm ({m} tháng)', 'INSTALLMENT SUPPORT · {n} years ({m} months)', '分期购车支持 · {n}年（{m}个月）', '할부 구매 지원 · {n}년 ({m}개월)'],
  bBank: ['Ngân hàng giải ngân ({n}% giá xe)', 'Bank disbursement ({n}% of vehicle price)', '银行放款（车价的{n}%）', '은행 대출 실행 (차량 가격의 {n}%)'],
  bBankAmt: ['Ngân hàng giải ngân', 'Bank disbursement', '银行放款', '은행 대출 실행'],
  bPrep: ['Khách chuẩn bị (gồm chi phí lăn bánh)', 'Customer prepares (incl. on-road costs)', '客户准备（含上路费用）', '고객 준비 (등록 비용 포함)'],
  bAfter: ['Trả tháng thứ {n} (ước tính)', 'Month {n} payment (estimated)', '第{n}个月还款（预计）', '{n}개월차 상환액 (예상)'],
  bLast: ['Trả tháng cuối (giảm dần theo dư nợ)', 'Last month payment (reducing balance)', '最后一个月还款（按余额递减）', '마지막 달 상환액 (잔액 감소)'],
  s3: ['ĐIỀU KHOẢN VÀ ƯU ĐÃI', 'TERMS & OFFERS', '条款及优惠', '조건 및 혜택'],
  notes: ['Ghi chú', 'Notes', '备注', '비고'],
  warranty: ['Chính sách bảo hành', 'Warranty', '保修政策', '보증 정책'],
  perks: ['Ưu đãi đặc biệt', 'Special offers', '特别优惠', '특별 혜택'],
  contact: ['Liên hệ tư vấn', 'Contact', '联系方式', '상담 문의'],
  phone: ['Điện thoại', 'Phone', '电话', '전화'],
  rep: ['ĐẠI DIỆN ĐẠI LÝ', 'DEALER REPRESENTATIVE', '经销商代表', '딜러 대표'],
  signHint: ['(Ký, ghi rõ họ tên)', '(Signature & full name)', '（签名及全名）', '(서명 및 성명)'],
  page: ['Trang {n}/{t}', 'Page {n}/{t}', '第{n}/{t}页', '{n}/{t} 페이지'],
  validLine: ['Báo giá có hiệu lực đến hết ngày {d}.', 'This quotation is valid until {d}.', '本报价有效期至{d}。', '본 견적은 {d}까지 유효합니다.'],
};

const IDX = { vi: 0, en: 1, zh: 2, ko: 3 };

export function tr(key, lang, vars = {}) {
  const row = T[key];
  const fill = (s) => s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
  const vi = fill(row[0]);
  const second = lang && lang !== 'vi' ? fill(row[IDX[lang]]) : '';
  return { vi, sub: second };
}

// Tên quà / dịch vụ do anh nhập: lấy bản dịch nếu có, trống thì không in dòng phụ
export function trItem(item, lang) {
  if (!lang || lang === 'vi') return { vi: item.name, sub: '' };
  return { vi: item.name, sub: (item.tr && item.tr[lang]) || '' };
}

// Nội dung anh nhập dạng { vi, en, zh, ko }: bản dịch trống thì không in dòng phụ
export function trText(obj, lang, vars = {}) {
  const fill = (x) => String(x || '').replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
  if (!obj) return { vi: '', sub: '' };
  if (typeof obj === 'string') return { vi: fill(obj), sub: '' };
  return { vi: fill(obj.vi), sub: lang && lang !== 'vi' ? fill(obj[lang]) : '' };
}
