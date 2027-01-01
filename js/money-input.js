// Ô nhập tiền (input[data-money]): gõ tắt số nhỏ = triệu, hiện mờ phần đuôi ".000.000" ngay sau số,
// gõ đủ số thì tự thêm dấu chấm ngăn cách. Không cảnh báo, không thông báo.
import { fm, parseMoney } from './util.js';

// Phần mờ hiện sau số đang gõ
export function ghostFor(v) {
  const t = String(v || '').trim();
  if (/^\d{1,4}$/.test(t) && Number(t) > 0) return '.000.000';
  const m = t.match(/^(\d{1,4})([.,])(\d{0,3})$/);
  if (m && !(m[2] === '.' && m[3].length === 3) && Number(m[1] + '.' + (m[3] || '0')) > 0) return ` tr = ${fm(parseMoney(t))}`;
  return '';
}

// Định dạng lại khi đang gõ: số từ 5 chữ số trở lên thì thêm dấu chấm; 4 chữ số trở xuống bỏ dấu chấm
export function liveFormat(raw, deleting) {
  if (raw.includes(',')) return raw;
  if (!/^[\d.]+$/.test(raw)) return raw;
  if (!deleting && /^\d{1,4}\.\d{0,2}$/.test(raw)) return raw; // đang gõ số lẻ kiểu 56.5
  const digits = raw.replace(/\./g, '').replace(/^0+(?=\d)/, '');
  if (!digits) return '';
  return digits.length >= 5 ? fm(Number(digits)) : digits;
}

let ghost = null;
// Đặt phần mờ theo toạ độ màn hình, quy đổi về khung chứa ô nhập (không phụ thuộc bàn phím iPhone dời trang)
function setPos(x, y) {
  const host = ghost.parentElement;
  const hr = host.getBoundingClientRect();
  ghost.style.left = x - hr.left - host.clientLeft + host.scrollLeft + 'px';
  ghost.style.top = y - hr.top - host.clientTop + host.scrollTop + 'px';
}
let cur = null;
const canvas = document.createElement('canvas');

function place() {
  if (!cur || !ghost) return;
  if (!cur.isConnected) return clear();
  const el = cur;
  const text = ghostFor(el.value);
  const cs = getComputedStyle(el);
  const basePR = Number(el.dataset.pr);
  if (!text) {
    ghost.style.display = 'none';
    el.style.paddingRight = '';
    return;
  }
  ghost.textContent = text;
  ghost.style.font = `${cs.fontStyle} 600 ${cs.fontSize} ${cs.fontFamily}`;
  ghost.style.display = 'block';
  const w = ghost.offsetWidth;
  const r = el.getBoundingClientRect();
  const bl = parseFloat(cs.borderLeftWidth) || 0;
  const br = parseFloat(cs.borderRightWidth) || 0;
  const pl = parseFloat(cs.paddingLeft) || 0;
  const ctx = canvas.getContext('2d');
  ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  const tw = ctx.measureText(el.value).width;
  const inner = r.width - bl - br - pl - basePR;
  ghost.classList.remove('below');
  if (tw + w > inner) {
    // ô hẹp: hiện số đầy đủ nhỏ ngay dưới ô
    el.style.paddingRight = '';
    ghost.textContent = '= ' + fm(parseMoney(el.value));
    ghost.classList.add('below');
    ghost.style.font = '';
    setPos(r.right - ghost.offsetWidth, r.bottom + 3);
    return;
  }
  let left;
  if (cs.textAlign === 'right' || cs.textAlign === 'end') {
    el.style.paddingRight = basePR + w + 'px';
    left = r.right - br - basePR - w;
  } else {
    left = Math.min(r.left + bl + pl + tw + 1, r.right - br - w);
  }
  setPos(left, r.top + r.height / 2 - ghost.offsetHeight / 2);
}

function clear() {
  if (cur) cur.style.paddingRight = '';
  cur = null;
  if (ghost) ghost.style.display = 'none';
}

export function initMoneyInputs() {
  ghost = document.createElement('span');
  ghost.className = 'money-ghost';

  document.addEventListener('focusin', (e) => {
    const el = e.target;
    if (!el.matches || !el.matches('input[data-money]')) return;
    if (el.dataset.full && el.value === el.dataset.short) el.value = el.dataset.full; // ô viết gọn "85 tr": chạm vào hiện đủ số
    cur = el;
    const host = el.parentElement;
    if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
    host.appendChild(ghost);
    el.style.paddingRight = '';
    el.dataset.pr = parseFloat(getComputedStyle(el).paddingRight) || 0;
    place();
  });
  document.addEventListener('input', (e) => {
    const el = e.target;
    if (el !== cur) return;
    const atEnd = el.selectionStart === el.value.length;
    if (atEnd) {
      const v = liveFormat(el.value, String(e.inputType || '').startsWith('delete'));
      if (v !== el.value) el.value = v;
    }
    place();
  });
  document.addEventListener('focusout', (e) => {
    if (e.target === cur) clear();
    const el = e.target;
    if (!el.matches || !el.matches('input[data-money]')) return;
    // bấm Xong trên bàn phím: hiện ngay đủ số (60 -> 60.000.000) trước khi bấm Lưu
    const v = el.value.trim();
    if (v && (ghostFor(v) || /^[\d.]+$/.test(v))) {
      const n = parseMoney(v);
      if (Number.isFinite(n)) el.value = fm(n);
    }
    if (el.dataset.full && el.value === el.dataset.full) el.value = el.dataset.short;
  });
  // app vẽ lại ngay khi đổi số (ô cũ bị thay, không có focusout): ẩn phần mờ trước
  document.addEventListener('change', (e) => { if (e.target === cur) clear(); }, true);
  document.addEventListener('scroll', place, true);
  window.addEventListener('resize', place);
}
