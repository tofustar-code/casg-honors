// 모든 화면이 함께 쓰는 기능
(() => {
  'use strict';
  const cfg = window.CASG_CONFIG || {};
  const BASE = new URL('.', document.currentScript.src).href, V = new URL(document.currentScript.src).search; // V: 주소 뒤의 ?v= 값
  const pic = (name) => BASE + name + V; // 로고 그림
  const DEMO = window.CASG_DEMO || null; // 체험판에서만 있습니다

  // 다른 사이트가 이 화면을 몰래 끼워 넣지 못하게 합니다.
  if (window.top !== window) {
    let same = false;
    try { same = window.top.location.origin === location.origin; } catch { /* 다른 사이트 */ }
    if (!same) { document.documentElement.replaceChildren(); throw new Error('허용되지 않는 화면입니다.'); }
  }

  const $ = (sel, root = document) => root.querySelector(sel);
  // 글자는 항상 텍스트로만 넣어, 회원이 쓴 내용이 코드로 실행되지 않게 합니다.
  function h(tag, props, ...children) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (v == null || v === false) continue;
      if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
      else if (k === 'class') node.className = v;
      else if (k === 'value' || k === 'checked') node[k] = v;
      else node.setAttribute(k, v === true ? '' : v);
    }
    node.append(...children.flat(9).filter((c) => c != null && c !== false && c !== ''));
    return node;
  }
  function svg(tag, props, ...children) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(props || {})) if (v != null) node.setAttribute(k, v);
    node.append(...children);
    return node;
  }
  // 로고의 네 갈래 별
  const star = (cls = 'star') => svg('svg', { viewBox: '0 0 24 24', class: cls, 'aria-hidden': 'true' }, svg('path', { d: 'M12 0 14.6 9.4 24 12 14.6 14.6 12 24 9.4 14.6 0 12 9.4 9.4Z' }));

  // ---------- 이 기기에 남기는 것 ----------
  const KEY = 'casg-token', HOME = 'casg-home', ADMIN = 'casg-admin', NOTES = 'casg-notes', PHOTO_BOX = 'casg-photos';
  const box = {
    get(store, k) { try { return store.getItem(k) || ''; } catch { return ''; } },
    set(store, k, v) { try { if (v) store.setItem(k, v); else store.removeItem(k); } catch { /* 저장 공간 없음 */ } },
  };
  const session = {
    get token() { return box.get(sessionStorage, KEY) || box.get(localStorage, KEY); },
    save(token, keep) { this.clear(); box.set(keep ? localStorage : sessionStorage, KEY, token); },
    clear() { for (const s of [localStorage, sessionStorage]) { box.set(s, KEY); box.set(s, HOME); box.set(s, NOTES); } dropPhotos(); },
    get store() { return box.get(sessionStorage, KEY) ? sessionStorage : localStorage; },
    // 화면을 바로 보여 주려고 마지막 목록을 보관합니다. 로그아웃하면 지웁니다.
    get home() { try { return JSON.parse(box.get(this.store, HOME)); } catch { return null; } },
    set home(v) { if (this.token) box.set(this.store, HOME, JSON.stringify(v)); },
    // 읽은 글도 최근 40개까지 보관해, 다시 열 때 서버를 기다리지 않습니다.
    note(key) { try { return JSON.parse(box.get(this.store, NOTES))[key] || null; } catch { return null; } },
    keepNote(key, v) {
      if (!this.token) return;
      let all = {};
      try { all = JSON.parse(box.get(this.store, NOTES)) || {}; } catch { /* 처음 */ }
      delete all[key]; if (v) all[key] = v;
      const keys = Object.keys(all); for (const k of keys.slice(0, Math.max(0, keys.length - 40))) delete all[k];
      box.set(this.store, NOTES, JSON.stringify(all));
    },
  };
  // 자동 로그인을 고른 기기에서는 받은 사진을 30일 동안 보관합니다. 로그아웃하면 모두 지웁니다.
  const MONTH = 30 * 864e5;
  function dropPhotos() { try { caches.delete(PHOTO_BOX).catch(() => {}); } catch { /* 지원하지 않는 브라우저 */ } }
  const openPhotos = async () => { try { return !DEMO && window.CASG.PHOTOS === 'photos' && box.get(localStorage, KEY) && !box.get(sessionStorage, KEY) ? await caches.open(PHOTO_BOX) : null; } catch { return null; } };
  const photoKey = (kind, id) => new URL(`${kind}/${encodeURIComponent(id)}`, location.href).href;
  async function savedPhoto(kind, id) {
    try {
      const b = await openPhotos(), r = await b?.match(photoKey(kind, id));
      if (!r) return '';
      if (Date.now() - +r.headers.get('x-at') < MONTH) return await r.text();
      b.delete(photoKey(kind, id));
    } catch { /* 서버에서 받습니다 */ }
    return '';
  }
  async function storePhoto(kind, id, data) {
    try {
      const token = session.token, b = await openPhotos();
      if (b && token && token === session.token) await b.put(photoKey(kind, id), new Response(data, { headers: { 'x-at': String(Date.now()) } }));
    } catch { /* 저장 공간이 부족하면 건너뜁니다 */ }
  }
  // 오래된 사진과 500장이 넘는 사진을 한가할 때 지웁니다.
  async function tidyPhotos() {
    try {
      const b = await openPhotos(); if (!b) return;
      const all = await b.keys();
      for (const k of all.slice(0, Math.max(0, all.length - 500))) await b.delete(k);
      for (const k of all.slice(-500)) { const r = await b.match(k); if (r && Date.now() - +r.headers.get('x-at') > MONTH) await b.delete(k); }
    } catch { /* 다음에 다시 */ }
  }
  setTimeout(tidyPhotos, 15000);
  const admin = { get token() { return box.get(sessionStorage, ADMIN); }, set token(v) { box.set(sessionStorage, ADMIN, v); } };

  function deviceName() {
    const ua = navigator.userAgent;
    const os = /iPhone/.test(ua) ? '아이폰' : /iPad/.test(ua) ? '아이패드' : /Android/.test(ua) ? '안드로이드' : /Windows/.test(ua) ? 'Windows PC' : /Mac OS/.test(ua) ? 'Mac' : '기타 기기';
    const app = /KAKAOTALK/i.test(ua) ? '카카오톡' : /Edg\//.test(ua) ? 'Edge' : /Whale\//.test(ua) ? '웨일' : /SamsungBrowser/.test(ua) ? '삼성 인터넷' : /Chrome|CriOS/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : '브라우저';
    return `${os} · ${app}`;
  }

  // ---------- 서버 요청 ----------
  const READS = new Set(['front', 'home', 'post', 'photos', 'growth', 'book', 'help/list', 'board', 'admin/state', 'admin/logs', 'admin/comments', 'admin/photos', 'admin/book']);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const limit = (ms) => { const c = new AbortController(); setTimeout(() => c.abort(), ms); return c.signal; }; // 응답이 끝내 오지 않으면 멈추고 알려 줍니다
  const problem = (message, status) => Object.assign(new Error(message), { status });
  async function api(action, body = {}) {
    if (/login$/.test(action)) body = { ...body, device: deviceName() };
    const payload = JSON.stringify({ action, body, ...(action.startsWith('admin/') ? { admin: admin.token } : { token: session.token }) });
    if (!DEMO && !cfg.SERVER) throw problem('아직 설정이 끝나지 않았습니다. static 폴더의 config.js에 구글 웹 앱 주소를 넣어 주세요.', 503);
    for (let left = READS.has(action) ? 2 : 0; ; left--) { // 내용을 바꾸지 않는 요청만 다시 시도합니다
      let data;
      try {
        if (DEMO) data = await DEMO.call(payload);
        else {
          const res = await fetch(cfg.SERVER, { signal: limit(READS.has(action) ? 60000 : 300000), method: 'POST', body: payload, headers: { 'Content-Type': 'text/plain;charset=utf-8' }, credentials: 'omit', referrerPolicy: 'no-referrer' });
          data = await res.json();
        }
      } catch {
        if (left > 0) { await wait(600 + Math.random() * 1200); continue; }
        throw problem(READS.has(action) ? '서버에 연결하지 못했습니다. 인터넷 연결을 확인해 주세요.' : '처리 결과를 확인하지 못했습니다. 화면을 새로 고쳐 확인해 주세요.', 0);
      }
      if (data.error) throw problem(data.error, data.status);
      return data;
    }
  }

  // ---------- 사진 ----------
  // 여러 장을 묶어 받고, 창을 닫을 때까지 기억합니다.
  const pics = new Map(), queue = { thumb: [], full: [] };
  let timer = 0, busy = 0;
  function pump() {
    timer = 0;
    for (const kind of ['full', 'thumb']) {
      while (busy < 3 && queue[kind].length) {
        const jobs = queue[kind].splice(0, kind === 'full' ? 1 : 8);
        busy++;
        api(window.CASG.PHOTOS, { ids: jobs.map((j) => j.id), full: kind === 'full' })
          .then((r) => jobs.forEach((j) => (r.photos[j.id] ? j.done(r.photos[j.id]) : j.fail(new Error('사진을 찾을 수 없습니다.')))), (e) => jobs.forEach((j) => j.fail(e)))
          .finally(() => { busy--; pump(); });
      }
    }
  }
  function photo(id, full) {
    const kind = full ? 'full' : 'thumb', key = `${kind}:${id}`;
    if (!pics.has(key)) {
      const p = savedPhoto(kind, id).then((saved) => saved || new Promise((done, fail) => { queue[kind].push({ id, done, fail }); timer ||= setTimeout(pump, 30); }).then((d) => { storePhoto(kind, id, d); return d; }));
      p.catch(() => pics.delete(key));
      pics.set(key, p);
    }
    return pics.get(key);
  }
  const keepPhoto = (id, full, thumb) => { pics.set(`full:${id}`, Promise.resolve(full)); pics.set(`thumb:${id}`, Promise.resolve(thumb)); };
  const seen = new IntersectionObserver((list) => {
    for (const e of list) if (e.isIntersecting) { seen.unobserve(e.target); photo(e.target.dataset.photo).then((d) => { if (!e.target.dataset.full) e.target.src = d; }, () => {}); }
  }, { rootMargin: '300px' });
  function photoImg(id, alt = '', full) {
    const img = h('img', { alt, 'data-photo': id });
    seen.observe(img);
    if (full) photo(id, true).then((d) => { img.dataset.full = 1; img.src = d; }, () => {});
    return img;
  }
  // 올리기 전에 크기를 줄입니다. 새로 그리므로 촬영 위치 같은 정보도 함께 지워집니다.
  async function shrink(file) {
    let bmp;
    try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { throw new Error('이 사진은 열 수 없습니다. JPG나 PNG 사진으로 다시 골라 주세요.'); }
    const draw = (max, q) => {
      const k = Math.min(1, max / Math.max(bmp.width, bmp.height)), c = h('canvas', { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) }), x = c.getContext('2d');
      x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(bmp, 0, 0, c.width, c.height);
      return c.toDataURL('image/jpeg', q);
    };
    let data, thumb;
    for (const [m, q] of [[1800, 0.84], [1600, 0.78], [1280, 0.72], [1000, 0.65]]) { data = draw(m, q); if (data.length < 1100000) break; }
    for (const [m, q] of [[480, 0.7], [420, 0.6], [360, 0.5], [280, 0.45]]) { thumb = draw(m, q); if (thumb.length < 44000) break; }
    bmp.close();
    return { data, thumb };
  }

  // 사진 고르기 상자(글쓰기, 활동 기록) : ids 배열을 바로 고칩니다. 첫 사진이 대표 사진입니다.
  function photoPicker(ids, { max, action, changed }) {
    let uploading = 0;
    const strip = h('div', { class: 'strip' }), file = h('input', { type: 'file', accept: 'image/*', multiple: true, class: 'sr', id: 'files', onchange: add });
    const move = (job) => () => { job(); changed?.(); draw(); };
    function draw() {
      strip.replaceChildren(...ids.map((x, i) => h('div', { class: 'shot' }, photoImg(x, `사진 ${i + 1}`), i === 0 && h('span', { class: 'tag gold' }, '대표 사진'),
        h('div', { class: 'shot-tools' }, i > 0 && h('button', { type: 'button', class: 'btn small', onclick: move(() => { ids.splice(i, 1); ids.unshift(x); }) }, '대표로'), h('button', { type: 'button', class: 'btn small', onclick: move(() => ids.splice(i, 1)) }, '빼기')))),
      ...Array.from({ length: uploading }, () => h('div', { class: 'shot wait', role: 'status' }, '올리는 중')),
      ids.length + uploading < max ? h('label', { class: 'shot add', for: 'files' }, star(), h('span', {}, '사진 넣기'), h('small', {}, `${ids.length} / ${max}장`)) : '');
    }
    async function add() {
      const list = [...file.files].slice(0, max - ids.length - uploading);
      if (file.files.length > list.length) toast(`사진은 ${max}장까지 넣을 수 있습니다.`);
      file.value = '';
      uploading += list.length; draw();
      for (const f of list) {
        try { const s = await shrink(f), r = await api(action, s); keepPhoto(r.id, s.data, s.thumb); ids.push(r.id); changed?.(); } catch (e) { toast(e.message); }
        uploading--; draw();
      }
    }
    draw();
    return { nodes: [strip, file], get busy() { return uploading > 0; } };
  }

  // ---------- 알림과 대화 상자 ----------
  let toastTimer;
  function toast(message) {
    $('.toast')?.remove();
    (document.querySelector('dialog[open]') || document.body).append(h('div', { class: 'toast', role: 'status' }, message));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $('.toast')?.remove(), 4000);
  }
  function dialog(title, ...content) {
    const d = h('dialog', {}, title && h('h2', {}, title), content);
    d.addEventListener('close', () => d.remove());
    document.body.append(d);
    d.showModal();
    return d;
  }
  function ask(title, message, yes, danger) {
    return new Promise((done) => {
      let ok = false;
      const d = dialog(title, h('p', {}, message), h('div', { class: 'actions' },
        h('button', { type: 'button', class: 'btn', onclick: () => d.close() }, '취소'),
        h('button', { type: 'button', class: danger ? 'btn danger' : 'btn main', onclick: () => { ok = true; d.close(); } }, yes)));
      d.addEventListener('close', () => done(ok));
    });
  }
  // 버튼을 누르고 기다리는 동안 두 번 누르지 못하게 합니다.
  async function run(button, job, error) {
    if (button.disabled) return undefined;
    if (error) error.hidden = true;
    button.disabled = true; button.setAttribute('aria-busy', 'true');
    try { return await job(); } catch (e) {
      if (error) { error.textContent = e.message; error.hidden = false; error.scrollIntoView({ block: 'nearest' }); } else toast(e.message);
      if (e.status === 401) dispatchEvent(new CustomEvent('casg:out', { detail: e.message }));
      return undefined;
    } finally { button.disabled = false; button.removeAttribute('aria-busy'); }
  }

  // ---------- 표시 ----------
  const ROLE = { student: '학생', parent: '보호자', staff: '교직원' };
  const day = (d) => `${+d.slice(0, 4)}. ${+d.slice(5, 7)}. ${+d.slice(8, 10)}.`;
  const dayMs = (ms) => { const d = new Date(ms); return `${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}.`; };
  const clock = (ms) => `${dayMs(ms)} ${new Date(ms).toTimeString().slice(0, 5)}`;
  const schoolYear = (date) => (+date.slice(5, 7) >= 3 ? +date.slice(0, 4) : +date.slice(0, 4) - 1);
  const cohortName = (c) => `${c} 입학`;
  const byline = (u) => (u.role === 'staff' ? `${u.name} 선생님` : u.role === 'parent' ? `${u.name} 보호자` : u.name);
  const pinField = (label, name, auto) => h('label', { class: 'field' }, h('span', {}, label), h('input', { name, class: 'pin', type: 'password', inputmode: 'numeric', pattern: '\\d{4}', maxlength: 4, autocomplete: auto, required: true, title: '숫자 4자리' }));
  const errorLine = () => h('p', { class: 'error', role: 'alert', hidden: true });

  // 관리자가 바꿀 수 있는 글 : [기본 글, 이름, 설명]. 최대 글자 수는 서버(Code.gs의 SITE)와 같게 둡니다.
  const WORDS = {
    slogan: ['선택받은 오늘, 가능성을 이끄는 내일', '표어', '로그인 화면의 로고 아래에 나옵니다.', 40],
    values: ['Curiosity · Ambition · Self-leadership · Growth', '표어 아래 글', '', 60],
    ask: ['무엇을 배웠나요?', '이야기를 부탁하는 말', '아직 이야기를 쓰지 않은 학생에게 ‘행사 이름에서’ 뒤에 이어 나옵니다.', 40],
    calm: ['오늘도 한 걸음 성장하고 있어요', '다 쓴 학생에게 하는 말', '학생 이름 뒤에 이어 나옵니다.', 60],
    welcome: ['반갑습니다', '보호자와 교직원에게 하는 말', '이름 뒤에 이어 나옵니다.', 40],
    intro: ['', '첫 화면 소개 글', '인사 아래에 나옵니다. 비우면 나오지 않습니다.', 120],
    stories: ['활동 이야기', '이야기 목록', '', 12], notice: ['공지사항', '공지사항', '', 12], activity: ['활동 기록', '활동 기록', '', 12], growth: ['성장 기록', '성장 기록', '', 12],
    foot: ['천안서여자중학교 서여 아너스', '맨 아래 글', '', 60],
  };
  const word = (site, key) => site?.[key] || WORDS[key][0];
  const FRONT = 'casg-front';
  const front = { get: () => { try { return JSON.parse(box.get(localStorage, FRONT)) || {}; } catch { return {}; } }, set: (v) => box.set(localStorage, FRONT, JSON.stringify({ slogan: v?.slogan || '', values: v?.values || '' })) };

  // PHOTOS: 사진을 받는 요청 이름. 관리자 화면에서는 'admin/photos'로 바꿉니다.
  window.CASG = { PHOTOS: 'photos', WORDS, word, front, photoPicker, cfg, BASE, V, pic, DEMO, $, h, svg, star, session, admin, api, photo, photoImg, keepPhoto, shrink, toast, dialog, ask, run, ROLE, day, dayMs, clock, schoolYear, cohortName, byline, pinField, errorLine };
})();
