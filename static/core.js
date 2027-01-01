// 모든 화면이 함께 쓰는 기능
import { SCHOOL_NAMES, SERVER } from './config.js?v=20270101c';

export { SCHOOL_NAMES };
export const PAGE = '20270101c'; // 화면 파일의 판. 고칠 때 모든 ?v= 값, sw.js의 VERSION과 함께 바꿉니다
export const NEED = 3; // 이 화면에 맞는 서버 판(Code.gs의 VERSION)

// 다른 사이트가 이 화면을 몰래 끼워 넣지 못하게 합니다.
if (window.top !== window) { document.documentElement.replaceChildren(); throw new Error('허용되지 않는 화면입니다.'); }

export const $ = (sel, root = document) => root.querySelector(sel);
// 글자는 항상 텍스트로만 넣어, 회원이 쓴 내용이 코드로 실행되지 않게 합니다.
export function h(tag, props, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (k === 'class') node.className = v;
    else if (k === 'value' || k === 'checked') node[k] = v;
    else node.setAttribute(k, v === true ? '' : v);
  }
  return fill(node, children);
}
// 비어 있는 값(없음, false)은 글자로 찍히지 않게 걸러 냅니다.
export function fill(node, ...children) {
  node.replaceChildren(...children.flat(9).filter((c) => c != null && c !== false && c !== ''));
  return node;
}
export function svg(tag, props, ...children) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(props || {})) if (v != null) node.setAttribute(k, v);
  node.append(...children);
  return node;
}
const PATHS = {
  home: 'M4 11 12 4l8 7v9h-5v-6H9v6H4z', board: 'M5 4h14v16H5zM8.5 9h7M8.5 13h7M8.5 17h4', event: 'M4 6h16v14H4zM4 10.5h16M8.5 3.5v4M15.5 3.5v4', photo: 'M4 5h16v14H4zM4 16l5-5 4 4 2.5-2.5L20 17M15.5 9.5h.01',
  story: 'M12 3.5l2.1 6.4 6.4 2.1-6.4 2.1L12 20.5l-2.1-6.4L3.5 12l6.4-2.1z', alumni: 'M3 9.5 12 5l9 4.5-9 4.5zM7 11.6V16c1.4 1.3 3 2 5 2s3.6-.7 5-2v-4.4M21 9.5V15', book: 'M4 5.5c3-1 5.5-.8 8 1 2.5-1.8 5-2 8-1V19c-3-1-5.5-.8-8 1-2.5-1.8-5-2-8-1zM12 6.5V20', talk: 'M4 5h16v11H11l-4.5 4v-4H4z', growth: 'M12 20v-9M12 12c0-4-3-6-7-6 0 4 3 6 7 6zM12 14.5c0-3.5 3-5.5 7-5.5 0 3.5-3 5.5-7 5.5z',
  link: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6', more: 'M4 7h16M4 12h16M4 17h16', check: 'M5 12.5l4.5 4.5L19 7.5', people: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3 20c0-3.6 2.6-6 6-6s6 2.4 6 6M16 4.5a3.5 3.5 0 0 1 0 6.3M17.5 14.4c2.2.7 3.5 2.7 3.5 5.6',
};
export const icon = (name) => svg('svg', { viewBox: '0 0 24 24', class: 'icon', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', 'aria-hidden': 'true' }, svg('path', { d: PATHS[name] || PATHS.board }));
export const menuIcon = (m) => (m.type === 'board' ? { photo: 'photo', talk: 'talk' }[m.look] || 'board' : m.type);

// ---------- 이 기기에 남기는 것 ----------
// 자동 접속을 고르면 localStorage, 아니면 창을 닫을 때 사라지는 sessionStorage에 둡니다. 로그아웃하면 모두 지웁니다.
const KEY = 'casg-token', HOME = 'casg-home3', NOTES = 'casg-notes3', DRAFT = 'casg-draft:', ADMIN = 'casg-admin', PHOTO_BOX = 'casg-pics', WHO = 'casg-who';
export const box = {
  get(store, k) { try { return store.getItem(k) || ''; } catch { return ''; } },
  set(store, k, v) { try { if (v) store.setItem(k, v); else store.removeItem(k); return true; } catch { return false; } },
  json(store, k, basic = null) { try { return JSON.parse(box.get(store, k)) ?? basic; } catch { return basic; } },
};
export const admin = { get token() { return box.get(sessionStorage, ADMIN); }, set token(v) { box.set(sessionStorage, ADMIN, v); } };
function forget(store) { try { for (const k of Object.keys(store)) if (k.startsWith('casg-') && ![ADMIN, WHO].includes(k)) store.removeItem(k); } catch { /* 저장 공간 없음 */ } }
function dropPhotos() { try { caches.delete(PHOTO_BOX).catch(() => {}); } catch { /* 지원하지 않는 브라우저 */ } }
export const session = {
  get token() { return box.get(sessionStorage, KEY) || box.get(localStorage, KEY); },
  get kept() { return !admin.token && !box.get(sessionStorage, KEY) && !!box.get(localStorage, KEY); }, // 자동 접속 기기
  get store() { return this.kept ? localStorage : sessionStorage; },
  save(token, keep) { this.clear(); box.set(keep ? localStorage : sessionStorage, KEY, token); if (keep) navigator.storage?.persist?.().catch(() => {}); },
  clear() { forget(localStorage); forget(sessionStorage); dropPhotos(); },
  // 화면을 바로 보여 주려고 마지막 첫 화면과 읽은 글 60개를 보관합니다.
  get home() { return box.json(this.store, HOME); },
  set home(v) { if (this.token || admin.token) box.set(this.store, HOME, JSON.stringify(v)); },
  note: (key) => box.json(session.store, NOTES, {})[key] || null,
  keepNote(key, v) { this.keepNotes({ [key]: v }); },
  keepNotes(list) {
    const all = box.json(this.store, NOTES, {});
    for (const [key, v] of Object.entries(list)) { delete all[key]; if (v) all[key] = v; }
    const keys = Object.keys(all); for (const k of keys.slice(0, Math.max(0, keys.length - 60))) delete all[k];
    if (!box.set(this.store, NOTES, JSON.stringify(all))) box.set(this.store, NOTES, JSON.stringify(list)); // 공간이 모자라면 방금 본 것만 남깁니다
  },
  // 쓰다 만 글: 창을 잘못 닫아도 이어서 쓸 수 있습니다.
  draft: (key) => box.json(session.store, DRAFT + key),
  keepDraft(key, v) { box.set(this.store, DRAFT + key, v ? JSON.stringify(v) : ''); },
};
export const lastWho = { get: () => box.json(localStorage, WHO, {}), set: (v) => box.set(localStorage, WHO, JSON.stringify(v)) }; // 구분과 입학연도만. 이름은 남기지 않습니다

function deviceName() {
  const ua = navigator.userAgent;
  const os = /iPhone/.test(ua) ? '아이폰' : /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? '아이패드' : /Android/.test(ua) ? '안드로이드' : /Windows/.test(ua) ? 'Windows PC' : /Mac OS/.test(ua) ? 'Mac' : '기타 기기';
  const app = /KAKAOTALK/i.test(ua) ? '카카오톡' : /Edg\//.test(ua) ? 'Edge' : /Whale\//.test(ua) ? '웨일' : /SamsungBrowser/.test(ua) ? '삼성 인터넷' : /Chrome|CriOS/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : '브라우저';
  return `${os} · ${app}`;
}

// ---------- 서버 요청 ----------
const READS = new Set(['front', 'home', 'post', 'photos', 'growth', 'book', 'help/list', 'members', 'event/people', 'event/form/get', 'out/month', 'out/cert', 'admin/photos', 'report/list', 'ahead', 'keep', 'admin/state', 'admin/logs', 'admin/health', 'admin/backup']);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const problem = (message, status) => Object.assign(new Error(message), { status });
export async function api(action, body = {}) {
  if (/login$/.test(action)) body = { ...body, device: deviceName() };
  if (!SERVER) throw problem('아직 설정이 끝나지 않았습니다. static 폴더의 config.js에 구글 웹 앱 주소를 넣어 주세요.', 503);
  const payload = JSON.stringify({ action, v: NEED, body, ...(admin.token && !['join', 'login', 'logout', 'front'].includes(action) ? { admin: admin.token } : { token: session.token }) }), reads = READS.has(action);
  for (let left = reads ? 2 : 0; ; left--) { // 내용을 바꾸지 않는 요청만 다시 시도합니다
    let data;
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), reads ? 45000 : 120000);
    try {
      const res = await fetch(SERVER, { signal: stop.signal, method: 'POST', body: payload, headers: { 'Content-Type': 'text/plain;charset=utf-8' }, credentials: 'omit', referrerPolicy: 'no-referrer' });
      data = await res.json();
    } catch {
      if (left > 0) { await wait(600 + Math.random() * 1200); continue; }
      throw problem(navigator.onLine === false ? '인터넷에 연결되어 있지 않습니다.' : reads ? '서버에 연결하지 못했습니다. 인터넷 연결을 확인해 주세요.' : '처리 결과를 확인하지 못했습니다. 화면을 새로 고쳐 확인해 주세요.', 0);
    } finally { clearTimeout(timer); }
    if (data.error) throw problem(data.error, data.status);
    if (!reads) dispatchEvent(new Event('casg:changed')); // 첫 화면의 숫자를 다시 셉니다
    return data;
  }
}

// ---------- 사진 ----------
// 여러 장을 묶어 받고, 창을 닫을 때까지 기억합니다. 자동 접속 기기에서는 30일 동안 보관합니다.
const MONTH = 30 * 864e5, pics = new Map(), queue = { thumb: [], full: [] };
let timer = 0, busy = 0;
const openPhotos = async () => { try { return session.kept ? await caches.open(PHOTO_BOX) : null; } catch { return null; } };
const photoKey = (kind, id) => new URL(`photo/${kind}/${encodeURIComponent(id)}`, location.href).href;
async function savedPhoto(kind, id) {
  try {
    const b = await openPhotos(), r = await b?.match(photoKey(kind, id));
    if (r && Date.now() - +r.headers.get('x-at') < MONTH) return await r.text();
  } catch { /* 서버에서 받습니다 */ }
  return '';
}
async function storePhoto(kind, id, data) {
  try { const b = await openPhotos(); await b?.put(photoKey(kind, id), new Response(data, { headers: { 'x-at': String(Date.now()) } })); } catch { /* 저장 공간이 부족하면 건너뜁니다 */ }
}
setTimeout(async () => { // 오래된 사진과 400장이 넘는 사진을 한가할 때 지웁니다
  try {
    const b = await openPhotos(); if (!b) return;
    const all = await b.keys();
    for (const k of all.slice(0, Math.max(0, all.length - 400))) await b.delete(k);
    for (const k of all.slice(-400)) { const r = await b.match(k); if (r && Date.now() - +r.headers.get('x-at') > MONTH) await b.delete(k); }
  } catch { /* 다음에 다시 */ }
}, 15000);
function pump() {
  timer = 0;
  for (const kind of ['full', 'thumb']) while (busy < 3 && queue[kind].length) {
    const jobs = queue[kind].splice(0, kind === 'full' ? 1 : 8);
    busy++;
    api('photos', { ids: jobs.map((j) => j.id), full: kind === 'full' })
      .then((r) => jobs.forEach((j) => (r.photos[j.id] ? j.done(r.photos[j.id]) : j.fail(new Error('사진을 찾을 수 없습니다.')))), (e) => jobs.forEach((j) => j.fail(e)))
      .finally(() => { busy--; pump(); });
  }
}
export function photo(id, full) {
  const kind = full ? 'full' : 'thumb', key = `${kind}:${id}`;
  if (!pics.has(key)) {
    const p = savedPhoto(kind, id).then((saved) => saved || new Promise((done, fail) => { queue[kind].push({ id, done, fail }); timer ||= setTimeout(pump, 30); }).then((d) => { storePhoto(kind, id, d); return d; }));
    p.catch(() => pics.delete(key));
    pics.set(key, p);
  }
  return pics.get(key);
}
const seen = new IntersectionObserver((list) => {
  for (const e of list) if (e.isIntersecting) { seen.unobserve(e.target); photo(e.target.dataset.photo).then((d) => { if (!e.target.dataset.full) e.target.src = d; }, () => e.target.classList.add('lost')); }
}, { rootMargin: '300px' });
export function photoImg(id, alt = '', full) {
  const img = h('img', { alt, 'data-photo': id, decoding: 'async' });
  seen.observe(img);
  if (full) photo(id, true).then((d) => { img.dataset.full = 1; img.src = d; }, () => {});
  return img;
}
// 올리기 전에 크기를 줄입니다. 새로 그리므로 촬영 위치 같은 정보도 함께 지워집니다.
// 관리자가 고른 크기: [긴 쪽 길이, 파일 크기 목표]. 서버(Code.gs의 PHOTO_BYTES)와 같게 둡니다
export const PHOTO = { small: [1024, 130000], normal: [1280, 240000], large: [1600, 450000] };
async function openPicture(file) { // createImageBitmap이 못 여는 사진(예전 아이폰 등)은 img로 한 번 더 엽니다
  try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { /* 아래에서 다시 */ }
  const url = URL.createObjectURL(file), i = new Image();
  try { i.src = url; await i.decode(); if (!i.naturalWidth) throw 0; return i; } catch { throw new Error('이 사진은 열 수 없습니다. JPG나 PNG 사진으로 다시 골라 주세요.'); } finally { setTimeout(() => URL.revokeObjectURL(url), 30000); }
}
let webp = null; // 같은 화질에서 jpg보다 작은 webp로 저장할 수 있는 브라우저인지
const canWebp = () => (webp ??= h('canvas', { width: 1, height: 1 }).toDataURL('image/webp').startsWith('data:image/webp'));
export async function shrink(file, size) {
  const bmp = await openPicture(file), [max, most] = PHOTO[size] || PHOTO[session.home?.features?.photo] || PHOTO.normal, kind = canWebp() ? 'image/webp' : 'image/jpeg';
  const draw = (max, q) => {
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height)), c = h('canvas', { width: Math.max(1, Math.round(bmp.width * k)), height: Math.max(1, Math.round(bmp.height * k)) }), x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(bmp, 0, 0, c.width, c.height);
    const d = c.toDataURL(kind, q); c.width = c.height = 0; return d; // 아이폰은 쓴 캔버스를 비워야 메모리가 모자라지 않습니다
  };
  let data, thumb;
  for (const [k, q] of [[1, 0.8], [1, 0.72], [1, 0.62], [0.85, 0.62], [0.7, 0.58], [0.5, 0.5]]) { data = draw(Math.round(max * k), q); if (data.length * 0.75 < most) break; }
  for (const [m, q] of [[480, 0.68], [420, 0.6], [360, 0.5], [280, 0.45], [200, 0.4]]) { thumb = draw(m, q); if (thumb.length < 32000) break; }
  bmp.close?.();
  return { data, thumb };
}
// 사진 고르기 상자: list 배열을 바로 고칩니다. 첫 사진이 대표 사진입니다.
export function photoPicker(list, max, changed) {
  let uploading = 0;
  const strip = h('div', { class: 'strip' }), file = h('input', { type: 'file', accept: 'image/*', multiple: true, class: 'sr', id: 'files', onchange: add });
  const move = (job) => () => { job(); changed?.(); draw(); };
  function draw() {
    fill(strip, ...list.map((x, i) => h('div', { class: 'shot' }, photoImg(x, `사진 ${i + 1}`), h('div', { class: 'shot-tools' },
      i > 0 && h('button', { type: 'button', onclick: move(() => { list.splice(i, 1); list.unshift(x); }) }, '대표로'), h('button', { type: 'button', onclick: move(() => list.splice(i, 1)) }, '빼기')))),
    ...Array.from({ length: uploading }, () => h('div', { class: 'shot wait', role: 'status' }, '올리는 중')),
    list.length + uploading < max ? h('label', { class: 'shot add', for: 'files' }, icon('photo'), h('span', {}, '사진 넣기'), h('small', {}, `${list.length} / ${max}장`)) : '');
  }
  async function add() {
    const files = [...file.files], now = files.slice(0, max - list.length - uploading);
    if (files.length > now.length) toast(`사진은 ${max}장까지 넣을 수 있습니다.`);
    file.value = ''; uploading += now.length; draw();
    for (const f of now) {
      try { const s = await shrink(f), r = await api('photo/add', s); pics.set(`full:${r.id}`, Promise.resolve(s.data)); pics.set(`thumb:${r.id}`, Promise.resolve(s.thumb)); list.push(r.id); changed?.(); } catch (e) { toast(e.message); }
      uploading--; draw();
    }
  }
  draw();
  return { nodes: [strip, file], get busy() { return uploading > 0; } };
}

// ---------- 알림과 대화 상자 ----------
let toastTimer;
export function toast(message) {
  $('.toast')?.remove();
  ([...document.querySelectorAll('dialog[open]')].pop() || document.body).append(h('div', { class: 'toast', role: 'status' }, message));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('.toast')?.remove(), 4000);
}
export function dialog(title, ...content) {
  const d = h('dialog', { 'aria-label': title }, h('div', { class: 'dialog-top' }, h('h2', {}, title), h('button', { type: 'button', class: 'close', 'aria-label': '닫기', onclick: () => d.close() }, '×')), content);
  d.addEventListener('close', () => d.remove());
  document.body.append(d);
  d.showModal();
  return d;
}
export function ask(title, message, yes, danger) {
  return new Promise((done) => {
    let ok = false;
    const d = dialog(title, h('p', { class: 'words' }, message), h('div', { class: 'actions' },
      h('button', { type: 'button', class: 'btn', onclick: () => d.close() }, '취소'),
      h('button', { type: 'button', class: danger ? 'btn danger' : 'btn main', onclick: () => { ok = true; d.close(); } }, yes)));
    d.addEventListener('close', () => done(ok));
  });
}
// 버튼을 누르고 기다리는 동안 두 번 누르지 못하게 합니다. 성공하면 결과를, 실패하면 undefined를 돌려줍니다.
export async function run(button, job, error) {
  if (button?.disabled) return undefined;
  if (error) error.hidden = true;
  if (button) { button.disabled = true; button.setAttribute('aria-busy', 'true'); }
  try { return await job(); } catch (e) {
    if (e.status === 401) dispatchEvent(new CustomEvent('casg:out', { detail: e.message }));
    if (error) { error.textContent = e.message; error.hidden = false; error.scrollIntoView({ block: 'nearest' }); } else toast(e.message);
    return undefined;
  } finally { if (button) { button.disabled = false; button.removeAttribute('aria-busy'); } }
}
export const btn = (label, job, cls = '', props = {}) => h('button', { type: 'button', class: `btn ${cls}`.trim(), ...props, onclick: (e) => job(e.currentTarget) }, label);
export const field = (label, control, hint) => h('label', { class: 'field' }, h('span', {}, label), control, hint && h('small', {}, hint));
export const tick = (label, name, on, hint) => h('label', { class: 'tick' }, h('input', { type: 'checkbox', name, checked: !!on }), h('span', {}, label, hint && h('small', {}, hint)));
export const select = (name, list, now, props = {}) => { const s = h('select', { name, ...props }, list.map(([v, t]) => h('option', { value: v }, t))); s.value = now ?? list[0]?.[0]; if (s.selectedIndex < 0) s.selectedIndex = 0; return s; };
export const pinField = (label, name, auto) => h('label', { class: 'field' }, h('span', {}, label), h('input', { name, class: 'pin', type: 'password', inputmode: 'numeric', pattern: auto === 'current-password' ? '\\d{4}|\\d{6}' : '\\d{6}', maxlength: 6, autocomplete: auto, required: true, title: '숫자 6자리' }));
export const errorLine = () => h('p', { class: 'error', role: 'alert', hidden: true });
export const chips = (list, now, pickOne, label) => h('div', { class: 'chips', role: 'group', 'aria-label': label }, list.map(([v, t]) => h('button', { type: 'button', class: 'chip', 'aria-pressed': String(v === now), onclick: () => pickOne(v) }, t)));
// 출력 창은 누를 때 불러옵니다
// 관리자가 '기능'에서 켜고 끈 것. all: 모두, staff: 교직원만, off: 끔. 확인서와 보고서는 행사를 맡은 선생님이 씁니다
export const FEATURE_WORDS = { certTitle: ['활동 참여 확인서', 30], certText: ['위 학생은 서여 아너스(CASG HONORS) 활동에 아래와 같이 참여하였음을 확인합니다.', 300], certSign: ['', 60], calFoot: ['', 200] };
export const featureWord = (data, k) => data.features?.[k] || FEATURE_WORDS[k][0];
export function canUse(data, key) {
  const mode = (data.features || {})[key], ev = data.menus.find((m) => m.type === 'event');
  if (key === 'cert' || key === 'report') return !!ev && !!mode && mode !== 'off' && (!!ev.manage || (key === 'cert' && mode === 'all' && data.me.role === 'student'));
  return mode === 'all' || (mode === 'staff' && data.me.role === 'staff');
}
export const openPaper = (b, ...a) => run(b, async () => (await import('./paper.js?v=20270101c')).paper(...a));
export function saveFile(name, text, type) {
  const a = h('a', { href: URL.createObjectURL(new Blob([text], { type })), download: name.replace(/[\\/:*?"<>|]/g, '') });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
// 엑셀에서 수식으로 바뀌지 않게 앞에 작은따옴표를 붙입니다.
const cell = (v) => { let s = String(v ?? ''); if (/^[=+\-@\t]/.test(s)) s = `'${s}`; return `"${s.replace(/"/g, '""')}"`; };
export const saveTable = (name, rows) => saveFile(`${name}.csv`, '\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\r\n'), 'text/csv');

// ---------- 표시 ----------
export const ROLE = { student: '학생', parent: '보호자', staff: '교직원' };
const WEEK = '일월화수목금토';
export const todayText = () => new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10); // 한국 날짜
export const weekday = (d) => WEEK[new Date(`${d}T00:00:00Z`).getUTCDay()];
export const day = (d) => `${+d.slice(0, 4)}.\u00a0${+d.slice(5, 7)}.\u00a0${+d.slice(8, 10)}.`;
export const shortDay = (d) => `${+d.slice(5, 7)}월 ${+d.slice(8, 10)}일(${weekday(d)})`;
export const dayMs = (ms) => day(new Date(ms + 9 * 36e5).toISOString().slice(0, 10));
export const clock = (ms) => `${dayMs(ms)} ${new Date(ms + 9 * 36e5).toISOString().slice(11, 16)}`;
export function ago(ms) {
  const m = Math.floor((Date.now() - ms) / 60000);
  return m < 1 ? '방금' : m < 60 ? `${m}분 전` : m < 1440 ? `${Math.floor(m / 60)}시간 전` : m < 10080 ? `${Math.floor(m / 1440)}일 전` : dayMs(ms);
}
// 입학연도로 지금 학년을 셉니다. 3월에 저절로 올라갑니다.
export function grade(cohort, year) { const g = year - cohort + 1; return g < 1 ? '예비 1학년' : g <= 3 ? `${g}학년` : '졸업생'; }
export const cohortName = (c, year) => `${c} 입학${year ? ` · ${grade(c, year)}` : ''}`;
export const byline = (u) => (u.role === 'staff' && u.name !== '관리자' ? `${u.name} 선생님` : u.role === 'parent' ? `${u.name} 보호자님` : u.name);
export const cohorts = (year, month) => { const top = month >= 11 || month <= 2 ? year + 1 : year; return Array.from({ length: 15 }, (_, i) => top - i); }; // 졸업생도 가입하므로 넉넉하게 보입니다. 겨울에는 새 학년도 입학생도 고릅니다
export const out = { target: '_blank', rel: 'noopener noreferrer' };

// 네 가지 가치. CASG라는 이름의 뜻입니다
export const VALUES = [
  { key: 'C', en: 'Curiosity', ko: '호기심' }, { key: 'A', en: 'Ambition', ko: '도전' }, { key: 'S', en: 'Self-leadership', ko: '자기주도' }, { key: 'G', en: 'Growth', ko: '성장' },
];
export const QUESTION_HINTS = ['언제, 어디에서, 누구와 무엇을 했는지 적어요.', '그때 본 것, 들은 말, 내 마음을 떠올려 보세요.', '전에는 몰랐는데 이제 알게 된 것을 적어요.', '작은 실천 한 가지여도 좋아요.'];
// 관리자가 바꿀 수 있는 글: [기본 글, 이름, 설명, 최대 글자 수]. 최대 글자 수는 서버(Code.gs의 SITE)와 같게 둡니다.
export const WORDS = {
  slogan: ['선택받은 오늘, 가능성을 이끄는 내일', '표어', '로그인 화면과 회원 카드에 나옵니다.', 40],
  values: ['Curiosity · Ambition · Self-leadership · Growth', '표어 아래 글', '', 60],
  foot: ['천안서여자중학교 서여 아너스', '맨 아래 글', '모든 화면의 맨 아래와 출력물에 나옵니다.', 60],
  joinGuide: ['', '가입 안내 글', '가입 신청 화면에 나옵니다. 비우면 나오지 않습니다.', 200],
  ask: ['무엇을 배웠나요?', '이야기를 부탁하는 말', '아직 이야기를 쓰지 않은 학생에게 행사 이름 뒤에 이어 나옵니다.', 40],
  calm: ['오늘도 한 걸음 성장하고 있어요', '다 쓴 학생에게 하는 말', '학생 이름 아래에 나옵니다.', 60],
  welcome: ['반갑습니다', '보호자, 교직원, 졸업생에게 하는 말', '이름 아래에 나옵니다.', 40],
  intro: ['', '첫 화면 소개 글', '인사 아래에 나옵니다. 비우면 나오지 않습니다.', 120],
  notice: ['', '급한 알림', '모든 화면 맨 위에 나옵니다. 비우면 나오지 않습니다.', 300],
  reacts: ['멋져요, 공감해요, 응원해요, 배웠어요', '공감 단추 네 개', '쉼표로 나누어 네 개를 적습니다.', 60],
  q1: ['무엇을 했나요?', '이야기 첫째 물음', '', 60], q2: ['가장 기억에 남는 순간은 언제였나요?', '이야기 둘째 물음', '', 60], q3: ['새로 알게 되거나 배운 것은 무엇인가요?', '이야기 셋째 물음', '성장기록의 ‘배운 것’에 모입니다.', 60], q4: ['다음에 해 보고 싶은 것은 무엇인가요?', '이야기 넷째 물음', '성장기록의 ‘다음 도전’에 모입니다.', 60],
  says: ['질문하고 탐구했다, 새로운 일에 도전했다, 스스로 참여하고 책임을 다했다, 어제보다 성장했다', '자기 점검 네 문장', '호기심, 도전, 자기주도, 성장 차례로 쉼표로 나누어 적습니다.', 120],
  gradAsk: ['졸업을 축하합니다. 서여 아너스의 인연은 졸업한 뒤에도 이어집니다. 계속 함께하면 내 이야기와 성장기록을 그대로 볼 수 있고, 후배의 물음에 답하고, 모임 소식을 받을 수 있습니다.', '졸업생에게 처음 보이는 글', '', 300],
  gradCan: ['학교생활 이야기, 공부 방법 나누기, 진로 이야기, 후배와의 대화 참여, 행사 도움', '선배가 도울 수 있는 일 다섯 가지', '쉼표로 나누어 다섯 개를 적습니다.', 120],
  privacyWhat: ['이름, 구분, 입학연도, 자녀 이름(보호자), 직접 쓴 글과 기록, 올린 사진. 핀번호는 알아볼 수 없게 바꾸어 보관합니다.', '모으는 것', '가입 신청 화면의 개인정보 안내입니다.', 400],
  privacyUse: ['서여 아너스 활동 안내와 신청, 활동 기록, 성장책 만들기. 처음 쓴 기록과 자기 점검, 목표는 본인과 연결된 보호자, 담당 선생님만 봅니다.', '쓰는 곳', '', 300],
  privacyKeep: ['재학 중에 보관하고, 졸업한 뒤에는 본인이 ‘이어서 함께하기’에 동의한 때에만 계속 보관합니다. 탈퇴하거나 정리를 부탁하면 지웁니다. 안전을 위해 만든 사본은 약 석 달 안에 지워집니다.', '보관 기간', '', 400],
  privacyGrad: ['모으는 것: 이름, 입학연도, 지금까지 쓴 글과 기록, 직접 적은 근황과 연락처. 쓰는 곳: 졸업생 소식, 후배와의 나눔, 모임 안내. 보관: 본인이 그만두겠다고 할 때까지. 동의하지 않아도 되고, 동의한 뒤에도 언제든 그만둘 수 있습니다. 연락처는 본인과 졸업생 담당 선생님만 봅니다.', '졸업생 개인정보 안내', '', 400],
};
// 관리자 화면에서 글을 묶어 보여 주는 순서
export const WORD_GROUPS = { '로그인 화면': ['slogan', 'values', 'foot', 'joinGuide'], '첫 화면': ['ask', 'calm', 'welcome', 'intro', 'notice'], '이야기 쓰기': ['q1', 'q2', 'q3', 'q4', 'says', 'reacts'], 졸업생: ['gradAsk', 'gradCan', 'privacyGrad'], '가입할 때 보는 개인정보 안내': ['privacyWhat', 'privacyUse', 'privacyKeep'] };
export const questions = (site) => ['q1', 'q2', 'q3', 'q4'].map((k) => word(site, k));
export const word = (site, key) => site?.[key] || WORDS[key][0];
// 쉼표로 나눈 이름들. 모자라면 처음 이름으로 채웁니다
export const wordList = (site, key) => { const now = word(site, key).split(',').map((t) => t.trim()); return WORDS[key][0].split(', ').map((t, i) => now[i] || t); };
// 첫 화면에 차례로 보일 메뉴. 관리자가 정하지 않았으면 행사, 공지, 이야기, 활동 기록, 선배, 나눔 순서입니다
export const HOME_TYPES = ['board', 'event', 'story', 'alumni'];
export function homeMenus(site, menus) {
  const can = menus.filter((m) => !m.hidden && HOME_TYPES.includes(m.type));
  if (Array.isArray(site.home)) return site.home.map((id) => can.find((m) => m.id === id)).filter(Boolean);
  const look = (l) => can.find((m) => m.type === 'board' && m.look === l), type = (t) => can.find((m) => m.type === t);
  return [type('event'), look('list'), type('story'), look('photo'), type('alumni'), look('talk')].filter(Boolean);
}
// 화면이 이상할 때: 이 사이트가 기기에 둔 화면 파일만 지우고 새로 받습니다. 로그인과 쓰던 글은 그대로입니다
export async function refreshFiles() {
  for (const k of await caches.keys().catch(() => [])) if (/^casg-(files|site)/.test(k)) await caches.delete(k);
  await (await navigator.serviceWorker?.getRegistration())?.unregister();
  location.reload();
}

// 로고와 네 갈래 별
export const pic = (name) => `static/${name}?v=${PAGE}`;
export const logo = (white) => h('img', { class: 'logo', src: pic(white ? 'logo-white.webp' : 'logo.webp'), alt: '서여 아너스 CASG HONORS', width: white ? 220 : 98, height: white ? 112 : 50 });
export const STAR = 'M12 0 14.6 9.4 24 12 14.6 14.6 12 24 9.4 14.6 0 12 9.4 9.4Z';
export const star = (cls = 'star') => svg('svg', { viewBox: '0 0 24 24', class: cls, 'aria-hidden': 'true' }, svg('path', { d: STAR }));
// 화면 파일을 기기에 보관하는 일꾼(sw.js). 앱으로 열었을 때도 등록합니다.
if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
