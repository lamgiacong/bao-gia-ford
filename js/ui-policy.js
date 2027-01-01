// Tab Chính sách: dán tin nhắn Zalo -> app đọc -> anh duyệt -> lưu. Sửa tay, từ viết tắt, lịch sử.
import { store } from './store.js';
import { ic, fm, ftr, esc, dm, dmy, todayISO, uid, toast, parseMoney } from './util.js';
import { parsePolicy, normalize } from './parse.js';
import { currentPolicy, versionLabel, findVersion } from './calc.js';

let app;
const db = () => store.db;
let draft = null; // kết quả đọc tin nhắn đang chờ duyệt
let pasteText = '';

function versionOptions(selected, candidates = []) {
  const d = db();
  let h = `<option value="">— Chọn phiên bản —</option>`;
  if (candidates.length) {
    h += `<optgroup label="Gợi ý">${candidates.map((id) => `<option value="${id}" ${id === selected ? 'selected' : ''}>${esc(versionLabel(d, findVersion(d, id)))}</option>`).join('')}</optgroup>`;
  }
  for (const l of d.lines) {
    const vs = d.versions.filter((v) => v.lineId === l.id && !candidates.includes(v.id));
    if (vs.length) h += `<optgroup label="${esc(l.name)}">${vs.map((v) => `<option value="${v.id}" ${v.id === selected ? 'selected' : ''}>${esc(l.name)} ${esc(v.name)}</option>`).join('')}</optgroup>`;
  }
  h += `<option value="__skip" ${selected === '__skip' ? 'selected' : ''}>Bỏ qua dòng này</option>`;
  return h;
}

function tagsHtml(tags) {
  return (tags || []).map((t) => `<span class="tg">${esc(t)}</span>`).join(' ');
}

function renderDraft() {
  const d = db();
  const ok = draft.rows.filter((r) => r.versionId && r.versionId !== '__skip' && r.status === 'ok').length;
  const warn = draft.rows.filter((r) => r.status !== 'ok').length;
  let h = `<div class="sum"><div>Đọc được<b>${draft.rows.length}</b></div><div>Khớp<b>${ok}</b></div><div class="${warn ? 'w' : ''}">Cần xem<b>${warn}</b></div></div>`;
  h += `<div class="card"><div class="label">${ic('calendar')}Ngày áp dụng<span class="r"><input type="date" data-bind="draftDate" value="${draft.date || todayISO()}" style="border:1px solid #d5d9e2;border-radius:8px;padding:4px 6px;font-size:14px"></span></div>`;
  draft.rows.forEach((r, i) => {
    const v = r.versionId && r.versionId !== '__skip' ? findVersion(d, r.versionId) : null;
    const old = v ? currentPolicy(d, v.id) : null;
    const st = r.status === 'ok' ? '' : r.status === 'warn' ? 'w' : 'u';
    h += `<div class="pr"><div class="st ${st}">${ic(r.status === 'ok' ? 'check' : 'warn')}</div><div class="bd">
      <div class="src">${esc(r.part && r.part !== r.text ? `${r.text}` : r.text)}</div>
      <div class="out">${v ? `<b>${esc(versionLabel(d, v))}</b>` : r.versionId === '__skip' ? '<b>Bỏ qua</b>' : '<b>?</b>'} · giảm <span class="d">${ftr(r.discount)}</span>
        ${old ? `<span class="o">(cũ ${ftr(old.discount)} · ${dm(old.date)})</span>` : ''} ${tagsHtml(r.tags)}</div>
      ${r.note ? `<div class="warn">${esc(r.note)}</div>` : ''}
      ${r.status !== 'ok' || r.picked ? `<select data-bind="pick" data-i="${i}">${versionOptions(r.versionId, r.candidates)}</select>` : ''}
    </div>${r.status === 'ok' && !r.picked ? `<button class="iconbtn blue" style="align-self:flex-start" data-act="repick" data-i="${i}" aria-label="Đổi xe">${ic('edit')}</button>` : ''}</div>`;
  });
  h += `</div>`;
  const missing = d.versions.filter((v) => !draft.rows.some((r) => r.versionId === v.id));
  if (missing.length) {
    h += `<div class="card"><div class="label">${ic('clock')}Không có trong tin nhắn, giữ chính sách cũ</div><div class="note" style="margin-top:0">${missing.map((v) => {
      const p = currentPolicy(d, v.id);
      return `${esc(versionLabel(d, v))}${p ? ` (${ftr(p.discount)})` : ''}`;
    }).join(' · ')}</div></div>`;
  }
  h += `<div class="btns"><button class="btn ghost" data-act="cancelDraft">Huỷ</button><button class="btn" data-act="saveDraft">${ic('save')}Lưu chính sách ${dm(draft.date || todayISO())}</button></div>`;
  return h;
}

// Chính sách gần nhất trước ngày `date` của phiên bản xe
function prevPolicy(d, versionId, date) {
  const sorted = [...d.policies].filter((p) => p.date < date && p.items[versionId]).sort((a, b) => (a.date < b.date ? 1 : -1));
  return sorted.length ? { ...sorted[0].items[versionId], date: sorted[0].date } : null;
}

function renderCurrent() {
  const d = db();
  let h = '';
  for (const l of d.lines) {
    const vs = d.versions.filter((v) => v.lineId === l.id);
    if (!vs.length) continue;
    h += `<div class="card"><div class="label">${ic('car')}${esc(l.name)}</div>`;
    for (const v of vs) {
      const p = currentPolicy(d, v.id);
      const prev = p ? prevPolicy(d, v.id, p.date) : null;
      let cls = '';
      let cmp = '';
      if (p && prev && prev.discount !== p.discount) {
        const more = p.discount > prev.discount; // giảm nhiều hơn lần trước
        cls = more ? 'more' : 'less';
        cmp = ` (<span class="ar ${more ? 'd' : 'u'}">${more ? '▼' : '▲'}</span><b class="k">${ftr(Math.abs(p.discount - prev.discount))}</b>)`;
      } else if (p && prev) cmp = ' · không đổi';
      const short = p && p.discount ? ftr(p.discount) : '';
      // quà mới có so với lần trước: xanh lá
      const newTags = p && prev ? (p.tags || []).filter((t) => !(prev.tags || []).includes(t)) : [];
      if (newTags.length) cmp = cmp.replace(' · không đổi', ' ·') + ` <span class="nw">+ ${esc(newTags.join(', '))}</span>`;
      h += `<div class="prow"><div class="nm">${esc(v.name)}<small>${p ? `CS ${dm(p.date)}${cmp}` : 'Chưa có'}</small></div>
        <input class="num mdisc ${cls}" inputmode="decimal" data-money data-bind="manDiscount" data-id="${v.id}" value="${short}" data-short="${short}" data-full="${p && p.discount ? fm(p.discount) : ''}" placeholder="0" aria-label="Giảm giá">
        <input class="num ${newTags.length ? 'gnew' : ''}" style="width:110px;text-align:left" data-bind="manTags" data-id="${v.id}" value="${esc(p ? (p.tags || []).join(', ') : '')}" placeholder="Quà">
      </div>`;
    }
    h += `</div>`;
  }
  return h;
}

function render() {
  if (draft) return renderDraft();
  const d = db();
  const sub = store.ui.policySub || 'paste';
  let h = `<div class="subtabs">${[['paste', 'Dán tin nhắn'], ['current', 'Đang áp dụng'], ['alias', 'Từ viết tắt'], ['history', 'Lịch sử']].map(([k, n]) => `<button data-act="sub" data-k="${k}" class="${sub === k ? 'on' : ''}">${n}</button>`).join('')}</div>`;
  if (sub === 'paste') {
    h += `<div class="card"><div class="label">${ic('copy')}Dán tin nhắn chính sách từ Zalo</div>
      <textarea class="paste" id="pasteBox" placeholder="TP cập nhật giá ngày 18/12.&#10;- XLS AT 4x2 max 80tr tặng lót&#10;- Terri trend 105tr ksc ...">${esc(pasteText)}</textarea>
      <div class="btns"><button class="btn ghost" data-act="pasteClip">${ic('clipboard')}Dán</button><button class="btn" data-act="parse">${ic('refresh')}Đọc tin nhắn</button></div>
      <div class="note">App tự nhận tên xe, số tiền giảm, quà tặng. Xe không có trong tin nhắn giữ chính sách cũ. Dòng chưa nhận ra anh chọn xe một lần, lần sau app tự nhớ.</div></div>`;
  } else if (sub === 'current') {
    h += `<div class="note" style="margin:0 2px 8px">Sửa trực tiếp: giảm giá (gõ tắt 56 = 56.000.000) và quà (cách nhau dấu phẩy, ví dụ: KSC, BHTV, Lót thùng, PK 5tr). Thay đổi được lưu thành chính sách ngày hôm nay.</div>` + renderCurrent();
  } else if (sub === 'alias') {
    h += `<div class="card"><div class="label">${ic('car')}Tên xe viết tắt</div><div class="alias">${d.aliases.map(([a, b], i) => `<span><b>${esc(a)}</b> = ${esc(b)}<button class="iconbtn" data-act="delAlias" data-k="aliases" data-i="${i}">${ic('close')}</button></span>`).join('')}</div>
      <div class="r2"><input class="num wide" id="aA" placeholder="Viết tắt (vd: terri)"><input class="num wide" id="aB" placeholder="Đầy đủ (vd: territory)"><button class="btn sm" style="flex:none" data-act="addAlias" data-k="aliases">${ic('plus')}</button></div></div>
      <div class="card"><div class="label">${ic('gift')}Quà viết tắt</div><div class="alias">${d.giftAliases.map(([a, b], i) => `<span><b>${esc(a)}</b> = ${esc(b)}<button class="iconbtn" data-act="delAlias" data-k="giftAliases" data-i="${i}">${ic('close')}</button></span>`).join('')}</div>
      <div class="r2"><input class="num wide" id="gA" placeholder="Viết tắt (vd: lót)"><input class="num wide" id="gB" placeholder="Tên quà (vd: Lót thùng)"><button class="btn sm" style="flex:none" data-act="addAlias" data-k="giftAliases">${ic('plus')}</button></div>
      <div class="note">KSC tự tích Phim cách nhiệt, Sàn da, Camera hành trình. BHTV tự bật "Tặng" bảo hiểm thân vỏ.</div></div>
      <div class="card"><div class="label">${ic('save')}Câu app đã nhớ</div>${Object.keys(d.learned).length ? Object.entries(d.learned).map(([k, id]) => {
        const v = findVersion(d, id);
        return `<div class="item"><div class="name">"${esc(k)}"<small>${v ? esc(versionLabel(d, v)) : '(đã xoá)'}</small></div><button class="iconbtn red" data-act="delLearned" data-k="${esc(k)}">${ic('trash')}</button></div>`;
      }).join('') : '<div class="note">Chưa có.</div>'}</div>`;
  } else {
    const ps = [...d.policies].sort((a, b) => (a.date < b.date ? 1 : -1));
    h += `<div class="card">${ps.length ? ps.map((p) => `<div class="hist"><div class="body"><div class="t">Chính sách ${dmy(p.date)}</div><div class="c">${Object.keys(p.items).length} phiên bản</div></div><button class="iconbtn blue" data-act="viewPolicy" data-id="${p.id}">${ic('eye')}</button><button class="iconbtn red" data-act="delPolicy" data-id="${p.id}">${ic('trash')}</button></div>`).join('') : '<div class="empty">Chưa có chính sách</div>'}</div>`;
  }
  return h;
}

function header() {
  const d = db();
  const dates = d.policies.map((p) => p.date).sort();
  const last = dates[dates.length - 1];
  return { title: draft ? 'Duyệt chính sách' : 'Chính sách bán hàng', sub: last ? `Mới nhất: ${dmy(last)}` : 'Chưa có chính sách' };
}

function upsertPolicy(date, items) {
  const d = db();
  let p = d.policies.find((x) => x.date === date);
  if (!p) {
    p = { id: 'p' + date.replace(/-/g, '') + uid().slice(0, 3), date, items: {} };
    d.policies.push(p);
  }
  Object.assign(p.items, items);
  return p;
}

function saveDraft() {
  const d = db();
  const items = {};
  for (const r of draft.rows) {
    if (!r.versionId || r.versionId === '__skip') continue;
    items[r.versionId] = { discount: r.discount, tags: r.tags };
    if (r.picked) d.learned[r.key] = r.versionId;
  }
  const unresolved = draft.rows.filter((r) => !r.versionId).length;
  if (unresolved && !confirm(`Còn ${unresolved} dòng chưa chọn xe, các dòng này sẽ bị bỏ qua. Lưu tiếp?`)) return;
  const date = draft.date || todayISO();
  upsertPolicy(date, items);
  store.save();
  // báo giá đang mở: cập nhật lại theo chính sách mới
  const qq = store.ui.quote;
  if (qq && qq.usePolicy && items[qq.versionId]) qq.discount = items[qq.versionId].discount;
  store.saveUi();
  toast(`Đã lưu chính sách ${dm(date)}: ${Object.keys(items).length} phiên bản`);
  draft = null;
  pasteText = '';
  store.ui.policySub = 'current';
}

function onAct(act, el) {
  const d = db();
  const pb = document.getElementById('pasteBox');
  if (pb) pasteText = pb.value;
  switch (act) {
    case 'sub':
      store.ui.policySub = el.dataset.k;
      store.saveUi();
      break;
    case 'pasteClip':
      if (navigator.clipboard && navigator.clipboard.readText) {
        navigator.clipboard.readText().then((t) => {
          pasteText = t;
          app.render();
        }).catch(() => toast('Anh chạm giữ vào ô và chọn Dán'));
      } else toast('Anh chạm giữ vào ô và chọn Dán');
      return;
    case 'parse': {
      pasteText = document.getElementById('pasteBox').value;
      if (!pasteText.trim()) return toast('Anh dán tin nhắn vào ô trước');
      draft = parsePolicy(pasteText, d);
      if (!draft.rows.length) {
        draft = null;
        return toast('Không tìm thấy dòng nào có số tiền giảm (vd: 80tr)');
      }
      if (!draft.date) draft.date = todayISO();
      document.getElementById('view').scrollTop = 0;
      break;
    }
    case 'repick':
      draft.rows[Number(el.dataset.i)].picked = true;
      break;
    case 'cancelDraft':
      draft = null;
      break;
    case 'saveDraft':
      saveDraft();
      break;
    case 'addAlias': {
      const k = el.dataset.k;
      const a = document.getElementById(k === 'aliases' ? 'aA' : 'gA').value.trim();
      const b = document.getElementById(k === 'aliases' ? 'aB' : 'gB').value.trim();
      if (!a || !b) return toast('Anh nhập đủ 2 ô');
      d[k].push([k === 'aliases' ? normalize(a) : a, k === 'aliases' ? normalize(b) : b]);
      store.save();
      break;
    }
    case 'delAlias':
      d[el.dataset.k].splice(Number(el.dataset.i), 1);
      store.save();
      break;
    case 'delLearned':
      delete d.learned[el.dataset.k];
      store.save();
      break;
    case 'delPolicy': {
      const p = d.policies.find((x) => x.id === el.dataset.id);
      if (!p || !confirm(`Xoá chính sách ngày ${dmy(p.date)}?`)) return;
      d.policies = d.policies.filter((x) => x !== p);
      store.save();
      break;
    }
    case 'viewPolicy': {
      const p = d.policies.find((x) => x.id === el.dataset.id);
      app.openSheet({
        title: `Chính sách ${dmy(p.date)}`,
        render: () => `<div class="card">${Object.entries(p.items).map(([id, it]) => {
          const v = findVersion(d, id);
          return `<div class="prow"><div class="nm">${v ? esc(versionLabel(d, v)) : id}</div><b>${ftr(it.discount)}</b> ${tagsHtml(it.tags)}</div>`;
        }).join('')}</div>`,
      });
      return;
    }
    default:
      return;
  }
  app.render();
}

function onChange(bind, el) {
  const d = db();
  if (bind === 'pick') {
    const r = draft.rows[Number(el.dataset.i)];
    r.versionId = el.value || null;
    r.picked = true;
    if (r.versionId) r.status = 'ok';
  } else if (bind === 'draftDate') {
    draft.date = el.value;
  } else if (bind === 'manDiscount' || bind === 'manTags') {
    const id = el.dataset.id;
    const cur = currentPolicy(d, id) || { discount: 0, tags: [] };
    const item = { discount: cur.discount, tags: [...(cur.tags || [])] };
    if (bind === 'manDiscount') {
      const t = el.value.trim();
      item.discount = t ? parseMoney(t) : 0;
    } else item.tags = el.value.split(',').map((s) => s.trim()).filter(Boolean);
    upsertPolicy(todayISO(), { [id]: item });
    store.save();
    toast('Đã lưu');
  } else return;
  app.render();
}

export default {
  init(a) {
    app = a;
  },
  header,
  render,
  onAct,
  onChange,
};
