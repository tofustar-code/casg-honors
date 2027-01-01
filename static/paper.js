// 출력: 같은 내용을 PDF(인쇄)와 한글 파일(hwpx)로 만듭니다. 글은 밖으로 보내지 않고 이 기기에서 바로 만듭니다.
// 내용은 [종류, 값, 더한 값]의 목록입니다. 종류: h1, h2, h3, p, small, li, table(줄 목록, 칸 너비 비율이나 { w, h: 줄 높이 mm, small }), photos(사진 번호 목록), h1c와 pc(가운데), sign(가운데 큰 글), break(새 쪽)
import { btn, dialog, errorLine, h, photo, run, saveFile, tick, toast } from './core.js?v=20270101c';

// title은 글이거나 부를 때마다 글을 돌려주는 함수, controls는 창에 더 보일 칸, wide는 가로 종이입니다
export function paper({ title: named, count, options = [], controls = [], wide, make }) {
  const title = () => (typeof named === 'function' ? named() : named), heading = h('b', {}, title()), inApp = /KAKAOTALK|NAVER\(|Instagram|FBA[NV]/i.test(navigator.userAgent);
  const error = errorLine(), state = h('p', { class: 'hint', role: 'status' }), ticks = options.filter(Boolean).map(([k, t, on]) => tick(t, k, on));
  const build = async () => {
    state.textContent = '만드는 중입니다.';
    try {
      const on = Object.fromEntries(ticks.map((t) => { const x = t.querySelector('input'); return [x.name, x.checked]; })), doc = (await make(on)).filter(Boolean), pics = {};
      const ids = [...new Set(doc.filter((b) => b[0] === 'photos').flatMap((b) => b[1]))], big = ids.length <= 6; // 사진이 많으면 작은 사진으로 가볍게 만듭니다
      let n = 0, lost = 0;
      await Promise.all(ids.map(async (id) => { try { pics[id] = await picture(await photo(id, big)); } catch { lost++; } state.textContent = `사진 ${++n} / ${ids.length}장을 넣는 중입니다.`; }));
      if (lost) toast(`받지 못한 사진 ${lost}장은 빼고 만들었습니다.`);
      return [doc, pics];
    } finally { state.textContent = ''; }
  };
  const d = dialog('출력', h('p', {}, heading), controls, count && h('p', { class: 'hint' }, count), ticks, h('p', { class: 'hint' }, 'PDF는 인쇄 창의 대상에서 ‘PDF로 저장’을 고릅니다. 친구의 이름과 사진이 들어 있으면 다른 곳에 올리지 않습니다.'), inApp && h('p', { class: 'note' }, '카카오톡 같은 앱 안에서는 내려받기와 인쇄가 되지 않을 수 있습니다. 크롬이나 사파리로 열어 주세요.'), state, error,
    h('div', { class: 'actions' }, btn('한글 파일로 받기', (b) => run(b, async () => { const [doc, pics] = await build(), { hwpx } = await hangul(); saveFile(`${title()}.hwpx`, hwpx(title(), doc, pics, wide), 'application/hwp+zip'); d.close(); toast('한글 파일을 내려받았습니다.'); }, error)), btn('PDF·인쇄', (b) => run(b, async () => { const [doc, pics] = await build(); await toPrint(title(), doc, pics, wide); d.close(); setTimeout(() => print(), 60); }, error), 'main')));
  controls.forEach((c) => c.addEventListener('change', () => { heading.textContent = title(); }));
}
// 한글에서 열리도록 webp는 jpg로 바꾸고, 지나치게 큰 사진은 줄입니다
function picture(src) { return new Promise((done, fail) => { const i = new Image(); i.onload = () => {
  const W = i.naturalWidth, H = i.naturalHeight, k = Math.min(1, 1400 / Math.max(W, H)); if (!W) { fail(); return; }
  if (k === 1 && src.startsWith('data:image/jpeg')) { done({ src, w: W, h: H }); return; }
  const c = h('canvas', { width: Math.round(W * k), height: Math.round(H * k) }), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(i, 0, 0, c.width, c.height);
  done({ src: c.toDataURL('image/jpeg', 0.85), w: c.width, h: c.height });
}; i.onerror = fail; i.src = src; }); }

// ---------- PDF·인쇄 ----------
let clear = () => {};
addEventListener('hashchange', () => clear());
async function toPrint(title, doc, pics, wide) {
  clear();
  const sheet = h('div', { class: `paper${wide ? ' wide' : ''}` }, doc.map(([k, v, more]) => k === 'break' ? h('div', { class: 'new-page' }) : k === 'h1c' ? h('h1', { class: 'mid' }, v) : k === 'pc' || k === 'sign' ? h('p', { class: k === 'sign' ? 'mid sign' : 'mid' }, v) : k === 'table' ? h('table', { class: [more?.h && (more.small ? 'cal' : 'tall'), more?.small && 'fixed'].filter(Boolean).join(' ') }, h('thead', {}, h('tr', {}, v[0].map((t) => h('th', {}, t)))), h('tbody', {}, v.slice(1).map((r) => h('tr', {}, r.map((t) => h('td', {}, t))))))
    : k === 'photos' ? h('div', { class: 'pics' }, v.filter((id) => pics[id]).map((id) => h('img', { src: pics[id].src, alt: '' }))) : k === 'small' ? h('p', { class: 'low' }, v) : k === 'li' ? h('p', {}, `• ${v}`) : h(k, {}, v)));
  const name = document.title; // PDF의 파일 이름이 됩니다
  document.body.append(sheet); document.body.classList.add('print-paper'); document.title = title;
  clear = () => { sheet.remove(); document.body.classList.remove('print-paper'); if (document.title === title) document.title = name; clear = () => {}; };
  addEventListener('afterprint', () => clear(), { once: true });
  await Promise.all([...sheet.querySelectorAll('img')].map((i) => i.decode().catch(() => {})));
}

// ---------- 한글 파일 ----------
const hangul = async () => { const F = await import('./hwp-frame.js?v=20270101c'); return { hwpx: (...a) => makeHwpx(F, ...a) }; };
const esc = (t) => String(t).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/[\ud800-\udbff][\udc00-\udfff]|[\ud800-\udfff]/g, (x) => (x.length > 1 ? x : '')).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function makeHwpx(F, title, doc, pics, wide) {
  const I = F.IDS, WIDTH = wide ? 72282 : 47624, MM = 283.465, body = [], images = [];
  const text = (t, c) => (t ? `<hp:run charPrIDRef="${c}"><hp:t>${esc(t)}</hp:t></hp:run>` : `<hp:run charPrIDRef="${c}"/>`), p = (runs, pr) => `<hp:p id="0" paraPrIDRef="${pr}" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0">${runs}</hp:p>`;
  const many = (t, c, pr) => String(t).split('\n').map((l) => p(text(l.trim(), c), pr)).join('');
  let tables = 0;
  function table(rows, more) {
    const ratio = Array.isArray(more) ? more : more.w, tall = Math.round((more.h || 0) * MM), small = more.small;
    const sum = ratio.reduce((a, b) => a + b, 0), w = ratio.map((n) => Math.round((WIDTH * n) / sum)); w[w.length - 1] += WIDTH - w.reduce((a, b) => a + b, 0);
    const cell = (t, r, c) => `<hp:tc name="" header="${r ? 0 : 1}" hasMargin="1" protect="0" editable="0" dirty="0" borderFillIDRef="${r ? I.B : I.BH}"><hp:subList id="" textDirection="HORIZONTAL" lineWrap="BREAK" vertAlign="${r && tall ? 'TOP' : 'CENTER'}" linkListIDRef="0" linkListNextIDRef="0" textWidth="0" textHeight="0" hasTextRef="0" hasNumRef="0">${many(t || '', r ? small ? I.CX : I.CC : I.CCB, small && !r ? I.PM : I.PC)}</hp:subList><hp:cellAddr colAddr="${c}" rowAddr="${r}"/><hp:cellSpan colSpan="1" rowSpan="1"/><hp:cellSz width="${w[c]}" height="${r && tall ? tall : 1900}"/><hp:cellMargin left="600" right="600" top="300" bottom="300"/></hp:tc>`;
    return p(`<hp:run charPrIDRef="${I.C}"><hp:tbl id="${1000 + ++tables}" zOrder="${tables}" numberingType="TABLE" textWrap="TOP_AND_BOTTOM" textFlow="BOTH_SIDES" lock="0" dropcapstyle="None" pageBreak="CELL" repeatHeader="1" rowCnt="${rows.length}" colCnt="${w.length}" cellSpacing="0" borderFillIDRef="${I.B}" noAdjust="0"><hp:sz width="${WIDTH}" widthRelTo="ABSOLUTE" height="${1900 * rows.length + (tall ? (tall - 1900) * (rows.length - 1) : 0)}" heightRelTo="ABSOLUTE" protect="0"/><hp:pos treatAsChar="0" affectLSpacing="0" flowWithText="1" allowOverlap="0" holdAnchorAndSO="0" vertRelTo="PARA" horzRelTo="COLUMN" vertAlign="TOP" horzAlign="LEFT" vertOffset="0" horzOffset="0"/><hp:outMargin left="0" right="0" top="140" bottom="1300"/><hp:inMargin left="600" right="600" top="300" bottom="300"/>${rows.map((r, i) => `<hp:tr>${w.map((_, c) => cell(r[c], i, c)).join('')}</hp:tr>`).join('')}</hp:tbl><hp:t/></hp:run>`, I.PA);
  }
  function pic(x, wide) {
    const n = images.push(['BinData/image' + (images.length + 1) + '.jpg', Uint8Array.from(atob(x.src.split(',')[1]), (c) => c.charCodeAt(0))]);
    const k = Math.min((wide * MM) / x.w, (90 * MM) / x.h), w = Math.round(x.w * k), hh = Math.round(x.h * k), ow = x.w * 75, oh = x.h * 75, zero = 'left="0" right="0" top="0" bottom="0"', matrix = (tag, a, d) => `<hc:${tag} e1="${a}" e2="0" e3="0" e4="0" e5="${d}" e6="0"/>`;
    return `<hp:run charPrIDRef="${I.C}"><hp:pic id="${2000 + n}" zOrder="${100 + n}" numberingType="PICTURE" textWrap="TOP_AND_BOTTOM" textFlow="BOTH_SIDES" lock="0" dropcapstyle="None" href="" groupLevel="0" instid="${3000 + n}" reverse="0"><hp:offset x="0" y="0"/><hp:orgSz width="${ow}" height="${oh}"/><hp:curSz width="${w}" height="${hh}"/><hp:flip horizontal="0" vertical="0"/><hp:rotationInfo angle="0" centerX="${w >> 1}" centerY="${hh >> 1}" rotateimage="1"/><hp:renderingInfo>${matrix('transMatrix', 1, 1)}${matrix('scaMatrix', (w / ow).toFixed(6), (hh / oh).toFixed(6))}${matrix('rotMatrix', 1, 1)}</hp:renderingInfo><hp:imgRect><hc:pt0 x="0" y="0"/><hc:pt1 x="${ow}" y="0"/><hc:pt2 x="${ow}" y="${oh}"/><hc:pt3 x="0" y="${oh}"/></hp:imgRect><hp:imgClip left="0" right="${ow}" top="0" bottom="${oh}"/><hp:inMargin ${zero}/><hp:imgDim dimwidth="${ow}" dimheight="${oh}"/><hc:img binaryItemIDRef="image${n}" bright="0" contrast="0" effect="REAL_PIC" alpha="0"/><hp:effects/><hp:sz width="${w}" widthRelTo="ABSOLUTE" height="${hh}" heightRelTo="ABSOLUTE" protect="0"/><hp:pos treatAsChar="1" affectLSpacing="0" flowWithText="1" allowOverlap="0" holdAnchorAndSO="0" vertRelTo="PARA" horzRelTo="COLUMN" vertAlign="TOP" horzAlign="LEFT" vertOffset="0" horzOffset="0"/><hp:outMargin ${zero}/><hp:shapeComment>사진</hp:shapeComment></hp:pic><hp:t> </hp:t></hp:run>`;
  }
  const STYLE = { h1: [I.CT, I.PT], h2: [I.CH, I.PH], h3: [I.CS, I.PS], p: [I.C, I.P], small: [I.CG, I.PG], h1c: [I.CT, I.PTM], pc: [I.C, I.PPM], sign: [I.CZ, I.PZ] };
  let fresh = false;
  for (const [k, v, more] of doc) {
    if (k === 'break') { fresh = true; continue; }
    const at = body.length;
    if (k === 'table') body.push(table(v, more));
    else if (k === 'photos') { const l = v.map((id) => pics[id]).filter(Boolean); for (let i = 0; i < l.length; i += 2) body.push(p(l.slice(i, i + 2).map((x) => pic(x, l.length === 1 ? 130 : 80)).join(''), I.PC)); }
    else if (k === 'li') body.push(p(text(`•  ${String(v).replace(/\n/g, ' ')}`, I.C), I.PL));
    else body.push(many(v, ...STYLE[k]));
    if (fresh && body.length > at) { body[at] = body[at].replace('pageBreak="0"', 'pageBreak="1"'); fresh = false; }
  }
  const plain = doc.filter((b) => typeof b[1] === 'string').map((b) => b[1]).join('\r\n').slice(0, 1000), now = new Date().toISOString().replace(/\.\d+/, ''), X = '<?xml version="1.0" encoding="UTF-8" standalone="yes" ?>';
  const first = body.join('').replace('<hp:run', () => `<hp:run charPrIDRef="${I.C}">${wide ? F.SETUP.replace('landscape="WIDELY"', 'landscape="NARROWLY"') : F.SETUP}</hp:run><hp:run`);
  return zip([
    ['mimetype', 'application/hwp+zip'], ['version.xml', F.VERSION], ['Contents/header.xml', F.HEADER], ['Contents/section0.xml', `${F.OPEN}${first}</hs:sec>`], ['Preview/PrvText.txt', plain], ['settings.xml', F.SETTINGS],
    ['META-INF/container.xml', `${X}<ocf:container xmlns:ocf="urn:oasis:names:tc:opendocument:xmlns:container" xmlns:hpf="http://www.hancom.co.kr/schema/2011/hpf"><ocf:rootfiles><ocf:rootfile full-path="Contents/content.hpf" media-type="application/hwpml-package+xml"/><ocf:rootfile full-path="Preview/PrvText.txt" media-type="text/plain"/></ocf:rootfiles></ocf:container>`],
    ['META-INF/manifest.xml', `${X}<odf:manifest xmlns:odf="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0"/>`],
    ['Contents/content.hpf', `${X}<opf:package xmlns:opf="http://www.idpf.org/2007/opf/" version="" unique-identifier="" id=""><opf:metadata><opf:title>${esc(title)}</opf:title><opf:language>ko</opf:language><opf:meta name="CreatedDate" content="text">${now}</opf:meta><opf:meta name="ModifiedDate" content="text">${now}</opf:meta></opf:metadata><opf:manifest><opf:item id="header" href="Contents/header.xml" media-type="application/xml"/><opf:item id="section0" href="Contents/section0.xml" media-type="application/xml"/><opf:item id="settings" href="settings.xml" media-type="application/xml"/>${images.map(([href], i) => `<opf:item id="image${i + 1}" href="${href}" media-type="image/jpg" isEmbeded="1"/>`).join('')}</opf:manifest><opf:spine><opf:itemref idref="header" linear="yes"/><opf:itemref idref="section0" linear="yes"/></opf:spine></opf:package>`],
    ...images]);
}
// 압축하지 않고 묶기만 하는 zip. 파일이 조금 크지만 모든 브라우저에서 됩니다
const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
function zip(files) {
  const enc = new TextEncoder(), parts = [], dir = []; let at = 0, size = 0;
  for (const [name, v] of files) {
    const n = enc.encode(name), data = typeof v === 'string' ? enc.encode(v) : v; let c = 0xffffffff; for (const x of data) c = CRC[(c ^ x) & 255] ^ (c >>> 8);
    const head = (sig, extra, tail) => { const b = new DataView(new ArrayBuffer(extra + 30 + tail)); b.setUint32(0, sig, true); let o = 4; if (extra) { b.setUint16(o, 20, true); o += 2; } b.setUint16(o, 20, true); b.setUint16(o + 8, 0x21, true); b.setUint32(o + 10, (c ^ 0xffffffff) >>> 0, true); b.setUint32(o + 14, data.length, true); b.setUint32(o + 18, data.length, true); b.setUint16(o + 22, n.length, true); return b; };
    const local = head(0x04034b50, 0, 0), entry = head(0x02014b50, 2, 14); entry.setUint32(42, at, true);
    parts.push(local, n, data); dir.push(entry, n); at += 30 + n.length + data.length; size += 46 + n.length;
  }
  const end = new DataView(new ArrayBuffer(22)); end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, size, true); end.setUint32(16, at, true);
  return new Blob([...parts, ...dir, end]);
}
