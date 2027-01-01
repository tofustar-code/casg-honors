// 서여 아너스 화면: 로그인, 첫 화면, 게시판, 이야기 목록, 행사와 신청.
// 이야기 쓰기는 story.js, 성장 기록은 growth.js, 졸업생은 alumni.js, 책은 book.js, 회원 관리는 members.js에서 그때 불러옵니다.
import { $, NEED, PAGE, ROLE, admin, ago, api, ask, box, btn, byline, canUse, chips, cohortName, cohorts, day, dialog, errorLine, field, fill, h, homeMenus, icon, lastWho, logo, menuIcon, openPaper, out, photo, photoImg, photoPicker, pinField, questions, refreshFiles, run, saveFile, select, session, shortDay, star, svg, tick, toast, todayText, weekday, word, wordList } from './core.js?v=20270101c';

const root = $('#app');
let data = null, main = null, leave = null; // leave: 쓰던 글이 있을 때 다른 곳으로 가기 전에 부르는 함수
const go = (hash) => { location.hash = hash; };
const boss = () => data.me.role === 'staff';
const menuOf = (id) => data.menus.find((m) => m.id === id), typeMenu = (t) => data.menus.find((m) => m.type === t && !m.hidden);
const nameOf = (u) => h('b', {}, byline(u), u.role === 'student' ? h('small', {}, ` ${u.cohort} 입학${u.grad ? ' · 졸업생' : ''}`) : '');
const ctx = { get data() { return data; }, menuOf, setHome, redraw: () => route(), go };

// ---------- 첫 화면 자료 ----------
function setHome(next) { if (next && !next.same) { data = next; session.home = next; } }
let loading = null;
function refresh() {
  loading ||= api('home', { have: data?.tag }).then((next) => {
    setTimeout(ahead, 1200);
    if (next.same) return;
    setHome(next);
    if (!leave && !$('dialog[open]')) { const y = scrollY; route(true); scrollTo(0, y); }
  }).finally(() => { loading = null; at = Date.now(); });
  return loading;
}
// 첫 화면을 다 그린 뒤 한가할 때, 최근 글과 내 기록을 한 번에 받아 둡니다. 눌렀을 때 바로 열립니다.
let aheadDone = false;
async function ahead() {
  if (aheadDone || !data || navigator.connection?.saveData) return;
  aheadDone = true;
  if (data.due) api('keep').catch(() => {}); // 담당 선생님이 접속하면 한 주에 한 번 데이터 사본을 만듭니다
  if (data.features?.ahead === 'off') return; // 관리자가 미리 받기를 껐습니다
  const recent = [...data.stories.filter((p) => p.status === 'published').slice(0, 8), ...data.posts.slice(0, 8)];
  if (session.kept) recent.filter((p) => p.photo).forEach((p) => photo(p.photo).catch(() => {})); // 자동 접속 기기에는 최근 작은 사진도 받아 둡니다
  const ids = recent.slice(0, 12).map((p) => p.id).filter((id) => !session.note(`post:${id}`)), mine = (data.me.role === 'student' || !!data.me.childId) && !session.note('growth:'), me = data.me.id;
  if (!ids.length && !mine) return;
  try {
    const r = await api('ahead', { ids, mine }), list = {};
    if (data?.me.id !== me) return; // 그 사이 로그아웃했으면 남기지 않습니다
    for (const [id, p] of Object.entries(r.posts)) if (!session.note(`post:${id}`)) list[`post:${id}`] = p;
    if (r.growth && !session.note('growth:')) list['growth:'] = r.growth;
    session.keepNotes(list);
  } catch { /* 눌렀을 때 받습니다 */ }
  for (const f of ['growth', ...(data.me.role === 'student' ? ['story'] : [])]) import(`./${f}.js?v=20270101c`).catch(() => {});
  if (session.kept && canUse(data, 'print')) fetch('static/hwp-frame.js?v=20270101c').catch(() => {}); // 출력할 때 쓰는 틀
}
// 글을 누르려고 손을 대는 순간부터 받기 시작합니다. 화면이 열릴 때 조금이라도 먼저 와 있습니다
const getting = new Map();
function getPost(id) {
  if (!getting.has(id)) { const p = api('post', { id }); getting.set(id, p); p.catch(() => {}).finally(() => setTimeout(() => { if (getting.get(id) === p) getting.delete(id); }, 3000)); }
  return getting.get(id);
}
const early = (e) => { const id = e.target.closest?.('a[href^="#/p/"]')?.getAttribute('href').slice(4); if (id && data && !session.note(`post:${id}`)) getPost(id).catch(() => {}); };
let hover = 0;
addEventListener('pointerdown', early, { passive: true });
addEventListener('pointerover', (e) => { clearTimeout(hover); if (e.pointerType === 'mouse') hover = setTimeout(() => early(e), 120); }, { passive: true });
let at = 0;
addEventListener('casg:changed', () => { at = 0; getting.clear(); });
addEventListener('visibilitychange', () => { if (!document.hidden && data && Date.now() - at > 60000) refresh().catch(() => {}); });
addEventListener('online', () => { if (data) refresh().catch(() => {}); });
addEventListener('casg:out', (e) => { leave = null; if (admin.token) { admin.token = ''; location.replace('admin.html'); return; } session.clear(); data = null; login(e.detail); });

// ---------- 로그인과 가입 ----------
const FRONT = 'casg_front3';
let front = box.json(localStorage, FRONT, {}) || {};
async function loadFront() { front = await api('front'); box.set(localStorage, FRONT, JSON.stringify(front)); return front; }
// 내 휴대폰이나 설치한 앱에서는 자동 접속을 미리 골라 둡니다. 함께 쓰는 PC와 태블릿에서는 비워 둡니다
const ownDevice = () => matchMedia('(display-mode: standalone)').matches || (navigator.maxTouchPoints > 0 && Math.min(screen.width, screen.height) < 600);
function login(message = '', tab = 'in') {
  document.title = '서여 아너스';
  const last = lastWho.get(), today = todayText(), month = front.month || +today.slice(5, 7), year = front.year || (month >= 3 ? +today.slice(0, 4) : +today.slice(0, 4) - 1);
  let role = last.role || 'student', cohortNow = last.cohort ? String(last.cohort) : '';
  const error = errorLine(), body = h('div', {}), isGrad = () => role === 'student' && !!cohortNow && year - +cohortNow > 2;
  const cohortField = () => role !== 'staff' && (tab === 'join' || role === 'student') && field(role === 'parent' ? '자녀의 입학연도' : '입학연도', select('cohort', [['', '고르세요'], ...cohorts(year, month).map((c) => [String(c), cohortName(c, year)])], cohortNow, { required: true, onchange: (e) => { const was = isGrad(); cohortNow = e.target.value; if (tab === 'join' && was !== isGrad()) family.hidden = isGrad(); } }), role === 'parent' ? '자녀가 중학교에 입학한 해입니다.' : '중학교에 입학한 해입니다. 졸업생도 그때의 해를 고릅니다.');
  const family = tick('보호자에게 알리고 동의를 받았습니다', 'family', false, '만 14세 미만은 보호자의 동의가 꼭 필요합니다. 선생님이 따로 확인합니다.');
  const who = () => h('div', { class: 'seg', role: 'group', 'aria-label': '구분' }, Object.entries(ROLE).map(([v, t]) => h('button', { type: 'button', 'aria-pressed': String(role === v), onclick: () => { role = v; draw(); } }, t)));
  const values = (form) => { const f = Object.fromEntries(new FormData(form)); return { ...f, role, cohort: +f.cohort || 0 }; };
  const wrong = (t) => { error.textContent = t; error.hidden = false; };
  function draw() {
    error.hidden = true; family.hidden = role !== 'student' || isGrad();
    const old = body.querySelector('[name=name]')?.value || '', name = (hint) => field(role === 'parent' ? '보호자 이름' : '이름', h('input', { name: 'name', value: old, maxlength: 20, autocomplete: 'name', required: true }), hint);
    fill(body, tab === 'in' ? h('form', { onsubmit: (e) => { e.preventDefault(); const v = values(e.target); run(e.submitter, async () => { const r = await api('login', { ...v, remember: e.target.remember.checked }); session.save(r.token, e.target.remember.checked); lastWho.set({ role: v.role, cohort: v.cohort }); setHome(r.home); at = Date.now(); aheadDone = false; setTimeout(ahead, 1200); history.replaceState(null, '', location.pathname + (location.hash || '#/')); route(); if (r.short || r.temp) newPin(v.pin, r.temp); }, error); } },
      who(), cohortField(), name(), pinField('핀번호(숫자 6자리)', 'pin', 'current-password'),
      tick('이 기기에서 자동 접속', 'remember', ownDevice(), '본 화면을 이 기기에 저장해 다음부터 바로 열립니다. 함께 쓰는 기기에서는 고르지 마세요.'), error, h('button', { class: 'btn main wide' }, '들어가기'))
      : front.joinOpen === false ? h('p', { class: 'empty' }, '지금은 가입을 받지 않습니다. 담당 선생님께 문의해 주세요.') : h('form', { onsubmit: (e) => { e.preventDefault(); const v = values(e.target); if (v.pin !== v.again) { wrong('핀번호 두 개가 서로 다릅니다.'); return; } run(e.submitter, async () => { await api('join', { ...v, consent: e.target.consent.checked, family: !family.hidden && e.target.family.checked }); lastWho.set({ role: v.role, cohort: v.cohort }); tab = 'done'; fill(body, h('div', { class: 'done' }, star(), h('h2', {}, '가입 신청을 보냈습니다'), h('p', {}, '담당 선생님이 확인하면 이름과 핀번호로 들어올 수 있습니다.'), btn('로그인 화면으로', () => { tab = 'in'; paint(); }, 'main wide'))); }, error); } },
        front.joinGuide && h('p', { class: 'note' }, front.joinGuide), who(), cohortField(), name('학교에서 쓰는 이름을 그대로 적습니다.'), role === 'parent' && field('자녀 이름', h('input', { name: 'child', maxlength: 20, autocomplete: 'off', required: true }), '자녀가 가입하고 승인되면 저절로 이어집니다.'),
        h('div', { class: 'two' }, pinField('핀번호(숫자 6자리)', 'pin', 'new-password'), pinField('한 번 더', 'again', 'new-password')),
        h('details', { class: 'privacy' }, h('summary', {}, '개인정보 안내'), h('p', {}, `모으는 것: ${word(front, 'privacyWhat')}`), h('p', {}, `쓰는 곳: ${word(front, 'privacyUse')}`), h('p', {}, `보관: ${word(front, 'privacyKeep')}`), h('p', {}, '동의하지 않을 수 있으며, 그러면 이 웹페이지를 쓸 수 없습니다.')),
        tick('개인정보 안내를 읽고 동의합니다', 'consent', false), family, error, h('button', { class: 'btn main wide' }, '가입 신청')));
  }
  function paint() {
    fill(tabs, ...[['in', '로그인'], ['join', '가입 신청']].map(([v, t]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(tab === v), onclick: () => { tab = v; paint(); } }, t)));
    draw();
  }
  const tabs = h('div', { class: 'tabs', role: 'tablist' });
  fill(root, h('main', { class: 'gate' }, h('section', { class: 'gate-art' }, h('h1', {}, logo(true)), h('p', { class: 'slogan' }, front.slogan || word(null, 'slogan')), h('p', { class: 'gate-values' }, front.values || word(null, 'values')), h('small', {}, front.foot || word(null, 'foot'))),
    h('section', { class: 'gate-form' }, message && h('p', { class: 'note' }, message), tabs, body, h('div', { class: 'gate-foot' }, window.appInstall?.('btn'))), h('a', { class: 'admin-link', href: 'admin.html' }, '관리자')));
  paint();
}
// 임시 핀번호로 들어왔거나 예전에 네 자리로 정한 사람은 들어온 김에 새 번호를 정합니다
function newPin(pin, temp) {
  const error = errorLine(), d = dialog(temp ? '새 핀번호를 정해 주세요' : '핀번호를 6자리로 바꿔 주세요', h('p', {}, temp ? '지금 쓴 번호는 선생님이 만들어 준 임시 핀번호입니다. 나만 아는 번호로 바꾸면 다음부터 그 번호로 들어옵니다.' : '핀번호가 숫자 6자리로 바뀌었습니다. 새 번호를 정하면 다음부터 그 번호로 들어옵니다.'), h('form', { onsubmit: (e) => { e.preventDefault(); const f = e.target; if (f.newPin.value !== f.again.value) { error.textContent = '핀번호 두 개가 서로 다릅니다.'; error.hidden = false; return; } if (f.newPin.value === pin) { error.textContent = '임시 핀번호와 다른 번호로 정해 주세요.'; error.hidden = false; return; } run(e.submitter, async () => { await api('pin', { pin, newPin: f.newPin.value }); d.close(); toast('핀번호를 바꾸었습니다.'); }, error); } }, h('div', { class: 'two' }, pinField('새 핀번호(숫자 6자리)', 'newPin', 'new-password'), pinField('한 번 더', 'again', 'new-password')), error, h('div', { class: 'actions' }, btn('나중에', () => d.close()), h('button', { class: 'btn main' }, '바꾸기'))));
}

// ---------- 틀 ----------
function frame(title, ...content) {
  document.title = title ? `${title} | 서여 아너스` : '서여 아너스';
  const here = location.hash.split('/'), now = here[1] === 'm' ? here[2] : here[1] === 'p' ? data.posts.find((p) => p.id === here[2])?.menuId || typeMenu('story')?.id : here[1] === 'write' ? here[2] : here[1] || 'home', shown = data.menus.filter((m) => !m.hidden);
  const link = (m, cls) => h('a', { class: cls, ...(m.type === 'link' ? { href: m.url, ...out } : { href: `#/m/${m.id}` }), 'aria-current': now === m.id ? 'page' : null }, icon(menuIcon(m)), h('span', {}, m.name));
  const todo = data.todo ? Object.values(data.todo).reduce((a, b) => a + b, 0) : 0;
  main = h('main', { id: 'main', tabindex: -1 }, content);
  fill(root, h('a', { class: 'skip', href: '#main', onclick: (e) => { e.preventDefault(); main.focus(); } }, '본문으로'),
    admin.token && h('p', { class: 'bar' }, '관리자로 보고 있습니다.', h('a', { href: 'admin.html' }, '관리자 화면으로')),
    data.site.notice && h('p', { class: 'bar urgent', role: 'status' }, data.site.notice),
    h('header', { class: 'top' }, h('a', { class: 'home', href: '#/', 'aria-label': '첫 화면' }, logo()), h('nav', { 'aria-label': '메뉴' }, shown.map((m) => link(m, 'nav'))),
      h('div', { class: 'top-right' }, todo > 0 && h('a', { class: 'badge', href: '#/todo' }, `확인할 일 ${todo}`), h('button', { type: 'button', class: 'me', onclick: account }, data.me.name))),
    main,
    h('footer', {}, h('p', {}, word(data.site, 'foot')), h('p', {}, h('a', { class: 'admin-link', href: 'admin.html' }, '관리자'))),
    h('nav', { class: 'dock', 'aria-label': '아래 메뉴' }, h('a', { href: '#/', 'aria-current': now === 'home' ? 'page' : null }, icon('home'), h('span', {}, '처음')), dock(shown).map((m) => link(m)), h('button', { type: 'button', onclick: () => more(shown) }, icon('more'), h('span', {}, '전체'))));
  // 좁은 화면에서 지금 메뉴가 가려지지 않게 옮겨 둡니다
  const bar = $('.top nav'), on = bar?.querySelector('[aria-current]'); if (on) bar.scrollLeft = on.offsetLeft - bar.offsetLeft - (bar.clientWidth - on.offsetWidth) / 2;
}
// 휴대폰 아래 메뉴: 자주 쓰는 행사, 이야기, 성장을 먼저 두고, 없으면 메뉴 순서대로 채웁니다.
function dock(shown) { const first = [shown.find((m) => m.type === 'event'), shown.find((m) => m.type === 'story'), shown.find((m) => m.type === 'growth')].filter(Boolean); return [...first, ...shown.filter((m) => !first.includes(m))].slice(0, 3); }
function more(shown) {
  const d = dialog('전체 메뉴', h('div', { class: 'all' }, shown.map((m) => h('a', { 'data-color': m.color, ...(m.type === 'link' ? { href: m.url, ...out } : { href: `#/m/${m.id}` }), onclick: () => d.close() }, icon(menuIcon(m)), h('b', {}, m.name), h('small', {}, m.intro)))));
}
const head = (m, ...tools) => h('div', { class: 'head', 'data-color': m.color }, h('div', {}, h('h1', {}, m.name), m.intro && h('p', {}, m.intro)), h('div', { class: 'tools' }, tools));
const empty = (words, ...more) => h('div', { class: 'empty' }, h('p', {}, words), more);

// ---------- 첫 화면 ----------
const dday = (d) => { const n = Math.round((Date.parse(d) - Date.parse(data.today)) / 864e5); return n ? `D-${n}` : '오늘'; }, schoolYear = (d) => (+d.slice(5, 7) >= 3 ? +d.slice(0, 4) : +d.slice(0, 4) - 1);
// 별길: 금빛 곡선 위에 올해의 행사를 별로 놓습니다. 이야기를 쓴 행사의 별이 크게 빛납니다
function trail(ev) {
  const me = data.me, list = data.events.filter((e) => schoolYear(e.date) === data.year), n = list.length; if (!n) return null;
  const whose = me.role === 'student' ? (p) => p.mine : me.childId ? (p) => p.child : () => true, story = (e) => data.stories.filter((p) => p.eventId === e.id && p.status === 'published' && whose(p)), next = list.find((e) => (e.end || e.date) >= data.today), held = list.filter((e) => e.date <= data.today).length, done = list.filter((e) => story(e).length).length;
  const at = (i) => { const t = n === 1 ? .5 : i / (n - 1), x = 3 + t * 94; return [x, 100 - 86 * Math.sin((x / 100) * Math.PI / 2)]; };
  const line = svg('svg', { class: 'trail-line', viewBox: '0 0 100 100', preserveAspectRatio: 'none', 'aria-hidden': 'true' }, svg('path', { d: 'M0 100' + Array.from({ length: 41 }, (_, i) => `L${i * 2.5} ${(100 - 86 * Math.sin((i / 40) * Math.PI / 2)).toFixed(2)}`).join('') }));
  return h('section', { class: 'trail', 'aria-label': '올해의 별길' }, h('div', { class: 'trail-sky' }, line, h('ol', {}, list.map((e, i) => {
    const mine = story(e), on = mine.length > 0, past = e.date <= data.today, [x, y] = at(i), li = h('li', { class: on ? 'on' : past ? 'open' : '' }, h('button', { type: 'button', 'aria-label': `${shortDay(e.date)} ${e.title}${on ? ', 이야기 있음' : past ? ', 지난 행사' : ''}`, title: `${shortDay(e.date)} ${e.title}`, onclick: () => (on && whose(mine[0]) && me.role !== 'staff' ? go(`#/p/${mine[0].id}`) : eventOpen(e.id)) }, star()), e === next && h('span', { class: `trail-next${x > 50 ? ' left' : ''}` }, h('b', {}, dday(e.date)), e.title));
    li.style.left = `${x}%`; li.style.top = `${y}%`; return li;
  }))), h('p', { class: 'trail-note' }, `${data.year}학년도 행사 ${n}개 가운데 ${held}개를 열었고, ${me.role === 'student' ? '나는 ' : me.childId ? '우리 아이는 ' : ''}행사 ${done}개의 이야기를 남겼습니다.`, ev && h('a', { href: `#/m/${ev.id}` }, '행사 모두 보기')));
}
// 회원 카드: 멤버십 카드처럼 금빛 사선을 둔 남색 카드
function memberCard() {
  const me = data.me, mine = data.stories.filter((p) => (me.role === 'student' ? p.mine : p.child) && p.status === 'published'), came = data.events.filter((e) => e.came).length, sure = me.role === 'student' || me.childId;
  const kind = me.role === 'student' ? (me.grad ? 'ALUMNI' : 'MEMBER') : me.role === 'parent' ? 'FAMILY' : 'TEACHER', line = me.role === 'student' ? cohortName(me.cohort, data.year) : me.role === 'parent' ? (me.childId ? `${me.child} 학생의 보호자` : '자녀와 아직 이어지지 않았습니다') : me.grants.length ? '담당 선생님' : '교직원';
  return h('figure', { class: 'member-card' }, h('div', { class: 'card-head' }, h('b', {}, 'CASG'), h('span', {}, `HONORS ${kind}`)), h('div', { class: 'card-who' }, h('strong', {}, me.name), h('span', {}, line)), h('figcaption', {}, sure && h('span', {}, `이야기 ${mine.length}편`), me.role === 'student' && h('span', {}, `참여 ${came}번`), h('em', {}, word(data.site, 'slogan'))));
}
// 학생에게 지금 할 일 하나를 골라 알려 줍니다
function nextStep(st) {
  if (!st || data.me.role !== 'student') return null;
  const own = data.stories.filter((p) => p.mine), got = own.find((p) => p.status === 'draft' && p.helped), draft = own.find((p) => p.status === 'draft'), wrote = new Set(own.map((p) => p.eventId));
  const todo = data.events.filter((e) => e.date <= data.today && schoolYear(e.date) === data.year && !wrote.has(e.id)).sort((a, b) => b.came - a.came || b.date.localeCompare(a.date))[0];
  if (got) return { say: '선생님이 보낸 초안이 도착했어요', label: '읽고 다듬기', href: `#/write/${st.id}/${got.id}` };
  if (draft) return { say: `쓰던 이야기가 있어요. ${draft.title || draft.event || ''}`, label: '이어 쓰기', href: `#/write/${st.id}/${draft.id}` };
  if (todo && !data.me.grad) return { say: `‘${todo.title}’에서 ${word(data.site, 'ask')}`, label: '이야기 쓰기', href: `#/write/${st.id}/new/${todo.id}` };
  return { say: word(data.site, data.me.grad ? 'welcome' : 'calm'), label: data.me.grad ? '' : '이야기 쓰기', href: `#/write/${st.id}/new` };
}
function homePage() {
  const s = data.site, hide = s.hide || [], today = data.today, ev = typeMenu('event'), st = typeMenu('story'), me = data.me, part = (title, href, body, cls = '') => h('section', { class: `part ${cls}` }, h('div', { class: 'part-top' }, h('h2', {}, title), href && h('a', { href }, '모두 보기')), body);
  const grow = typeMenu('growth'), todo = data.todo || {}, T = TODO.filter(([k]) => todo[k]), step = nextStep(st);
  // 관리자가 고른 메뉴를 차례로 놓습니다. 목록은 두 개씩 나란히, 사진과 이야기는 넓게 보입니다
  const block = (m) => {
    const href = `#/m/${m.id}`, list = (m.type === 'story' ? data.stories.filter((p) => p.status === 'published' && !p.only) : data.posts.filter((p) => p.menuId === m.id)).filter((p) => !p.wait && !p.hidden);
    if (m.type === 'event') { const coming = data.events.filter((e) => (e.end || e.date) >= today).slice(0, 4); return part('다가오는 행사', href, coming.length ? h('ul', { class: 'events' }, coming.map((e) => eventRow(e, m))) : empty('예정된 행사가 없습니다.')); }
    if (m.type === 'story') return part(m.name, href, list.length ? h('div', { class: 'cards' }, list.slice(0, 4).map(postCard)) : empty('첫 번째 이야기를 기다립니다.', m.mayWrite && h('a', { class: 'btn', href: `#/write/${m.id}/new` }, '이야기 쓰기')), 'wide-part');
    if (m.type === 'alumni') { const who = (data.mentors || []).slice(0, 3); return who.length || list.length ? part(m.name, href, [who.length > 0 && h('div', { class: 'mentors' }, who.map(mentorCard)), list.length > 0 && h('ul', { class: 'lines' }, list.slice(0, 3).map(postLine))]) : null; }
    if (m.look === 'photo') return list.length ? part(m.name, href, h('div', { class: 'cards' }, list.slice(0, 4).map(postCard)), 'wide-part') : null;
    return m.look === 'talk' && !list.length ? null : part(m.name, href, list.length ? h('ul', { class: 'lines' }, list.slice(0, 5).map(postLine)) : empty('아직 올라온 글이 없습니다.'));
  };
  const blocks = []; let pair = null;
  for (const m of homeMenus(s, data.menus)) { const b = block(m); if (!b) continue; if (b.classList.contains('wide-part')) { pair = null; blocks.push(b); } else if (pair) { pair.append(b); pair = null; } else { pair = h('div', { class: 'cols' }, b); blocks.push(pair); } }
  // 마감이 가까운 신청: 아직 신청하지 않았고 자리가 남은 것만
  const until = (e) => Math.round((Date.parse(e.until || e.date) - Date.parse(today)) / 864e5), most = data.features?.soonDays ?? 1;
  const soon = ev && canUse(data, 'soon') ? data.events.filter((e) => canApply(e) && !e.mine && !(e.max && e.count >= e.max) && until(e) <= most).sort((a, b) => until(a) - until(b)).slice(0, 5) : [];
  frame('',
    h('section', { class: 'hero' }, h('div', { class: 'hero-in' }, h('div', { class: 'hero-text' }, h('h1', {}, h('span', {}, `${byline(me)}${me.role === 'student' ? ',' : ''}`), step ? step.say : word(s, 'welcome')), s.intro && h('p', {}, s.intro),
      h('div', { class: 'row' }, step?.label && h('a', { class: 'btn sun', href: step.href }, step.label), me.grad && h('a', { class: 'btn sun', href: '#/alumni' }, me.stay > 0 ? '내 근황 쓰기' : '이어서 함께하기'), (me.role === 'student' || me.childId) && grow && h('a', { class: 'btn line', href: `#/m/${grow.id}` }, grow.name), boss() && ev?.manage && h('a', { class: 'btn sun', href: `#/m/${ev.id}` }, '행사 관리'), boss() && grow?.manage && h('a', { class: 'btn line', href: `#/m/${grow.id}` }, '학생 성장 보기'))),
    !hide.includes('card') && memberCard()), !hide.includes('trail') && trail(ev)),
    me.grad && !me.stay && h('section', { class: 'grad-ask' }, h('p', {}, word(s, 'gradAsk')), h('a', { class: 'btn main', href: '#/alumni' }, '안내 보고 정하기')),
    T.length > 0 && h('a', { class: 'todo', href: '#/todo' }, h('b', {}, '확인할 일'), T.map(([k, t]) => h('span', {}, `${t} ${todo[k]}`))),
    soon.length > 0 && h('section', { class: 'part soon' }, h('h2', {}, '곧 마감하는 신청'), h('ul', { class: 'events' }, soon.map((e) => eventRow(e, ev, false, until(e) ? until(e) === 1 ? '내일 마감' : `${until(e)}일 남음` : '오늘 마감')))),
    blocks);
}
const TODO = [['help', '초안 부탁'], ['posts', '확인할 글'], ['growth', '답을 기다리는 이야기'], ['members', '가입 신청'], ['alumni', '졸업생 확인'], ['reports', '도움을 청한 알림']];

// ---------- 게시판 ----------
const marks = (p) => [p.pinned && h('em', { class: 'mark' }, '고정'), p.wait && h('em', { class: 'mark wait' }, '확인 전'), p.hidden && h('em', { class: 'mark' }, '숨김'), p.only && h('em', { class: 'mark' }, '나만 보기')];
const counts = (p) => [p.likes > 0 && `공감 ${p.likes}`, p.talk > 0 && `댓글 ${p.talk}`].filter(Boolean).join(' · ');
const postLine = (p) => h('li', {}, h('a', { href: `#/p/${p.id}` }, h('span', { class: 'line-title' }, marks(p), p.tag && h('i', { class: 'tag' }, p.tag), h('b', {}, p.title)), h('small', {}, [byline(p.author), day(p.date), counts(p)].filter(Boolean).join(' · '))));
const postCard = (p) => h('a', { class: 'card', href: `#/p/${p.id}` }, h('div', { class: `pic${p.photo ? '' : ' words-only'}` }, p.photo ? photoImg(p.photo) : h('p', {}, p.excerpt || p.title)), h('div', { class: 'card-text' }, marks(p), h('b', {}, p.title), h('small', {}, [p.story ? p.event : p.tag, byline(p.author), day(p.date), counts(p)].filter(Boolean).join(' · '))));
const talkCard = (p) => h('a', { class: 'talk', href: `#/p/${p.id}` }, h('p', { class: 'talk-who' }, nameOf(p.author), h('small', {}, ago(p.at))), h('p', {}, marks(p), p.tag && h('i', { class: 'tag' }, p.tag), h('b', {}, p.title)), p.excerpt && h('p', { class: 'talk-body' }, p.excerpt), counts(p) && h('small', {}, counts(p)));
const view = {}; // 메뉴마다 고른 분류와 찾는 말
function boardPage(m) {
  const v = (view[m.id] ||= { tag: '', find: '', most: 24 }), all = data.posts.filter((p) => p.menuId === m.id), tags = m.tags.filter((t) => all.some((p) => p.tag === t)), listBox = h('div', {});
  const shownNow = () => { const words = v.find.trim().toLowerCase(); return all.filter((p) => (v.tag === '나' ? p.mine : !v.tag || p.tag === v.tag.slice(1)) && (!words || `${p.title} ${p.excerpt} ${p.author.name}`.toLowerCase().includes(words))); };
  function draw() {
    const list = shownNow(), now = list.slice(0, v.most);
    fill(filter, all.length > 0 ? chips([['', '모두'], ...tags.map((t) => [`#${t}`, t]), ...(all.some((p) => p.mine) ? [['나', '내가 쓴 글']] : [])], v.tag, (t) => { v.tag = t; v.most = 24; draw(); }, '분류') : '');
    fill(listBox, now.length ? m.look === 'list' ? h('ul', { class: 'lines big' }, now.map(postLine)) : m.look === 'talk' ? h('div', { class: 'talks' }, now.map(talkCard)) : h('div', { class: 'cards' }, now.map(postCard)) : empty(all.length ? '찾는 글이 없습니다.' : '아직 글이 없습니다.', !all.length && m.mayWrite && h('a', { class: 'btn', href: `#/write/${m.id}` }, '첫 글 쓰기')),
      list.length > now.length ? btn(`더 보기(${list.length - now.length}개)`, () => { v.most += 24; draw(); }, 'wide') : '');
  }
  const filter = h('div', {});
  const mentors = m.type === 'alumni' ? data.mentors || [] : [];
  frame(m.name, head(m, m.type === 'alumni' && data.me.grad && h('a', { class: 'btn', href: '#/alumni' }, '내 근황 쓰기'), all.length > 0 && canUse(data, 'print') && btn('출력', (b) => { const l = shownNow(); openPaper(b, { title: m.name, count: `지금 보이는 글 ${l.length}개${l.length > 100 ? ' 가운데 최근 100개' : ''}`, options: [l.some((p) => p.photo) && ['photos', '사진 넣기', true], m.talk && ['talk', '댓글 넣기', false]], make: (on) => postsPaper(m, l.slice(0, 100).map((p) => p.id), on) }); }), m.mayWrite && h('a', { class: 'btn main', href: `#/write/${m.id}` }, m.type === 'alumni' && !data.me.grad && data.me.role === 'student' ? '선배에게 묻기' : '글쓰기')),
    m.type === 'alumni' && h('section', { class: 'mentor-part' }, mentors.length ? h('div', { class: 'mentors' }, mentors.map(mentorCard)) : h('p', { class: 'hint' }, '아직 소개를 올린 선배가 없습니다. 졸업생이 내 근황에서 후배에게 보이기를 고르면 여기에 나옵니다.')),
    h('div', { class: 'filter' }, filter, all.length > 8 && h('input', { type: 'search', class: 'find', placeholder: '제목, 글, 이름 찾기', 'aria-label': '찾기', value: v.find, oninput: (e) => { v.find = e.target.value; draw(); } })), m.check && m.mayWrite && !m.manage && data.me.role === 'student' && h('p', { class: 'note' }, '올린 글은 선생님이 확인한 뒤에 모두에게 보입니다.'), listBox);
  draw();
}
// ---------- 이야기 ----------
function storyPage(m) {
  const v = (view[m.id] ||= { who: '', cohort: '', event: '', find: '', most: 24 }), all = data.stories.filter((p) => p.status !== 'draft' && p.status !== 'help'), drafts = data.stories.filter((p) => p.mine && ['draft', 'help'].includes(p.status)), listBox = h('div', {}), filter = h('div', { class: 'filter' });
  const now = () => { const w = v.find.trim().toLowerCase(); return all.filter((p) => (!v.who || (v.who === 'mine' ? p.mine : v.who === 'child' ? p.child : !p.replied && p.wait)) && (!v.cohort || p.author.cohort === +v.cohort) && (!v.event || p.eventId === v.event) && (!w || `${p.title} ${p.excerpt} ${p.author.name}`.toLowerCase().includes(w))); };
  const years = [...new Set(all.map((p) => p.author.cohort).filter(Boolean))].sort((a, b) => b - a), events = data.events.filter((e) => all.some((p) => p.eventId === e.id)).reverse();
  function draw() {
    const l = now(), some = l.slice(0, v.most);
    fill(listBox, some.length ? h('div', { class: 'cards' }, some.map(postCard)) : empty(all.length ? '찾는 이야기가 없습니다.' : '첫 번째 이야기를 기다립니다.'), l.length > some.length ? btn(`더 보기(${l.length - some.length}개)`, () => { v.most += 24; draw(); }, 'wide') : '');
  }
  const pick = (k, label, list) => select(k, list, v[k], { 'aria-label': label, onchange: (e) => { v[k] = e.target.value; v.most = 24; draw(); } });
  if (all.length) fill(filter, h('div', { class: 'pickers' }, (data.me.role === 'student' || data.me.childId) && pick('who', '누구의 글', [['', '모두의 이야기'], data.me.role === 'student' ? ['mine', '내 이야기'] : ['child', '우리 아이 이야기']]), years.length > 1 && pick('cohort', '입학연도', [['', '모든 입학연도'], ...years.map((c) => [String(c), cohortName(c, data.year)])]), events.length > 1 && pick('event', '행사', [['', '모든 행사'], ...events.map((e) => [e.id, `${e.date.slice(0, 4)} ${e.title}`])])), all.length > 8 && h('input', { type: 'search', class: 'find', placeholder: '제목, 글, 이름 찾기', 'aria-label': '찾기', value: v.find, oninput: (e) => { v.find = e.target.value; draw(); } }));
  frame(m.name, head(m, m.manage && h('a', { class: 'btn', href: `#/m/${m.id}/help` }, `초안 부탁${data.todo?.help ? ` ${data.todo.help}` : ''}`), canUse(data, 'book') && (data.me.role === 'student' || data.me.childId || m.manage) && h('a', { class: 'btn', href: '#/book' }, icon('book'), m.manage ? '책 만들기' : '성장책'), all.length > 0 && canUse(data, 'print') && btn('출력', (b) => { const l = now(); openPaper(b, { title: m.name, count: `지금 보이는 이야기 ${l.length}편${l.length > 100 ? ' 가운데 최근 100편' : ''}`, options: [l.some((p) => p.photo) && ['photos', '사진 넣기', true], ['talk', '댓글 넣기', false]], make: (on) => postsPaper(m, l.slice(0, 100).map((p) => p.id), on) }); }), m.mayWrite && h('a', { class: 'btn main', href: `#/write/${m.id}/new` }, '이야기 쓰기')),
    drafts.length > 0 && h('section', { class: 'drafts' }, h('h2', {}, '쓰던 이야기'), h('ul', { class: 'lines' }, drafts.map((p) => h('li', {}, h('a', { href: `#/write/${m.id}/${p.id}` }, h('span', { class: 'line-title' }, h('b', {}, p.title || p.event || '제목 없음'), p.event && p.title && h('small', {}, ` ${p.event}`)), h('em', { class: `mark${p.helped ? ' on' : ''}` }, p.status === 'help' ? '초안을 기다리는 중' : p.helped ? '초안 도착' : '쓰는 중')))))),
    m.check && m.mayWrite && !m.manage && h('p', { class: 'note' }, '올린 이야기는 선생님이 확인한 뒤에 모두에게 보입니다.'), filter, listBox);
  draw();
}
// 선배 소개 카드
const mentorCard = (a) => h('article', { class: 'mentor' }, h('p', { class: 'mentor-who' }, h('b', {}, a.name), h('small', {}, `${a.cohort} 입학`)), a.now && h('p', {}, a.now, a.field && ` · ${a.field}`), !a.now && a.field && h('p', {}, a.field), a.word && h('p', { class: 'mentor-word' }, a.word), a.can.length > 0 && h('p', { class: 'mentor-can' }, a.can.map((i) => h('span', {}, wordList(data.site, 'gradCan')[i]))));
// 글을 종이 모양으로: 본문까지 열두 개씩 받아 묶습니다
async function postsPaper(m, ids, on) {
  const got = {}, doc = [];
  for (let i = 0; i < ids.length; i += 12) Object.assign(got, (await api('ahead', { ids: ids.slice(i, i + 12) })).posts);
  const list = ids.map((id) => got[id]).filter(Boolean);
  if (!list.length) throw new Error('출력할 글이 없습니다.');
  if (list.length > 1) doc.push(['h1', m.name], ['small', `글 ${list.length}개 · ${day(data.today)} 출력`]);
  for (const { post: p, comments } of list) {
    doc.push([list.length > 1 ? 'h2' : 'h1', p.title], ['small', [byline(p.author) + (p.author.role === 'student' ? `(${p.author.cohort} 입학)` : ''), day(p.date), p.story ? p.event : p.tag].filter(Boolean).join(' · ')]);
    if (p.body) doc.push(['p', p.body]);
    if (p.ai) doc.push(['small', '이 글은 학생의 기록을 바탕으로 제미나이의 도움을 받아 다듬었습니다.']);
    if (on.photos && p.photos.length) doc.push(['photos', p.photos]);
    if (on.talk && comments.length) doc.push(['h3', `댓글 ${comments.length}`], ...comments.map((c) => ['li', `${byline(c.by)}: ${c.body}`]));
  }
  return doc;
}
async function postPage(id) {
  const saved = session.note(`post:${id}`), slim = [...data.posts, ...data.stories].find((p) => p.id === id);
  if (saved) show(saved); else frame(slim?.title || '', slim && h('article', { class: 'post' }, h('h1', {}, slim.title), h('p', { class: 'by' }, nameOf(slim.author), h('small', {}, [slim.event, day(slim.date), slim.tag].filter(Boolean).join(' · '))), h('div', { class: 'words' }, slim.excerpt)), h('p', { class: 'hint', role: 'status' }, '불러오는 중입니다.'));
  const mark = location.hash;
  try { const fresh = await getPost(id); session.keepNote(`post:${id}`, fresh); if (location.hash === mark && JSON.stringify(fresh) !== JSON.stringify(saved) && !$('#say')?.value) show(fresh); } catch (e) {
    if (e.status === 401) { dispatchEvent(new CustomEvent('casg:out', { detail: e.message })); return; }
    if (location.hash !== mark) return;
    if (e.status === 404) { session.keepNote(`post:${id}`); frame('', empty(e.message, h('a', { class: 'btn', href: '#/' }, '처음으로'))); } else if (!saved) frame('', empty(e.message, btn('다시 시도', () => postPage(id)))); else toast('새 내용을 받지 못해 지난번에 본 글을 보여 드립니다.');
  }
  function show(r) {
    const p = r.post, m = menuOf(p.menuId) || (p.story ? { id: '', name: '이야기', talk: true, color: 'gold' } : null);
    if (!m) { frame('', empty('메뉴를 찾을 수 없습니다.')); return; }
    const back = m.id ? `#/m/${m.id}` : '#/';
    const act = (what, words) => (b) => run(b, async () => { const x = await api('post/act', { id, act: what }); setHome(x.home); session.keepNote(`post:${id}`); toast(words); if (what === 'delete') go(back); else postPage(id); });
    const likes = h('div', { class: 'likes' }), comments = h('div', {});
    // 공감은 누르는 즉시 바뀌고, 서버에 남기지 못하면 되돌립니다
    let sending = false;
    const like = async (i) => {
      if (sending) return;
      const was = r.likes, on = !was.mine.includes(i);
      sending = true; r.likes = { counts: was.counts.map((n, k) => (k === i ? n + (on ? 1 : -1) : n)), mine: on ? [...was.mine, i] : was.mine.filter((k) => k !== i) }; drawLikes();
      const x = await run(null, () => api('react', { id, kind: i }));
      sending = false; r.likes = x ? x.likes : was; if (x) keep(); drawLikes();
    };
    const drawLikes = () => fill(likes, ...wordList(data?.site, 'reacts').map((t, i) => h('button', { type: 'button', class: 'chip', 'aria-pressed': String(r.likes.mine.includes(i)), onclick: () => like(i) }, t, r.likes.counts[i] ? ` ${r.likes.counts[i]}` : '')));
    const keep = () => { session.keepNote(`post:${id}`, r); const s = [...data.posts, ...data.stories].find((x) => x.id === id); if (s) { s.talk = r.comments.length; s.likes = r.likes.counts.reduce((a, b) => a + b, 0); } };
    const tell = (kind, target) => { const why = h('textarea', { rows: 3, maxlength: 200, 'aria-label': '까닭' }), d = dialog('선생님께 알리기', h('p', {}, '불편하거나 걱정되는 내용을 담당 선생님께 알립니다. 알린 사람은 선생님만 압니다.'), field('까닭(쓰지 않아도 됩니다)', why), h('div', { class: 'actions' }, btn('알리기', (b) => run(b, async () => { await api('report', { kind, id: target, reason: why.value }); d.close(); toast('선생님께 알렸습니다.'); }), 'main'))); };
    const drawTalk = () => fill(comments, h('h2', {}, `댓글 ${r.comments.length}`), h('ul', { class: 'comments' }, r.comments.map((c) => h('li', {}, h('p', { class: 'talk-who' }, nameOf(c.by), h('small', {}, ago(c.at))), h('p', { class: 'words' }, c.body), h('div', { class: 'small-tools' }, (c.mine || m.manage) && btn('지우기', async (b) => { if (await ask('댓글 지우기', '이 댓글을 지울까요?', '지우기', true)) run(b, async () => { r.comments = (await api('comment/delete', { id: c.id })).comments; keep(); drawTalk(); }); }, 'text'), !c.mine && !m.manage && btn('알리기', () => tell('comment', c.id), 'text'))))),
      !p.wait && h('form', { class: 'say', onsubmit: (e) => { e.preventDefault(); const t = $('#say'); if (t.value.trim()) run(e.submitter, async () => { r.comments = (await api('comment', { id, body: t.value })).comments; t.value = ''; keep(); drawTalk(); }); } }, h('textarea', { id: 'say', rows: 2, maxlength: 500, placeholder: '응원하는 말을 남겨 주세요', 'aria-label': '댓글' }), h('button', { class: 'btn main' }, '남기기')));
    frame(p.title, h('article', { class: 'post' }, h('a', { class: 'back', href: back }, `‹ ${m.name}`), h('h1', {}, marks(p), p.title), h('p', { class: 'by' }, nameOf(p.author), h('small', {}, [p.event, day(p.date), p.tag].filter(Boolean).join(' · '))),
      p.only && h('p', { class: 'note' }, '나만 보기로 쓴 이야기입니다. 본인과 연결된 보호자, 성장기록 담당 선생님만 봅니다.'),
      p.wait && h('p', { class: 'note' }, m.manage ? '아직 모두에게 보이지 않는 글입니다. 읽어 보고 확인을 눌러 주세요.' : '선생님이 확인하면 모두에게 보입니다.'),
      p.photos.length > 0 && h('div', { class: `gallery n${Math.min(3, p.photos.length)}` }, p.photos.map((x, i) => h('button', { type: 'button', 'aria-label': `사진 ${i + 1} 크게 보기`, onclick: () => big(p.photos, i) }, photoImg(x, `사진 ${i + 1}`, p.photos.length === 1)))), p.body && h('div', { class: 'words' }, linkify(p.body)), p.ai && h('p', { class: 'hint' }, '제미나이의 도움을 받아 다듬은 글입니다.'),
      p.reply && h('div', { class: 'reply' }, h('b', {}, `${p.replyBy} 선생님의 답`), h('p', { class: 'words' }, p.reply)), p.story && p.answers && insideOf(p),
      !admin.token && !p.wait && likes, h('div', { class: 'small-tools' }, m.manage && p.wait && btn('확인하고 보이기', act('approve', '모두에게 보입니다.'), 'main'), m.manage && !p.story && !p.wait && btn(p.pinned ? '고정 풀기' : '위에 고정', act(p.pinned ? 'unpin' : 'pin', '바꾸었습니다.')), m.manage && !p.wait && btn(p.hidden ? '다시 보이기' : '숨기기', act(p.hidden ? 'show' : 'hide', '바꾸었습니다.')),
        canUse(data, 'print') && btn('출력', (b) => openPaper(b, { title: p.title, options: [p.photos.length > 0 && ['photos', '사진 넣기', true], m.talk && r.comments.length > 0 && ['talk', '댓글 넣기', false]], make: (on) => postsPaper(m, [id], on) })), (p.story ? p.mine && m.id : p.mine || m.manage) && h('a', { class: 'btn', href: `#/write/${m.id}/${id}` }, '고치기'), (p.mine || m.manage) && btn('지우기', async (b) => { if (await ask('글 지우기', '글과 댓글, 사진을 함께 지웁니다. 되돌릴 수 없습니다.', '지우기', true)) act('delete', '지웠습니다.')(b); }), !p.mine && !m.manage && btn('선생님께 알리기', () => tell('post', id), 'text'))), m.talk && h('section', { class: 'post' }, comments));
    drawLikes(); if (m.talk) drawTalk();
  }
}
// 처음 쓴 기록과 자기 점검: 글쓴이, 연결된 보호자, 담당 선생님에게만 서버가 보냅니다
const insideOf = (p) => h('details', { class: 'inside' }, h('summary', {}, '처음 쓴 기록과 자기 점검'), h('p', { class: 'hint' }, '글쓴이와 연결된 보호자, 담당 선생님만 봅니다.'), questions(data.site).map((q, i) => p.answers[i] && [h('h3', {}, q), h('p', { class: 'words' }, p.answers[i])]), p.marks.some(Boolean) && h('ul', { class: 'self' }, wordList(data.site, 'says').map((t, i) => h('li', {}, h('span', {}, t), h('span', { class: 'stars', 'aria-label': `별 ${p.marks[i]}개` }, Array.from({ length: 5 }, (_, n) => star(n < p.marks[i] ? 'star on' : 'star')))))));
// 글 속의 https 주소만 누를 수 있게 합니다.
const linkify = (text) => text.split(/(https:\/\/[^\s"'<>]+)/).map((t, i) => (i % 2 ? h('a', { href: t, ...out }, t) : t));
function big(list, i) {
  const img = h('img', { alt: '' }), d = h('dialog', { class: 'photo-view', 'aria-label': '사진 크게 보기', onclick: (e) => { if (e.target === d) d.close(); } }), show = () => { const now = i; img.alt = `사진 ${i + 1}`; photo(list[i]).then((x) => { if (now === i && !img.dataset.full) img.src = x; }, () => {}); delete img.dataset.full; photo(list[i], true).then((x) => { if (now === i) { img.dataset.full = 1; img.src = x; } }, () => {}); num.textContent = `${i + 1} / ${list.length}`; }, num = h('span', {});
  const move = (n) => { i = (i + n + list.length) % list.length; show(); };
  fill(d, img, h('div', { class: 'photo-tools' }, list.length > 1 && btn('이전', () => move(-1)), num, list.length > 1 && btn('다음', () => move(1)), btn('닫기', () => d.close())));
  d.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') move(-1); if (e.key === 'ArrowRight') move(1); }); d.addEventListener('close', () => d.remove());
  document.body.append(d); d.showModal(); show();
}

// ---------- 글쓰기 ----------
async function writePage(menuId, id) {
  const m = menuOf(menuId);
  if (!m || !['board', 'alumni'].includes(m.type) || (!id && !m.mayWrite)) { frame('', empty('이 메뉴에 글을 쓸 수 없습니다.')); return; }
  let old = null;
  if (id) { frame('글 고치기', h('p', { class: 'empty' }, '불러오는 중입니다.')); const mark = location.hash; try { old = (await api('post', { id })).post; } catch (e) { frame('', empty(e.message)); return; } if (location.hash !== mark) return; }
  const key = `post:${id || menuId}`, kept = session.draft(key), from = kept || old || {}, photos = [...(from.photos || [])], error = errorLine();
  const f = { title: h('input', { name: 'title', maxlength: 80, value: from.title || '', required: true }), body: h('textarea', { name: 'body', rows: 10, maxlength: 5000, value: from.body || '' }), date: h('input', { name: 'date', type: 'date', value: from.date || data.today, required: true }), tag: m.tags.length ? select('tag', [['', '고르지 않음'], ...m.tags.map((t) => [t, t])], from.tag || '') : null };
  const values = () => ({ title: f.title.value, body: f.body.value, date: f.date.value, tag: f.tag?.value || '', photos });
  let dirty = !!kept, timer = 0;
  const touch = () => { dirty = true; clearTimeout(timer); timer = setTimeout(() => dirty && session.keepDraft(key, values()), 600); };
  const picker = photoPicker(photos, m.manage ? 10 : 6, touch);
  leave = () => { if (dirty) session.keepDraft(key, values()); clearTimeout(timer); };
  const done = () => { dirty = false; clearTimeout(timer); session.keepDraft(key); leave = null; };
  frame(id ? '글 고치기' : '글쓰기', h('form', { class: 'sheet', oninput: touch, onsubmit: (e) => { e.preventDefault(); if (picker.busy) { toast('사진을 다 올린 뒤에 눌러 주세요.'); return; } run(e.submitter, async () => { const r = await api('post/save', { id, menuId, ...values() }); done(); setHome(r.home); session.keepNote(`post:${r.id}`); toast(r.wait ? '올렸습니다. 선생님이 확인하면 모두에게 보입니다.' : '올렸습니다.'); location.replace(`#/p/${r.id}`); }, error); } },
    h('h1', {}, id ? '글 고치기' : `${m.name}에 글쓰기`), kept && h('p', { class: 'note' }, '쓰다 만 글을 불러왔습니다.', btn('지우고 새로 쓰기', () => { done(); route(); }, 'text')),
    field('제목', f.title), h('div', { class: 'two' }, field(m.look === 'list' || m.look === 'talk' ? '날짜' : '활동한 날', f.date), f.tag && field('분류', f.tag)), field('내용', f.body),
    h('div', { class: 'field' }, h('span', {}, '사진'), picker.nodes, h('small', {}, '친구 얼굴이 나온 사진은 친구에게 먼저 물어봐 주세요.')), error,
    h('div', { class: 'actions' }, btn('취소', async () => { if (!dirty || await ask('그만 쓰기', '쓰던 글을 지우고 나갈까요?', '지우고 나가기', true)) { done(); history.length > 1 ? history.back() : go(`#/m/${m.id}`); } }), h('button', { class: 'btn main' }, id ? '고친 내용 올리기' : '올리기'))));
}

// ---------- 행사와 신청 ----------
const canApply = (e) => e.open && (e.until || e.date) >= data.today;
function eventRow(e, m, full, label) {
  const state = label || (e.came ? '참여함' : e.mine ? '신청함' : !e.open ? '' : !canApply(e) ? '신청 마감' : e.max && e.count >= e.max ? '정원이 참' : '신청 받는 중');
  return h('li', {}, h('button', { type: 'button', class: 'event', onclick: () => eventOpen(e.id) }, h('span', { class: 'date' }, h('b', {}, +e.date.slice(8)), h('small', {}, `${+e.date.slice(5, 7)}월 ${weekday(e.date)}`)),
    h('span', { class: 'event-text' }, h('b', {}, e.title), h('small', {}, [e.end && `${shortDay(e.end)}까지`, e.time, e.place].filter(Boolean).join(' · '))), state && h('em', { class: `mark${e.mine || e.came ? ' on' : ''}` }, state, full && boss() && e.count ? ` ${e.count}명` : '')));
}
const showOutputs = (b, m) => run(b, async () => { const o = await import('./outputs.js?v=20270101c'); o.outputs(null, data, m); });
function eventPage(m, open) {
  const v = (view[m.id] ||= { tag: '' }), now = data.today, listBox = h('div', {}), draw = () => {
    const list = data.events.filter((e) => !v.tag || (v.tag === '나' ? e.mine : e.tag === v.tag.slice(1))), next = list.filter((e) => (e.end || e.date) >= now), past = list.filter((e) => (e.end || e.date) < now).reverse(), months = (l) => { const g = new Map(); for (const e of l) { const k = e.date.slice(0, 7); g.set(k, [...(g.get(k) || []), e]); } return [...g].map(([k, x]) => h('section', { class: 'month' }, h('h2', {}, `${+k.slice(0, 4)}년 ${+k.slice(5)}월`), h('ul', { class: 'events' }, x.map((e) => eventRow(e, m, true))))); };
    fill(filter, chips([['', '모두'], ...m.tags.filter((t) => data.events.some((e) => e.tag === t)).map((t) => [`#${t}`, t]), ...(data.events.some((e) => e.mine) ? [['나', '내가 신청한 것']] : [])], v.tag, (t) => { v.tag = t; draw(); }, '분류'));
    fill(listBox, ...(next.length ? months(next) : [empty('예정된 행사이 없습니다.')]), past.length ? h('details', { class: 'past' }, h('summary', {}, `지난 행사 ${past.length}개`), months(past)) : '');
  }, filter = h('div', {});
  if (open === 'out') { history.replaceState(null, '', `#/m/${m.id}`); lastHash = location.hash; setTimeout(() => showOutputs(null, m)); }
  frame(m.name, head(m, (canUse(data, 'print') || canUse(data, 'calendar') || canUse(data, 'cert') || canUse(data, 'report')) && btn('출력', (b) => showOutputs(b, m)), m.manage && btn('행사 넣기', () => eventEdit(null, m), 'main')), filter, listBox);
  draw();
}
const span = (e) => shortDay(e.date) + (e.end ? ` ~ ${shortDay(e.end)}` : ''), sizeText = (n) => (n < 1048576 ? `${Math.max(1, Math.round(n / 1024))}KB` : `${(n / 1048576).toFixed(1)}MB`);
// 신청서 양식 내려받기
async function getForm(e) {
  const r = await api('event/form/get', { id: e.id }), raw = atob(r.data), bytes = Uint8Array.from(raw, (c) => c.charCodeAt(0));
  saveFile(r.name, bytes, 'application/octet-stream'); toast('신청서를 내려받았습니다. 내려받기 폴더에서 열어 주세요.');
}
const toBase64 = (file) => new Promise((done, fail) => { const r = new FileReader(); r.onload = () => done(r.result.split(',')[1] || ''); r.onerror = () => fail(new Error('파일을 읽지 못했습니다.')); r.readAsDataURL(file); });
function eventOpen(id) {
  const e = data.events.find((x) => x.id === id), m = typeMenu('event') || data.menus.find((x) => x.type === 'event') || {}, st = typeMenu('story'), wrote = data.stories.find((p) => p.mine && p.eventId === id), told = data.stories.filter((p) => p.eventId === id && p.status === 'published' && !p.only).length;
  if (!e) return;
  const again = () => { route(true); eventOpen(id); }, apply = (on) => (b) => run(b, async () => { setHome((await api('event/apply', { id, on })).home); d.close(); toast(on ? '신청했습니다.' : '신청을 취소했습니다.'); again(); });
  const line = (t, v) => v && [h('dt', {}, t), h('dd', {}, v)], full = !!e.max && e.count >= e.max;
  const d = dialog(e.title, h('dl', { class: 'facts' }, line('날짜', shortDay(e.date) + (e.end ? ` ~ ${shortDay(e.end)}` : '')), line('시간', e.time), line('장소', e.place), e.open && line('신청', `${e.count}명${e.max ? ` / 정원 ${e.max}명` : ''}${e.until ? `, ${shortDay(e.until)}까지` : ''}`)), e.guide && h('p', { class: 'words' }, linkify(e.guide)),
    e.form && h('div', { class: 'form-file' }, h('div', {}, h('b', {}, '신청서 양식'), h('small', {}, `${e.form.name} · ${sizeText(e.form.size)}`)), btn('신청서 내려받기', (b) => run(b, () => getForm(e)))),
    e.came && h('p', { class: 'note' }, '이 행사에 참여했습니다.'), told > 0 && st && h('p', { class: 'hint' }, `이 행사에서 나온 이야기 ${told}편`),
    st && data.me.role === 'student' && e.date <= data.today && h('div', { class: 'row' }, h('a', { class: 'btn sun', href: wrote ? wrote.status === 'published' || wrote.wait ? `#/p/${wrote.id}` : `#/write/${st.id}/${wrote.id}` : `#/write/${st.id}/new/${e.id}`, onclick: () => d.close() }, wrote ? '내 이야기 보기' : '이야기 쓰기')),
    h('div', { class: 'actions' }, m.manage && [btn('지우기', async (b) => { if (await ask('행사 지우기', '신청과 참여 기록도 함께 지웁니다. 되돌릴 수 없습니다.', '지우기', true)) run(b, async () => { setHome((await api('event/delete', { id })).home); d.close(); route(true); }); }), btn('고치기', () => { d.close(); eventEdit(e, m); }), btn('신청과 참여 확인', () => { d.close(); eventPeople(e); })],
      !admin.token && canApply(e) && (e.mine ? btn('신청 취소', apply(false)) : btn(full ? '정원이 찼습니다' : '신청하기', apply(true), 'main', { disabled: full }))));
}
function eventEdit(e, m) {
  let made = e?.id; // 행사는 저장됐는데 양식만 올리지 못했을 때, 다시 눌러도 행사가 두 개 생기지 않습니다
  const error = errorLine(), file = h('input', { type: 'file', accept: '.hwp,.hwpx,.pdf,.docx', 'aria-label': '신청서 양식 파일' }), drop = e?.form && tick('올려 둔 양식 빼기', 'dropForm', false), d = dialog(e ? '행사 고치기' : '행사 넣기', h('form', { onsubmit: (x) => { x.preventDefault(); const f = Object.fromEntries(new FormData(x.target)), up = file.files[0]; run(x.submitter, async () => {
      if (up && !/\.(hwpx?|pdf|docx)$/i.test(up.name)) throw new Error('신청서 양식은 한글(hwp, hwpx), PDF, 워드(docx) 파일로 올려 주세요.');
      if (up && up.size > 5 * 1048576) throw new Error('신청서 양식은 5MB까지 올릴 수 있습니다. 한글에서 그림을 줄여 다시 저장해 주세요.');
      const r = await api('event/save', { ...f, id: made, open: x.target.open.checked }); made = r.id; setHome(r.home);
      if (up) setHome((await api('event/form', { id: made, name: up.name, data: await toBase64(up) })).home); else if (x.target.dropForm?.checked) setHome((await api('event/form', { id: made, remove: true })).home);
      d.close(); toast('저장했습니다.'); route(true); }, error); } },
    field('행사 이름', h('input', { name: 'title', maxlength: 60, required: true, value: e?.title || '' })), h('div', { class: 'two' }, field('날짜', h('input', { name: 'date', type: 'date', required: true, value: e?.date || data.today })), field('끝나는 날(여러 날일 때)', h('input', { name: 'end', type: 'date', value: e?.end || '' }))),
    h('div', { class: 'two' }, field('시간', h('input', { name: 'time', maxlength: 30, placeholder: '16:00~18:00', value: e?.time || '' })), field('장소', h('input', { name: 'place', maxlength: 40, value: e?.place || '' }))), m.tags.length > 0 && field('분류', select('tag', [['', '고르지 않음'], ...m.tags.map((t) => [t, t])], e?.tag || '')), field('안내', h('textarea', { name: 'guide', rows: 4, maxlength: 1000, value: e?.guide || '' })),
    tick('신청 받기', 'open', e?.open), h('div', { class: 'two' }, field('정원(0이면 제한 없음)', h('input', { name: 'max', type: 'number', min: 0, max: 999, value: e?.max || 0 })), field('신청 마감일', h('input', { name: 'until', type: 'date', value: e?.until || '' }))),
    canUse(data, 'form') && field(e?.form ? '신청서 양식 바꾸기' : '신청서 양식(있을 때만)', file, e?.form ? `지금 올려 둔 파일: ${e.form.name}` : '한글 파일을 올리면 학생이 이 행사에서 내려받습니다. PDF와 워드도 되고, 5MB까지입니다.'), drop, error, h('div', { class: 'actions' }, h('button', { class: 'btn main' }, '저장'))));
}
const personKind = (p) => (p.role === 'student' ? cohortName(p.cohort, data.year) : p.role === 'parent' ? `보호자(자녀 ${p.cohort} 입학)` : '교직원');
async function eventPeople(e) {
  const list = h('div', {}, h('p', { class: 'empty' }, '불러오는 중입니다.')), d = dialog(`${e.title} · 참여 확인`, h('p', { class: 'hint' }, '온 사람을 모두 체크하고 저장합니다. 신청하지 않고 온 학생도 체크할 수 있습니다. 참여한 학생의 회원 카드와 확인서에 나옵니다.'), list);
  const r = await run(null, () => api('event/people', { id: e.id })); if (!r) { d.close(); return; }
  const on = new Set(r.people.filter((p) => p.came).map((p) => p.id)), num = h('b', {}), rows = (l) => h('ul', { class: 'picks' }, l.map((p) => h('li', {}, h('label', { class: 'tick' }, h('input', { type: 'checkbox', checked: on.has(p.id), onchange: (x) => { if (x.target.checked) on.add(p.id); else on.delete(p.id); count(); } }), h('span', {}, p.name, h('small', {}, personKind(p))))))), count = () => { num.textContent = `${on.size}명 참여`; }, applied = r.people.filter((p) => p.applied), rest = r.people.filter((p) => !p.applied);
  fill(list, h('h3', {}, `신청한 사람 ${applied.length}명`), applied.length ? [btn('신청한 사람 모두 체크', () => { applied.forEach((p) => on.add(p.id)); const box2 = list.querySelectorAll('.picks')[0]; box2.querySelectorAll('input').forEach((x) => { x.checked = true; }); count(); }), rows(applied)].reduce((a, x) => (a.append(x), a), h('div', {})) : h('p', { class: 'hint' }, '아직 없습니다.'), h('details', {}, h('summary', {}, `신청하지 않은 학생 ${rest.length}명`), rows(rest)), h('div', { class: 'actions sticky' }, num, canUse(data, 'print') && btn('명단 출력', (b) => openPaper(b, { title: `${e.title} 명단`, options: [['only', '신청한 사람만', applied.length > 0], ['sign', '서명 칸 넣기', true]], make: (o) => { const l = o.only ? applied : r.people.filter((p) => p.applied || on.has(p.id)); if (!l.length) throw new Error('신청하거나 참여한 사람이 없습니다.'); return [['h1', e.title], ['small', [span(e), e.time, e.place].filter(Boolean).join(' · ')], ['table', [['번호', '이름', '구분', '참여', ...(o.sign ? ['서명'] : [])], ...l.map((p, i) => [String(i + 1), p.name, personKind(p), on.has(p.id) ? '참여' : '', ...(o.sign ? [''] : [])])], o.sign ? [10, 22, 30, 13, 25] : [12, 30, 40, 18]], ['small', `모두 ${l.length}명`]]; } })), btn('저장', (b) => run(b, async () => { setHome((await api('event/came', { id: e.id, ids: [...on] })).home); d.close(); toast('참여를 저장했습니다.'); route(true); }), 'main')));
  count();
}

// ---------- 확인할 일: 맡은 교직원만 ----------
async function todoPage() {
  if (!data.todo) { go('#/'); return; }
  const t = data.todo, story = data.menus.find((m) => m.type === 'story'), waits = [...data.stories.filter((p) => p.wait && story?.manage), ...data.posts.filter((p) => p.wait && menuOf(p.menuId)?.manage)], box2 = h('div', {}), grow = data.menus.find((m) => m.type === 'growth'), may = data.me.may;
  const row = (n, text, href) => h('li', {}, h('a', { href }, h('b', {}, text), h('small', {}, n ? `${n}건` : '없음')));
  frame('확인할 일', h('h1', { class: 'plain' }, '확인할 일'), h('ul', { class: 'lines big' }, story?.manage && row(t.help, '초안 부탁', `#/m/${story.id}/help`), grow?.manage && row(t.growth, '답을 기다리는 이야기', `#/m/${grow.id}`), may.includes('members') && row(t.members, '가입 신청과 회원 관리', admin.token ? 'admin.html#members' : '#/members'), may.includes('alumni') && row(t.alumni, '졸업생 관리', admin.token ? 'admin.html#members' : '#/members/grad')), h('h2', {}, `확인할 글 ${waits.length}`), waits.length ? h('ul', { class: 'lines big' }, waits.map(postLine)) : empty('확인할 글이 없습니다.'), box2);
  const draw = (r) => fill(box2, h('h2', {}, `도움을 청한 알림 ${r.reports.length}`), r.reports.length ? h('ul', { class: 'lines big' }, r.reports.map((x) => h('li', { class: 'report' }, h('p', {}, h('b', {}, x.kind === 'comment' ? `댓글: ${x.words}` : `글: ${x.title}`)), h('small', {}, `쓴 사람 ${byline(x.author)} · 알린 사람 ${byline(x.by)} · ${ago(x.at)}`), x.reason && h('p', {}, x.reason), h('div', { class: 'small-tools' }, h('a', { class: 'btn', href: `#/p/${x.postId}` }, '글 보기'), btn('확인했습니다', (b) => run(b, async () => { draw(await api('report/done', { id: x.id })); data.todo.reports = Math.max(0, data.todo.reports - 1); })))))) : empty('알림이 없습니다.'));
  const r = await run(null, () => api('report/list')); if (r) draw(r);
}

// ---------- 내 계정 ----------
function account() {
  if (admin.token) { const d0 = dialog('관리자', h('p', {}, '관리자로 보고 있습니다. 글과 행사를 올리면 쓴 사람이 ‘관리자’로 나옵니다.'), h('div', { class: 'actions' }, h('a', { class: 'btn', href: 'admin.html' }, '관리자 화면'), btn('관리자 로그아웃', (b) => run(b, async () => { await api('admin/logout').catch(() => {}); session.home = null; admin.token = ''; d0.close(); location.replace('admin.html'); }), 'main'))); return; }
  const used = h('span', {}); navigator.storage?.estimate?.().then((x) => { if (x.usage) used.textContent = ` · 이 기기에서 ${Math.max(1, Math.round(x.usage / 1048576))}MB 사용`; }).catch(() => {});
  const error = errorLine(), me = data.me, mine = me.grants.map((g) => (g === 'all' ? '모든 메뉴' : g === 'members' ? '회원 관리' : g === 'alumni' ? '졸업생 관리' : menuOf(g)?.name)).filter(Boolean);
  const d = dialog('내 계정', h('p', {}, h('b', {}, byline(me)), h('br'), h('small', {}, me.role === 'student' ? cohortName(me.cohort, data.year) : me.role === 'parent' ? (me.childId ? `${me.child} 학생(${cohortName(me.cohort, data.year)})과 이어져 있습니다` : `자녀 ${me.child} 학생이 가입하고 승인되면 저절로 이어집니다`) : mine.length ? `맡은 일: ${mine.join(', ')}` : '교직원')),
    h('div', { class: 'row' }, ['members', 'alumni'].some((g) => me.may.includes(g)) && h('a', { class: 'btn', href: '#/members', onclick: () => d.close() }, '회원 관리'), me.grad && h('a', { class: 'btn', href: '#/alumni', onclick: () => d.close() }, '내 근황과 동의'), window.appInstall?.('btn')),
    h('details', {}, h('summary', {}, '핀번호 바꾸기'), h('form', { onsubmit: (e) => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); run(e.submitter, async () => { await api('pin', f); e.target.reset(); toast('핀번호를 바꾸었습니다. 다른 기기에서는 다시 로그인합니다.'); }, error); } }, pinField('지금 핀번호', 'pin', 'current-password'), pinField('새 핀번호(숫자 6자리)', 'newPin', 'new-password'), error, h('button', { class: 'btn main' }, '바꾸기'))),
    h('details', {}, h('summary', {}, '이 기기에 보관한 것'), h('p', {}, session.kept ? '화면 파일과 지난번에 본 글, 사진을 이 기기에 보관해 빨리 열립니다. 로그아웃하면 글과 사진은 모두 지워집니다.' : '화면 파일만 보관합니다. 지난번에 본 글은 창을 닫으면 지워집니다.'), h('small', {}, `화면 ${PAGE}판 · 서버 ${data.server}판${data.server < NEED ? '(새 서버 코드를 배포해 주세요)' : ''}`, used), h('p', {}, btn('화면 파일 새로 받기', (b) => run(b, refreshFiles)), h('small', {}, ' 화면이 이상할 때 누릅니다. 로그인은 그대로입니다.'))),
    h('div', { class: 'actions' }, btn('로그아웃', (b) => run(b, async () => { await api('logout').catch(() => {}); session.clear(); data = null; d.close(); history.replaceState(null, '', location.pathname); login(); }))));
}

// ---------- 길 찾기 ----------
let lastHash = '';
// 화면 파일을 그때 불러와 엽니다. 받는 사이에 다른 곳으로 갔으면 그리지 않습니다
async function open(file, fn, ...args) {
  const mark = location.hash, mod = await import(`./${file}.js?v=20270101c`);
  if (location.hash === mark && data) mod[fn]({ ...ctx, frame, head, empty, big, refresh, keepLeave: (f) => { leave = f; } }, ...args);
}
async function route(stay) {
  if (!data) return;
  if (leave && location.hash !== lastHash) { leave(); leave = null; }
  const moved = location.hash !== lastHash; lastHash = location.hash;
  const [, kind, a, b, c] = location.hash.split('/').map(decodeURIComponent), y = scrollY, m = a && menuOf(a);
  try {
    if (kind === 'm' && m) {
      if (m.type === 'board' || m.type === 'alumni') boardPage(m); else if (m.type === 'story') { if (b === 'help' && m.manage) await open('story', 'helpPage', m); else storyPage(m); } else if (m.type === 'event') eventPage(m, b);
      else if (m.type === 'link') { go('#/'); return; } else await open('growth', 'growthPage', m, b, c);
    } else if (kind === 'p' && a) postPage(a); else if (kind === 'write' && m?.type === 'story') await open('story', 'writeStory', m, b, c); else if (kind === 'write' && a) writePage(a, b); else if (kind === 'alumni' && data.me.grad) await open('alumni', 'alumniPage'); else if (kind === 'book') await open('book', 'bookPage'); else if (kind === 'todo') todoPage();
    else if (kind === 'members' && ['members', 'alumni'].some((g) => data.me.may.includes(g))) { const mod = await import('./members.js?v=20270101c'); frame('회원 관리', h('h1', { class: 'plain' }, data.me.may.includes('members') ? '회원 관리' : '졸업생 관리'), h('div', { id: 'members' })); mod.membersPanel($('#members'), { all: false, seg: a, site: data.site }); }
    else { homePage(); if (stay !== true && Date.now() - at > 60000) refresh().catch(() => {}); }
  } catch (e) { console.error(e); frame('', empty('화면을 불러오지 못했습니다. 인터넷 연결을 확인하고 새로 고쳐 주세요.', btn('새로 고침', () => location.reload()))); }
  if (stay === true) scrollTo(0, y); else if (moved) { scrollTo(0, 0); main?.focus({ preventScroll: true }); }
}
addEventListener('hashchange', () => { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); route(); });
addEventListener('beforeunload', () => leave?.());

// ---------- 시작: 지난번 화면을 먼저 보여 주고 서버의 새 내용으로 바꿉니다 ----------
if (session.token || admin.token) {
  data = session.home;
  if (data) { try { route(); } catch { data = null; } }
  refresh().catch((e) => { if (e.status === 401) dispatchEvent(new CustomEvent('casg:out', { detail: e.message })); else if (!data) fill(root, h('main', { class: 'gate-wait' }, logo(), h('p', {}, e.message), btn('다시 시도', () => location.reload(), 'main'))); else toast('새 내용을 받지 못해 지난번 화면을 보여 드립니다.'); });
} else { login(); loadFront().then(() => { if (!data && !root.contains(document.activeElement) && ![...root.querySelectorAll('input')].some((x) => x.type !== 'checkbox' && x.value)) login(); }).catch((e) => { if (!front.year) toast(e.message); }); }
