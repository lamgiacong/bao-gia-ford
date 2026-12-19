// Đọc tin nhắn chính sách bán hàng dán từ Zalo. Chạy offline, theo quy tắc.

const M = 1_000_000;

const STOP = new Set([
  'giam', 'max', 'tong', 'ban', 'moi', 'tang', 'may', 'xang', 'dau', 'cac', 'mau', 'gia', 'nhu', 'nhau',
  'tu', 'den', 'con', 'la', 'va', 'xe', 'chi', 'tien', 'mat', 'toi', 'da', 'muc', 'km', 'khuyen', 'mai',
  'ho', 'tro', 'duoc', 'them', 'cho', 'phien',
]);

export function normalize(s) {
  return String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

function tokenize(text, aliasMap) {
  return normalize(text)
    .replace(/[+()!?;:"“”]/g, ' ')
    .split(/[\s,]+/)
    .map((t) => t.replace(/^[.\-]+|[.\-]+$/g, ''))
    .filter(Boolean)
    .map((t) => aliasMap.get(t) || t);
}

function aliasMapOf(db) {
  return new Map((db.aliases || []).map(([a, b]) => [normalize(a), normalize(b)]));
}

function versionIndex(db, aliasMap) {
  return db.versions.map((v) => {
    const line = db.lines.find((l) => l.id === v.lineId);
    const nameTokens = tokenize([v.name, ...(v.keywords || [])].join(' '), aliasMap);
    const lineTokens = tokenize(line ? line.name : '', aliasMap);
    return { id: v.id, lineId: v.lineId, nameTokens: new Set(nameTokens), lineTokens: new Set(lineTokens) };
  });
}

// Tách tin nhắn thành từng dòng: xuống dòng hoặc gạch đầu dòng " - "
export function splitLines(text) {
  return String(text || '')
    .split(/\r?\n|(?:^|\s)[-•*]\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function parseDate(text, now = new Date()) {
  const m = normalize(text).match(/ngay\s*(\d{1,2})\s*[/.\-]\s*(\d{1,2})(?:\s*[/.\-]\s*(\d{2,4}))?/);
  if (!m) return null;
  let y = m[3] ? Number(m[3]) : now.getFullYear();
  if (y < 100) y += 2000;
  const mm = String(Number(m[2])).padStart(2, '0');
  const dd = String(Number(m[1])).padStart(2, '0');
  return `${y}-${mm}-${dd}`;
}

const MONEY = /(\d+(?:[.,]\d+)?)\s*(tr|trieu|ty)(?![a-z])/;

function parseGifts(after, db) {
  let rest = ' ' + normalize(after).replace(/[+.,;:()]/g, ' ').replace(/\s+/g, ' ') + ' ';
  const tags = [];
  // "tặng 5tr pk" -> "PK 5tr"
  rest = rest.replace(/(\d+(?:[.,]\d+)?)\s*(?:tr|trieu)\s*(?:pk|phu kien)\b/g, (_, n) => {
    tags.push(`PK ${n.replace('.', ',')}tr`);
    return ' ';
  });
  const aliases = [...(db.giftAliases || [])]
    .map(([a, b]) => [normalize(a), b])
    .sort((x, y) => y[0].length - x[0].length);
  for (const [a, label] of aliases) {
    const re = new RegExp(`(^|\\s)${a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=\\s)`, 'g');
    if (re.test(rest)) {
      if (!tags.includes(label)) tags.push(label);
      rest = rest.replace(re, ' ');
    }
  }
  const left = rest.split(' ').filter((t) => t && !STOP.has(t) && !['qua', 'kem', 'goi'].includes(t));
  return { tags, unknown: left.join(' ') };
}

function scoreVersions(tokens, index, lineId) {
  const pool = lineId ? index.filter((x) => x.lineId === lineId) : index;
  const scored = pool.map((x) => {
    let hit = 0;
    for (const t of tokens) if (x.nameTokens.has(t)) hit++;
    return { id: x.id, hit, ratio: x.nameTokens.size ? hit / x.nameTokens.size : 0 };
  });
  scored.sort((a, b) => b.hit - a.hit || b.ratio - a.ratio);
  return scored;
}

export function learnKey(text) {
  return normalize(text).replace(/[^a-z0-9.\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

/**
 * Trả về { date, rows: [{ text, versionId, candidates, discount, tags, status, note }] }
 * status: 'ok' | 'warn' (có xe nhưng nên kiểm tra) | 'unknown' (chưa biết xe nào)
 */
export function parsePolicy(text, db, now = new Date()) {
  const aliasMap = aliasMapOf(db);
  const index = versionIndex(db, aliasMap);
  const lineTokens = new Map();
  for (const l of db.lines) for (const t of tokenize(l.name, aliasMap)) lineTokens.set(t, l.id);

  const date = parseDate(text, now);
  const rows = [];

  for (const raw of splitLines(text)) {
    const norm = normalize(raw);
    const m = norm.match(MONEY);
    if (!m) continue; // dòng tiêu đề hoặc không có số tiền
    let amount = Number(m[1].replace(',', '.'));
    amount = m[2] === 'ty' ? amount * 1000 * M : amount * M;
    // vị trí trong chuỗi gốc trùng với chuỗi đã bỏ dấu (cùng độ dài ký tự sau NFD? không chắc) -> cắt theo chuỗi đã chuẩn hoá
    const before = norm.slice(0, m.index);
    const after = norm.slice(m.index + m[0].length);
    const { tags, unknown } = parseGifts(after, db);

    // "Eve active, sport" -> 2 phần, phần sau kế thừa dòng xe của phần trước
    const parts = before.split(',');
    let inheritedLine = null;
    for (const part of parts) {
      const tokens = tokenize(part, aliasMap).filter((t) => !STOP.has(t));
      let lineId = null;
      const rest = [];
      for (const t of tokens) {
        if (lineTokens.has(t)) lineId = lineTokens.get(t);
        else rest.push(t);
      }
      if (!lineId) lineId = inheritedLine;
      else inheritedLine = lineId;
      if (!rest.length && !tokens.length) continue;

      const key = learnKey(part.trim() || raw);
      const row = { text: raw.trim(), part: part.trim(), key, discount: amount, tags, versionId: null, candidates: [], status: 'ok', note: '' };
      if (unknown) row.note = `Quà chưa rõ: "${unknown}"`;

      const learned = db.learned && db.learned[key];
      if (learned && db.versions.some((v) => v.id === learned)) {
        row.versionId = learned;
        rows.push(row);
        continue;
      }

      const scored = scoreVersions(rest, index, lineId);
      const best = scored[0];
      if (!best || best.hit === 0) {
        row.status = 'unknown';
        row.candidates = (lineId ? scored : []).map((s) => s.id);
        row.note = 'Chưa nhận ra phiên bản, anh chọn giúp';
      } else {
        const ties = scored.filter((s) => s.hit === best.hit && s.ratio === best.ratio);
        row.versionId = best.id;
        row.candidates = scored.filter((s) => s.hit > 0).map((s) => s.id);
        if (ties.length > 1) {
          row.status = 'warn';
          row.note = 'Có nhiều phiên bản khớp, anh kiểm tra lại';
        } else if (unknown) {
          row.status = 'warn';
        }
      }
      rows.push(row);
    }
  }
  return { date, rows };
}
