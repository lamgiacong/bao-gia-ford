// Dữ liệu mặc định khi mở app lần đầu. Mọi giá trị đều sửa được trong app.
// Nguồn: file "Khái toán chi phí mua xe 2026.xlsx", bảng giá niêm yết và tin nhắn chính sách 18/12/2026.

export const SEED_VERSION = 1;

const M = 1_000_000;

export function seedDb() {
  return {
    seedVersion: SEED_VERSION,
    lines: [
      { id: 'ranger', name: 'Ranger' },
      { id: 'everest', name: 'Everest' },
      { id: 'territory', name: 'Territory' },
      { id: 'transit', name: 'Transit' },
    ],
    // type: pickup = bán tải, car = xe con, van = xe khách (Transit)
    versions: [
      v('xls42', 'ranger', 'XLS AT 4x2', 'pickup', [['Màu thường', 726], ['Đỏ', 734]], { road: 'ranger', tnds: 'ranger' }),
      v('xls44', 'ranger', 'XLS AT 4x4', 'pickup', [['Màu thường', 795], ['Đỏ', 803]], { road: 'ranger', tnds: 'ranger' }),
      v('wt20', 'ranger', 'Wildtrak 2.0', 'pickup', [['Màu thường', 973], ['Cam', 981]], { road: 'ranger', tnds: 'ranger' }),
      v('wt30', 'ranger', 'Wildtrak 3.0', 'pickup', [['Màu thường', 1093], ['Cam/Xám', 1101]], { road: 'ranger', tnds: 'ranger' }),
      v('raptor', 'ranger', 'Raptor 3.0', 'pickup', [['Màu thường', 1448], ['Cam/Xám', 1456]], { road: 'ranger', tnds: 'raptor' }),
      v('active', 'everest', 'Active', 'car', [['Màu thường', 1129], ['Trắng', 1137]], { road: 'active', tnds: 'everest' }),
      v('sport', 'everest', 'Sport', 'car', [['Màu thường', 1209], ['Trắng', 1217]], { road: 'suv', tnds: 'everest' }),
      v('pla42', 'everest', 'Platinum 4x2', 'car', [['Màu thường', 1335], ['Trắng/Xanh', 1343]], { road: 'suv', tnds: 'everest' }),
      v('pla44', 'everest', 'Platinum 4x4', 'car', [['Màu thường', 1440], ['Trắng/Xanh', 1448]], { road: 'suv', tnds: 'everest' }),
      v('pla23', 'everest', 'Platinum 2.3', 'car', [['Màu thường', 1629], ['Trắng/Xanh', 1637]], { road: 'suv', tnds: 'everest' }),
      v('tetrend', 'territory', 'Trend', 'car', [['Màu thường', 739], ['Xanh', 747]], { road: 'suv', tnds: 'territory' }),
      v('tetita', 'territory', 'Titanium', 'car', [['Màu thường', 819], ['Xanh', 827]], { road: 'suv', tnds: 'territory', taxOverride: 750 * M }),
      v('tetitax', 'territory', 'Tita X', 'car', [['Màu thường', 875], ['Xanh', 883]], { road: 'suv', tnds: 'territory', taxOverride: 800 * M }),
      v('tepla', 'territory', 'Platinum', 'car', [['Màu thường', 916]], { road: 'suv', tnds: 'territory' }),
      v('trtrend', 'transit', 'Trend', 'van', [['Màu thường', 907]], { road: 'transit', tnds: 'transit', image: 'assets/cars/transit-trend.jpg', specs: transitSpecs(16, '5998 x 2068 x 2485', false) }),
      v('trpre', 'transit', 'Premium', 'van', [['Màu thường', 999]], { road: 'transit', tnds: 'transit', image: 'assets/cars/transit-premium.jpg', specs: transitSpecs(16, '5998 x 2068 x 2485', true) }),
      v('trpre18', 'transit', 'Premium 18', 'van', [['Màu thường', 1091]], { road: 'transit', tnds: 'transit', keywords: ['18'], image: 'assets/cars/transit-premium18.jpg', specs: transitSpecs(18, '6703 x 2164 x 2775', true) }),
    ],
    provinces: [
      { id: 'bn', name: 'Bắc Ninh', tr: { en: 'Bac Ninh', zh: '北宁', ko: '박닌' }, rateCar: 0.10, ratePickup: 0.06, plateCar: 1 * M, plateOther: 500_000 },
      { id: 'bg', name: 'Bắc Giang', tr: { en: 'Bac Giang', zh: '北江', ko: '박장' }, rateCar: 0.10, ratePickup: 0.06, plateCar: 1 * M, plateOther: 500_000 },
      { id: 'hn', name: 'Hà Nội', tr: { en: 'Hanoi', zh: '河内', ko: '하노이' }, rateCar: 0.12, ratePickup: 0.072, plateCar: 14 * M, plateOther: 500_000 },
      { id: 'ls', name: 'Lạng Sơn', tr: { en: 'Lang Son', zh: '谅山', ko: '랑선' }, rateCar: 0.12, ratePickup: 0.072, plateCar: 1 * M, plateOther: 500_000 },
    ],
    fees: {
      vanTaxRate: 0.02,
      inspection: 340_000,
      bodyMinCar: 8_050_000, // bảo hiểm thân vỏ xe con tối thiểu mỗi năm
      bodyRate: { pickup: 0.0121, car: 0.01, van: 0.011 },
    },
    roadFees: [
      { id: 'ranger', name: 'Ranger', personal: 2_160_000, company: 2_160_000 },
      { id: 'active', name: 'Everest Active', personal: 2_160_000, company: 2_160_000 },
      { id: 'suv', name: 'Everest, Territory', personal: 1_560_000, company: 2_160_000 },
      { id: 'transit', name: 'Transit', personal: 3_240_000, company: 3_240_000 },
    ],
    tndsFees: [
      { id: 'ranger', name: 'Ranger', nonBiz: 480_000, biz: 960_000 },
      { id: 'raptor', name: 'Raptor', nonBiz: 480_000, biz: 1_440_000 },
      { id: 'everest', name: 'Everest', nonBiz: 873_000, biz: 2_619_000 },
      { id: 'territory', name: 'Territory', nonBiz: 480_000, biz: 1_440_000 },
      { id: 'transit', name: 'Transit', nonBiz: 1_397_000, biz: 3_359_000 },
    ],
    // price 0 = Tặng. types: chỉ hiện với các loại xe này (bỏ trống = mọi xe)
    gifts: [
      g('lot', 'Lót thùng', ['Bed liner', '货箱内衬', '적재함 라이너'], 0, true, ['pickup']),
      g('phim', 'Phim cách nhiệt', ['Window tint film', '隔热膜', '썬팅 필름'], 0, true),
      g('san', 'Sàn da', ['Leather floor mats', '皮革地板', '가죽 바닥 매트'], 0, true),
      g('cam', 'Camera hành trình', ['Dash camera', '行车记录仪', '블랙박스'], 0, true),
      g('dau', 'Thẻ 2 lần thay dầu', ['2 free oil change vouchers', '两次免费换油卡', '엔진오일 교환 2회 쿠폰'], 0, false),
      g('vi', 'Ví da', ['Leather wallet', '皮夹', '가죽 지갑'], 0, true),
      g('nuochoa', 'Nước hoa xe', ['Car perfume', '车载香水', '차량용 방향제'], 0, true),
      g('cuuho', 'Thẻ cứu hộ 3 năm', ['3-year roadside assistance card', '3年免费救援卡', '3년 긴급출동 카드'], 0, false),
      g('ghe', 'Ghế da', ['Leather seats', '真皮座椅', '가죽 시트'], 0, false),
      g('napcuon', 'Nắp thùng cuộn + thanh thể thao', ['Roller lid + sports bar', '卷帘式货箱盖 + 运动杆', '롤러 커버 + 스포츠 바'], 25 * M, false, ['pickup']),
      g('napcao', 'Nắp thùng cao + lót thùng', ['High canopy + bed liner', '高货箱盖 + 货箱内衬', '하이 캐노피 + 적재함 라이너'], 33 * M, false, ['pickup']),
    ],
    services: [
      s('thue', 'Phí nộp thuế, công an khám xe, đăng ký', ['Tax filing, police inspection, registration', '缴税、公安验车、登记服务费', '세금 납부·경찰 차량 검사·등록 대행'], 3 * M, true),
      s('ca', 'Cà số khung, số máy (2 bộ)', ['Chassis & engine number rubbing (2 sets)', '拓印车架号和发动机号（2套）', '차대·엔진번호 탁본 (2세트)'], 400_000, true),
      s('ep', 'Ép biển mica chống nước', ['Waterproof plate lamination', '车牌防水压膜', '번호판 방수 코팅'], 500_000, true),
      s('hoancai', 'Hoán cải nắp thùng, đổi đăng ký', ['Canopy modification & re-registration', '货箱盖改装及变更登记', '캐노피 개조 및 등록 변경'], 0, false),
      s('vanchuyen', 'Xe vận chuyển', ['Vehicle transport', '车辆运输', '차량 운송'], 0, false),
    ],
    // Từ viết tắt trong tin nhắn chính sách (đã bỏ dấu, chữ thường)
    aliases: [
      ['terri', 'territory'], ['eve', 'everest'], ['ever', 'everest'],
      ['wiltrack', 'wildtrak'], ['wildtrack', 'wildtrak'], ['wiltrak', 'wildtrak'],
      ['tita', 'titanium'], ['pla', 'platinum'], ['plat', 'platinum'], ['pre', 'premium'], ['prem', 'premium'],
    ],
    // Quà viết tắt trong tin nhắn -> tên hiển thị trên chính sách
    giftAliases: [
      ['lot', 'Lót thùng'], ['lot thung', 'Lót thùng'], ['ksc', 'KSC'], ['bhtv', 'BHTV'],
      ['logo phat sang', 'Logo phát sáng'], ['logo', 'Logo phát sáng'],
    ],
    // Quà trên chính sách -> tích sẵn các mục trong danh sách quà tặng
    tagMap: {
      'Lót thùng': ['lot'],
      'KSC': ['phim', 'san', 'cam'],
    },
    // Quà theo chính sách không có trong danh sách: tên in trên báo giá + bản dịch
    tagNames: {
      'Logo phát sáng': { name: 'Logo phát sáng', tr: { en: 'Illuminated logo', zh: '发光车标', ko: '발광 엠블럼' } },
    },
    policies: [
      {
        id: 'p20261218', date: '2026-12-18', items: {
          xls42: { discount: 80 * M, tags: ['Lót thùng'] },
          xls44: { discount: 85 * M, tags: ['Lót thùng'] },
          wt20: { discount: 65 * M, tags: ['BHTV'] },
          wt30: { discount: 115 * M, tags: ['KSC'] },
          raptor: { discount: 120 * M, tags: ['KSC'] },
          tetrend: { discount: 105 * M, tags: ['KSC'] },
          tetita: { discount: 123 * M, tags: ['Logo phát sáng'] },
          tetitax: { discount: 125 * M, tags: ['Logo phát sáng'] },
          tepla: { discount: 110 * M, tags: ['Logo phát sáng'] },
          active: { discount: 105 * M, tags: ['KSC'] },
          sport: { discount: 105 * M, tags: ['KSC'] },
          pla42: { discount: 120 * M, tags: ['KSC'] },
          pla44: { discount: 160 * M, tags: ['BHTV'] },
          pla23: { discount: 50 * M, tags: ['KSC'] },
          trtrend: { discount: 85 * M, tags: [] },
          trpre: { discount: 85 * M, tags: ['PK 5tr'] },
          trpre18: { discount: 90 * M, tags: ['PK 5tr'] },
        },
      },
    ],
    learned: {}, // câu trong tin nhắn đã được anh chọn đúng xe -> id phiên bản
    dealers: {
      bn: {
        label: 'Bắc Ninh Ford', logo: 'assets/logo-bacninh.jpg', place: 'Bắc Ninh',
        introName: 'Công ty TNHH MTV Kinh Doanh Và Dịch Vụ Ô Tô Long Biên – Chi nhánh Bắc Ninh',
        legalName: 'CÔNG TY TNHH MTV KINH DOANH VÀ DỊCH VỤ Ô TÔ LONG BIÊN', branch: 'CHI NHÁNH BẮC NINH',
        address: 'Đường Nguyễn Văn Cừ, Phường Võ Cường, Tỉnh Bắc Ninh', website: 'fordbacninh.net.vn', hotline: '096 6633 096',
      },
      lb: {
        label: 'Long Biên Ford', logo: 'assets/logo-longbien.png', place: 'Hà Nội',
        introName: 'Công ty TNHH MTV Kinh Doanh Và Dịch Vụ Ô Tô Long Biên',
        legalName: 'CÔNG TY TNHH MTV KINH DOANH VÀ DỊCH VỤ Ô TÔ LONG BIÊN', branch: '',
        address: 'Số 3 Nguyễn Văn Linh, Đức Giang, Long Biên, Hà Nội', website: 'fordlongbien.net', hotline: '096 6633 096',
      },
    },
    content: seedContent(),
    banks: [
      // Lãi suất do anh tự điền theo từng thời điểm
      { id: 'b1', name: 'Ngân hàng 1', promoRate: 0, promoMonths: 12, afterRate: 0 },
    ],
    history: [],
    counters: {},
  };
}

function v(id, lineId, name, type, colors, opt = {}) {
  return {
    id, lineId, name, type,
    colors: colors.map(([cname, price]) => ({ name: cname, price: price * M })),
    roadGroup: opt.road, tndsGroup: opt.tnds,
    taxOverride: opt.taxOverride || null,
    bodyRate: null, // null = theo mặc định của loại xe
    keywords: opt.keywords || [],
    specs: opt.specs || [], // [{ vi, en, zh, ko }]
    image: opt.image || null, // đường dẫn ảnh có sẵn; ảnh anh tải lên lưu riêng trong máy
  };
}

// Thông số Transit lấy từ báo giá mẫu của đại lý
function transitSpecs(seats, dim, rack) {
  const L = [
    [`Số chỗ: ${seats} chỗ`, `Seats: ${seats}`, `座位数：${seats}座`, `좌석 수: ${seats}인승`],
    ['Động cơ: Turbo Diesel 2.3L - TDCi', 'Engine: 2.3L Turbo Diesel TDCi', '发动机：2.3L涡轮增压柴油 TDCi', '엔진: 2.3L 터보 디젤 TDCi'],
    ['Dung tích xi lanh: 2.296 cc', 'Displacement: 2,296 cc', '排量：2296 cc', '배기량: 2,296cc'],
    ['Công suất cực đại: 171 PS (126 kW) / 3.200 vòng/phút', 'Max power: 171 PS (126 kW) @ 3,200 rpm', '最大功率：171 PS (126 kW) / 3200 rpm', '최고 출력: 171 PS (126 kW) / 3,200 rpm'],
    [`Dài x Rộng x Cao: ${dim} mm`, `L x W x H: ${dim} mm`, `长×宽×高：${dim} mm`, `전장×전폭×전고: ${dim} mm`],
    ['Camera lùi', 'Rear camera', '倒车影像', '후방 카메라'],
    ['Cảm biến hỗ trợ đỗ xe sau', 'Rear parking sensors', '后驻车雷达', '후방 주차 센서'],
    ['Cửa điện', 'Power sliding door', '电动侧滑门', '전동 슬라이딩 도어'],
  ];
  if (rack) L.push(['Giá để đồ', 'Luggage rack', '行李架', '짐 선반']);
  return L.map(([vi, en, zh, ko]) => ({ vi, en, zh, ko }));
}

const t4 = (vi, en, zh, ko) => ({ vi, en, zh, ko });

// Nội dung báo giá trình sếp, dùng chung mọi dòng xe. {dealer}, {line} được app tự thay.
export function seedContent() {
  return {
    intro: t4(
      '{dealer} là đại lý ủy quyền chính thức của Công ty TNHH Ford Việt Nam tại miền Bắc. Chúng tôi trân trọng cảm ơn Quý khách đã quan tâm đến sản phẩm Ford và xin gửi tới Quý khách báo giá xe {line} như sau:',
      '{dealer} is an authorized dealer of Ford Vietnam Limited in Northern Vietnam. Thank you for your interest in Ford vehicles. We are pleased to send you our quotation for the {line} as follows:',
      '{dealer}是福特越南有限公司在越南北部的官方授权经销商。感谢贵方对福特产品的关注，现将{line}报价呈上如下：',
      '{dealer}은(는) 베트남 북부 지역 포드 베트남 유한회사의 공식 딜러입니다. 포드 차량에 관심을 가져 주셔서 감사드리며, {line} 견적을 다음과 같이 보내드립니다.'
    ),
    notes: [
      t4('Giá bán đã bao gồm thuế GTGT, chưa bao gồm lệ phí trước bạ, đăng ký, đăng kiểm.', 'Prices include VAT, excluding registration tax, registration and inspection fees.', '售价已含增值税，不含购置税、登记费及检测费。', '판매가는 부가세 포함이며, 취득세·등록비·검사비는 제외됩니다.'),
      t4('Giá bán có thể thay đổi theo thời điểm và số lượng xe. Từ 2 xe trở lên được hỗ trợ thêm về giá.', 'Prices may vary depending on timing and quantity. Additional price support is available for 2 or more vehicles.', '售价可能因时间和数量而变化，购买2辆及以上可享受额外价格支持。', '판매가는 시기 및 수량에 따라 달라질 수 있으며, 2대 이상 구매 시 추가 가격 지원이 있습니다.'),
      t4('Đặt cọc: 20.000.000đ (Hai mươi triệu đồng).', 'Deposit: VND 20,000,000 (twenty million dong).', '定金：20,000,000越南盾。', '계약금: 20,000,000동.'),
    ],
    warranty: [
      t4('Bảo hành 36 tháng hoặc 100.000 km, tuỳ điều kiện nào đến trước.', 'Warranty: 36 months or 100,000 km, whichever comes first.', '保修36个月或100,000公里，以先到者为准。', '보증: 36개월 또는 100,000km 중 먼저 도래하는 기준.'),
    ],
    perks: [
      t4('Tặng 10 lít nhiên liệu trước khi giao xe', '10 liters of fuel before delivery', '交车前赠送10升燃油', '출고 전 연료 10리터 제공'),
      t4('Kiểm tra miễn phí trước khi giao xe', 'Free pre-delivery inspection', '交车前免费检查', '출고 전 무료 점검'),
      t4('Thay dầu miễn phí 1.000 km', 'Free oil change at 1,000 km', '1000公里免费更换机油', '1,000km 무료 엔진오일 교환'),
    ],
    contact: {
      name: 'Vũ Chí Công',
      title: t4('Trưởng phòng bán hàng', 'Sales Manager', '销售经理', '영업 팀장'),
      phone: '096.6633.096',
      email: 'fordlongbien.net@gmail.com',
      websites: 'fordbacninh.net.vn · fordlongbien.net',
    },
  };
}

function g(id, name, tr, price, defaultOn, types = []) {
  return { id, name, tr: { en: tr[0], zh: tr[1], ko: tr[2] }, price, defaultOn, types };
}

function s(id, name, tr, price, defaultOn) {
  return { id, name, tr: { en: tr[0], zh: tr[1], ko: tr[2] }, price, defaultOn };
}
