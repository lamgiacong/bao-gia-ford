// Khung app: thanh tab, chuyển màn hình, bảng trượt (sheet), xử lý sự kiện chung.
import { store } from './store.js';
import { ic, esc } from './util.js';
import quote from './ui-quote.js';
import policy from './ui-policy.js';
import loan from './ui-loan.js';
import data, { promptBackup } from './ui-data.js';
import history from './ui-history.js';
import { initMoneyInputs } from './money-input.js';

const VIEWS = { quote, policy, loan, data, history };
const TABS = [
  ['quote', 'doc', 'Báo giá'],
  ['policy', 'tag', 'Chính sách'],
  ['loan', 'bank', 'Trả góp'],
  ['data', 'database', 'Dữ liệu'],
  ['history', 'clock', 'Lịch sử'],
];

export const app = {
  tab: 'quote',
  sheet: null, // { title, render(), onAct, onChange, footer() }
  go(tab) {
    this.tab = tab;
    store.ui.tab = tab;
    store.saveUi();
    document.getElementById('view').scrollTop = 0;
    this.render();
  },
  render() {
    const v = VIEWS[this.tab];
    const head = v.header ? v.header() : { title: '', sub: '' };
    document.getElementById('appbar').innerHTML = `<div><h1>${esc(head.title)}</h1>${head.sub ? `<div class="sub">${esc(head.sub)}</div>` : ''}</div>${head.action || ''}`;
    const view = document.getElementById('view');
    const top = view.scrollTop;
    view.innerHTML = v.render();
    view.scrollTop = top;
    const bar = document.getElementById('bar');
    const barHtml = v.bar ? v.bar() : '';
    bar.innerHTML = barHtml;
    bar.style.display = barHtml ? '' : 'none';
    document.getElementById('tabbar').innerHTML = TABS.map(([id, icon, name]) => `<button data-tab="${id}" class="${id === this.tab ? 'on' : ''}"><span class="ti">${ic(icon)}${id === 'data' && store.backupDue() ? '<span class="dot"></span>' : ''}</span>${name}</button>`).join('');
    if (this.sheet) this.renderSheet();
  },
  openSheet(sheet) {
    this.sheet = sheet;
    this.renderSheet();
  },
  closeSheet() {
    this.sheet = null;
    document.getElementById('sheet').innerHTML = '';
  },
  renderSheet() {
    const s = this.sheet;
    const host = document.getElementById('sheet');
    const body = host.querySelector('.sb');
    const top = body ? body.scrollTop : 0;
    host.innerHTML = `<div class="sheet-bg" data-sheet-bg><div class="sheet">
      <div class="sh"><b>${esc(s.title)}</b><button class="iconbtn" data-act="sheet-close">${ic('close')}</button></div>
      <div class="sb">${s.render()}</div>${s.footer ? `<div class="sf">${s.footer()}</div>` : ''}</div></div>`;
    const nb = host.querySelector('.sb');
    if (nb) nb.scrollTop = top;
    if (s.after) s.after(host);
  },
};

function currentHandler(target) {
  return target.closest('#sheet') && app.sheet ? app.sheet : VIEWS[app.tab];
}

function init() {
  store.load();
  app.tab = VIEWS[store.ui.tab] ? store.ui.tab : 'quote';
  const root = document.getElementById('app');

  document.addEventListener('click', (e) => {
    const tab = e.target.closest('[data-tab]');
    if (tab) return app.go(tab.dataset.tab);
    if (e.target.matches('[data-sheet-bg]')) return app.closeSheet();
    const el = e.target.closest('[data-act]');
    if (!el) return;
    if (el.dataset.act === 'sheet-close') return app.closeSheet();
    const h = currentHandler(el);
    if (h && h.onAct) h.onAct(el.dataset.act, el, e);
  });
  document.addEventListener('change', (e) => {
    const el = e.target;
    if (!el.dataset || !el.dataset.bind) return;
    const h = currentHandler(el);
    if (h && h.onChange) h.onChange(el.dataset.bind, el, e);
  });
  // Bấm "Xong"/Enter trên bàn phím iPhone: rời ô nhập để lưu
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.matches('input')) e.target.blur();
  });
  document.addEventListener('focusin', (e) => {
    if (e.target.matches && e.target.matches('input[inputmode="numeric"], input[inputmode="decimal"]')) setTimeout(() => e.target.select && e.target.select(), 0);
  });

  initMoneyInputs();
  // iPhone (app ngoài màn hình chính): khung hiển thị ngắn hơn màn hình, chân trang bị hở phía dưới.
  // Đo chiều cao thật của màn hình và kéo khung app xuống sát đáy.
  // App mở từ màn hình chính luôn phủ cả màn hình, nên lấy thẳng kích thước màn hình theo chiều đang cầm.
  const fitFull = () => {
    const standalone = navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
    if (!standalone) return;
    const portrait = window.matchMedia ? matchMedia('(orientation: portrait)').matches : window.innerHeight >= window.innerWidth;
    const full = portrait ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height);
    const vv = window.visualViewport;
    if (vv && vv.height < full - 200) return; // đang mở bàn phím: giữ nguyên
    document.documentElement.style.setProperty('--fullh', full + 'px');
    document.documentElement.classList.add('fullh');
    const a = document.activeElement;
    if (!(a && a.matches && a.matches('input, textarea, select')) && (window.scrollY || document.body.scrollTop)) window.scrollTo(0, 0);
  };
  // iPhone cập nhật kích thước chậm sau khi xoay: đo lại vài lần
  const refit = () => [50, 250, 600, 1200].forEach((t) => setTimeout(fitFull, t));
  fitFull();
  window.addEventListener('resize', refit);
  window.addEventListener('orientationchange', refit);
  if (window.matchMedia) matchMedia('(orientation: portrait)').addEventListener?.('change', refit);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refit(); });
  // iPhone: bàn phím đóng lại mà trang vẫn bị đẩy lên (chân trang cao, trống phía dưới) -> kéo về đúng chỗ
  const resetScroll = () => {
    const a = document.activeElement;
    if (a && a.matches && a.matches('input, textarea, select')) return;
    if (window.scrollY || document.documentElement.scrollTop || document.body.scrollTop) window.scrollTo(0, 0);
  };
  document.addEventListener('focusout', () => setTimeout(resetScroll, 80));
  if (window.visualViewport) window.visualViewport.addEventListener('resize', () => setTimeout(resetScroll, 80));
  for (const v of Object.values(VIEWS)) if (v.init) v.init(app);
  app.render();
  if (store.backupPrompt()) setTimeout(promptBackup, 600);

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}

init();
