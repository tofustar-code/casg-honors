// 관리자 화면: 코드를 고치지 않고 메뉴, 기능, 담당자, 회원과 졸업생, 화면의 글을 바꿉니다.
import { $, FEATURE_WORDS, HOME_TYPES, NEED, PAGE, WORDS, WORD_GROUPS, admin, api, ask, box as store, btn, clock, dayMs, dialog, errorLine, field, fill, h, homeMenus, icon, logo, menuIcon, out, refreshFiles, run, saveFile, select, session, shrink, tick, toast } from './core.js?v=20270101c';
import { membersPanel } from './members.js?v=20270101c';

const root = $('#app');
let st = null, touched = false, found = null; // touched: 고치던 칸이 있음, found: 저절로 해 본 점검 결과
// 창을 닫을 때까지 지난번 내용을 기억해 바로 보여 줍니다. 로그아웃하면 지웁니다
const STATE = 'casg_admin_state', keep = (v) => store.set(sessionStorage, STATE, v ? JSON.stringify(v) : '');
addEventListener('input', () => { touched = true; });
const TYPES = { board: '게시판', event: '행사와 신청', story: '학생 이야기', growth: '성장 기록', alumni: '선배와 묻고 답하기', link: '링크' }, LOOKS = { list: '목록(공지에 알맞음)', photo: '사진 카드', talk: '이야기 나눔' }, WRITE = { manager: '담당자만', staff: '모든 교직원', student: '학생, 졸업생, 교직원', all: '모두(보호자도)' }, COLORS = { navy: '남색', gold: '금색', sky: '하늘', leaf: '초록', wine: '자주', stone: '회색' };
const VIEW = { all: '모두', now: '졸업생 빼고 모두', student: '학생, 졸업생, 교직원(보호자 빼고)', parent: '보호자와 교직원', grad: '졸업생과 교직원', staff: '교직원만' };
const TABS = { start: '처음', menus: '메뉴', features: '기능', grants: '담당자', members: '회원', site: '화면 글', check: '점검과 백업', help: '도움말' };
addEventListener('casg:out', (e) => { admin.token = ''; st = null; keep(); login(e.detail); });

function login(message) {
  const error = errorLine();
  fill(root, h('main', { class: 'gate-wait' }, h('h1', {}, logo()), h('p', {}, message || '관리자 비밀번호로 들어갑니다.'), h('form', { onsubmit: (e) => { e.preventDefault(); run(e.submitter, async () => { const r = await api('admin/login', { password: e.target.password.value }); session.home = null; admin.token = r.admin; st = r.state; draw(); later(); }, error); } }, field('관리자 비밀번호', h('input', { name: 'password', type: 'password', autocomplete: 'current-password', required: true })), error, h('button', { class: 'btn main wide' }, '들어가기')), h('a', { href: 'index.html' }, '서여 아너스 첫 화면으로')));
}
// 들어온 뒤 뒤에서: 한 주가 지났으면 데이터 사본을 만들고, 고칠 것이 있는지 살핍니다
async function later() {
  if (st.server < NEED) return;
  if (st.due) await api('keep').catch(() => {});
  const r = await api('admin/health').catch(() => null);
  if (!r || !st) return;
  found = r.checks.filter((c) => c.level !== 'ok');
  if ((location.hash.slice(1) || 'start') === 'start' && !$('dialog[open]')) draw();
}
const save = (b, action, body, words, error) => run(b, async () => { st = await api(action, body); draw(); toast(words || '저장했습니다. 바로 반영됩니다.'); return true; }, error);
function draw() {
  if (!st) return;
  touched = false; keep(st);
  const tab = TABS[location.hash.slice(1)] ? location.hash.slice(1) : 'start', box = h('main', { id: 'main' }), waits = st.members.filter((u) => u.status === 'wait').length;
  document.title = `${TABS[tab]} | 서여 아너스 관리자`;
  fill(root, h('header', { class: 'top' }, h('a', { class: 'home', href: '#start' }, logo(), h('small', {}, '관리자')), h('nav', { class: 'admin-nav', 'aria-label': '관리 메뉴' }, Object.entries(TABS).map(([k, t]) => h('a', { class: 'nav', href: `#${k}`, 'aria-current': k === tab ? 'page' : null }, t, k === 'members' && waits > 0 && h('em', { class: 'mark on' }, waits)))), h('div', { class: 'top-right' }, h('a', { class: 'btn', href: 'index.html' }, '사이트 보기'), btn('로그아웃', (b) => run(b, async () => { await api('admin/logout').catch(() => {}); session.home = null; admin.token = ''; st = null; keep(); login('로그아웃했습니다.'); })))), box);
  ({ start, menus, features, grants, members, site, check, help })[tab](box);
}
addEventListener('hashchange', () => { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); draw(); scrollTo(0, 0); });
const title = (t, hint) => h('div', { class: 'head' }, h('div', {}, h('h1', {}, t), hint && h('p', {}, hint)));

function start(box) {
  const t = st.todo || {}, n = (f) => st.members.filter(f).length, lead = n((u) => u.grants.length), old = st.server < NEED;
  const row = (href, name, text) => h('li', {}, h('a', { href }, h('b', {}, name), h('small', {}, text)));
  box.append(title('무엇을 할까요?'), old ? h('p', { class: 'note' }, '서버 코드가 화면보다 예전 것입니다. 새 Code.gs를 붙여 넣고 새 버전으로 배포해 주세요. 순서는 도움말에 있습니다.') : '',
    found?.length ? h('section', { class: 'part' }, h('h2', {}, '살펴볼 것'), h('ul', { class: 'checks' }, found.map((c) => h('li', { class: c.level }, h('b', {}, c.name), h('span', {}, c.text))))) : '',
    h('dl', { class: 'sums' }, [['재학생', `${n((u) => u.role === 'student' && !u.grad && u.status === 'on')}명`], ['졸업생', `${n((u) => u.grad && u.status === 'on')}명`], ['보호자', `${n((u) => u.role === 'parent' && u.status === 'on')}명`], ['교직원', `${n((u) => u.role === 'staff' && u.status === 'on')}명`], ['승인 기다림', `${n((u) => u.status === 'wait')}명`], ['이번 달 이야기', `${st.month}편`]].map(([a, b]) => h('div', {}, h('dt', {}, a), h('dd', {}, b)))),
    h('ul', { class: 'lines big' }, row('#members', '가입 승인과 핀번호 초기화', t.members ? `${t.members}명이 기다립니다` : '기다리는 사람이 없습니다'), row('#members', '졸업생 관리', t.alumni ? `확인할 졸업생 ${t.alumni}명` : '동의, 근황, 정리 부탁을 봅니다'), row('index.html#/todo', '확인할 글과 알림', `초안 부탁 ${t.help || 0}건 · 글 ${t.posts || 0}건 · 답을 기다리는 이야기 ${t.growth || 0}건 · 알림 ${t.reports || 0}건`), row('index.html', '공지, 행사, 활동기록 올리기', '사이트를 관리자로 엽니다. 메뉴마다 글쓰기와 행사 넣기 단추가 있습니다'), row('index.html#/book', '연말 책 만들기', '학생 이야기를 모아 인쇄용 책으로 만듭니다'), row('#menus', '메뉴 더하기, 이름과 순서 바꾸기, 숨기기', `메뉴 ${st.menus.length}개`), row('#features', '출력, 확인서, 보고서, 마감 알림 켜고 끄기, 사진 용량', '쓰지 않는 기능은 숨깁니다'), row('#grants', '선생님께 메뉴와 회원, 졸업생 맡기기', lead ? `${lead}명이 맡고 있습니다` : '아직 정하지 않았습니다'), row('#site', '화면의 글, 급한 알림, 첫 화면 순서 바꾸기', st.joinOpen ? '지금 가입을 받고 있습니다' : '지금 가입을 받지 않습니다'), row('#check', '점검하고 백업하기', `화면 ${PAGE}판 · 서버 ${st.server}판`), row('#help', '도움말', '문제가 생겼을 때와 구글 시트, 사진 폴더 바로가기')),
    h('h2', {}, '해마다 3월에 할 일'), h('ol', {}, ['학년은 입학연도로 계산해 3월 1일에 저절로 올라가고, 3년이 지난 학생은 졸업생으로 바뀝니다.', '점검과 백업에서 백업을 받아 둡니다.', '행사·신청에 새 학년도 행사를 넣습니다. 지난 행사와 이야기는 그대로 남습니다.', '졸업생은 들어올 때 이어서 함께할지 스스로 정합니다. 회원의 졸업생에서 정리를 부탁한 사람과 정하지 않은 사람을 확인합니다.', '신입생과 보호자에게 가입 안내장을 나눠 주거나, 학생은 명단으로 한꺼번에 만듭니다.', '담당자를 새 학년도에 맞게 다시 정합니다.'].map((x) => h('li', {}, x))));
}

// ---------- 메뉴 ----------
function menus(box) {
  const ids = st.menus.map((m) => m.id), move = (i, n) => (b) => { const l = [...ids]; l.splice(i + n, 0, l.splice(i, 1)[0]); save(b, 'admin/menu/sort', { ids: l }, '순서를 바꾸었습니다.'); };
  box.append(title('메뉴', '이름, 순서, 보일 사람, 쓰는 사람을 정합니다. 저장하면 바로 반영됩니다. 첫 화면에 보일 메뉴와 순서는 화면 글에서 고릅니다.'), h('div', { class: 'small-tools' }, btn('메뉴 더하기', () => menuEdit(), 'main')),
    h('ul', { class: 'people menus' }, st.menus.map((m, i) => h('li', { 'data-color': m.color }, h('button', { type: 'button', onclick: () => menuEdit(m) }, icon(menuIcon(m)), h('b', {}, m.name), h('small', {}, [TYPES[m.type], ['board', 'alumni'].includes(m.type) && `글 ${m.posts}개, 쓰는 사람: ${WRITE[m.write]}`, m.type === 'story' && `이야기 ${m.posts}편`, m.check && ['board', 'alumni', 'story'].includes(m.type) && '확인 뒤 공개'].filter(Boolean).join(' · ')), h('span', {}, m.hidden && h('em', { class: 'mark' }, '숨김'), m.view !== 'all' && h('em', { class: 'mark' }, VIEW[m.view]))), h('div', { class: 'order' }, btn('↑', move(i, -1), '', { disabled: i === 0, 'aria-label': `${m.name} 위로` }), btn('↓', move(i, 1), '', { disabled: i === ids.length - 1, 'aria-label': `${m.name} 아래로` }))))));
}
function menuEdit(m) {
  const error = errorLine(), type = select('type', [['board', '게시판'], ['link', '다른 웹페이지 링크']], m?.type, { onchange: () => turn() }), kind = () => m?.type || type.value;
  const isBoard = () => ['board', 'alumni'].includes(kind()), board = h('div', {}, field('보이는 모양', select('look', Object.entries(LOOKS), m?.look)), field('글을 쓰는 사람', select('write', Object.entries(WRITE), m?.write || 'all'))), rules = h('div', {}, tick('학생과 보호자가 올린 글은 담당자가 확인한 뒤에 보이기', 'check', m?.check), tick('댓글 받기', 'talk', m ? m.talk : true)), link = field('연결할 주소', h('input', { name: 'url', maxlength: 500, inputmode: 'url', placeholder: 'https://', value: m?.url || '' })), tags = field('분류(한 줄에 하나, 12개까지)', h('textarea', { name: 'tags', rows: 5, value: (m?.tags || []).join('\n') }), '분류를 빼도 이미 쓴 글은 그대로 있습니다.');
  const turn = () => { board.hidden = !isBoard(); rules.hidden = !isBoard() && kind() !== 'story'; link.hidden = kind() !== 'link'; tags.hidden = ['link', 'story', 'growth'].includes(kind()); };
  const d = dialog(m ? `${m.name} 고치기` : '메뉴 더하기', h('form', { onsubmit: async (e) => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)), on = (k) => !!e.target[k]?.checked; if (await save(e.submitter, 'admin/menu', { ...f, id: m?.id, type: kind(), hidden: on('hidden'), check: on('check'), talk: on('talk'), tags: f.tags.split('\n').map((t) => t.trim()).filter(Boolean) }, undefined, error)) d.close(); } },
    !m && field('종류', type), field('이름', h('input', { name: 'name', maxlength: 12, required: true, value: m?.name || '' })), field('설명', h('input', { name: 'intro', maxlength: 120, value: m?.intro || '' })), h('div', { class: 'two' }, field('색', select('color', Object.entries(COLORS), m?.color)), field('보일 사람', select('view', Object.entries(VIEW), m?.view))), board, rules, link, tags, tick('이 메뉴 숨기기', 'hidden', m?.hidden, '글과 기록은 지워지지 않습니다.'), error,
    h('div', { class: 'actions' }, m?.type === 'board' && m.posts > 0 && st.menus.some((x) => x.type === 'board' && x.id !== m.id) && btn('글 옮기기', () => { d.close(); movePosts(m); }), m && ['board', 'link'].includes(m.type) && !m.posts && btn('메뉴 지우기', async (b) => { if (await ask('메뉴 지우기', `‘${m.name}’ 메뉴를 지울까요?`, '지우기', true) && await save(b, 'admin/menu/delete', { id: m.id }, '지웠습니다.', error)) d.close(); }, 'danger'), h('button', { class: 'btn main' }, '저장'))));
  turn();
}

function movePosts(m) {
  const error = errorLine(), to = select('to', st.menus.filter((x) => x.type === 'board' && x.id !== m.id).map((x) => [x.id, x.name])), d = dialog('글 옮기기', h('p', {}, `‘${m.name}’의 글 ${m.posts}개를 댓글, 사진과 함께 다른 게시판으로 모두 옮깁니다. 옮긴 뒤에는 이 메뉴를 지울 수 있습니다.`), field('옮길 게시판', to), h('p', { class: 'note' }, '옮긴 글은 새 게시판의 글과 섞입니다. 먼저 점검과 백업에서 사본을 만들어 두면 안전합니다.'), error, h('div', { class: 'actions' }, btn('모두 옮기기', async (b) => { if (await save(b, 'admin/menu/move', { from: m.id, to: to.value }, '글을 옮겼습니다.', error)) d.close(); }, 'main')));
}

// ---------- 기능: 켜고 끄기, 사진 용량, 속도 ----------
const FEATURES = [
  ['gemini', '제미나이와 초안 부탁', '이야기를 쓸 때 제미나이 요청문을 복사하거나 선생님께 초안을 부탁하는 단추입니다. 이름과 학교 이름은 가려서 복사합니다.', { all: '모두 쓰기', ask: '선생님께 부탁하기만', off: '숨기기' }],
  ['goal', '목표 세우기', '성장기록에서 네 가지 힘의 목표를 세우고 돌아봅니다.', { all: '쓰기', off: '숨기기' }],
  ['book', '성장책', '학생은 내 글로, 보호자는 자녀의 글로 책을 만듭니다. 숨겨도 이야기 담당 선생님은 연말 책을 만들 수 있습니다.', { all: '보이기', off: '숨기기' }],
  ['print', '한글·PDF 출력', '게시판, 이야기, 성장기록, 행사 목록, 신청자 명단의 출력 단추입니다.', { all: '모두에게 보이기', staff: '교직원에게만 보이기', off: '숨기기' }],
  ['calendar', '월간 행사표', '한 달 행사을 달력 한 장으로 출력합니다.', { all: '모두에게 보이기', staff: '교직원에게만 보이기', off: '숨기기' }],
  ['cert', '참여 확인서', '참여를 체크한 행사을 모아 학생마다 한 장씩 만듭니다.', { staff: '행사 담당 선생님만', all: '학생도 자기 것 출력', off: '숨기기' }],
  ['report', '월간 운영 보고서', '한 달의 행사, 참여 인원, 글, 사진을 한 번에 묶습니다.', { staff: '행사 담당 선생님만', off: '숨기기' }],
  ['soon', '신청 마감 알림', '마감이 가까운 행사을 첫 화면 위쪽에 먼저 보여 줍니다. 이미 신청했거나 정원이 찬 행사은 나오지 않습니다.', { all: '보이기', off: '숨기기' }],
  ['form', '신청서 양식', '행사에 한글 신청서를 올리고 내려받습니다. 숨겨도 올려 둔 파일은 지우지 않습니다.', { all: '보이기', off: '숨기기' }],
];
const PARTS = { events: '행사과 참여 인원 표', grades: '학년별 참여 학생', posts: '학생 이야기와 활동 기록 목록', photos: '사진', memo: '돌아보기 쓰는 칸' };
function features(box) {
  const f = st.features;
  if (!f) { box.append(title('기능'), h('p', { class: 'note' }, '새 서버 코드를 배포하면 쓸 수 있습니다. 순서는 도움말에 있습니다.')); return; }
  const error = errorLine(), ev = st.menus.find((m) => m.type === 'event'), say = (k, name, hint, long) => field(name, h(long ? 'textarea' : 'input', { name: k, maxlength: FEATURE_WORDS[k][1], rows: long ? 2 : null, placeholder: FEATURE_WORDS[k][0], value: f[k] || '' }), hint), num = (k, name, min, max, hint) => field(name, h('input', { name: k, type: 'number', inputmode: 'numeric', min, max, required: true, value: f[k] }), hint);
  const more = { calendar: () => say('calFoot', '행사표 아래에 넣을 글', '문의 전화나 준비물을 적습니다. 비우면 나오지 않습니다.', true), cert: () => [h('div', { class: 'two' }, say('certTitle', '제목'), say('certSign', '아래에 넣을 이름', '비우면 맨 아래 글이 나옵니다.')), say('certText', '확인하는 글', '', true)],
    report: () => [h('p', { class: 'hint' }, '처음부터 체크해 둘 내용입니다. 출력할 때마다 바꿀 수 있습니다.'), Object.entries(PARTS).map(([k, t]) => tick(t, `part-${k}`, f.reportParts.includes(k))), num('reportPhotos', '사진 수(0~12장)', 0, 12)], soon: () => num('soonDays', '며칠 전부터 보일까요?', 0, 14, '1이면 마감 하루 전부터, 0이면 마감하는 날에만 나옵니다.') };
  box.append(title('기능', '쓰지 않는 기능은 숨기고, 다시 쓸 때 보이게 합니다. 저장하면 바로 반영되고 자료는 지워지지 않습니다.'), h('form', { class: 'sheet', onsubmit: (e) => { e.preventDefault(); const v = Object.fromEntries(new FormData(e.target)); save(e.submitter, 'admin/features', { features: { ...v, soonDays: +v.soonDays, reportPhotos: +v.reportPhotos, reportParts: Object.keys(PARTS).filter((k) => e.target[`part-${k}`].checked) } }, undefined, error); } },
    FEATURES.map(([k, name, hint, modes]) => h('fieldset', {}, h('legend', {}, name), h('p', { class: 'hint' }, hint), field('누구에게 보일까요?', select(k, Object.entries(modes), f[k])), more[k]?.())),
    h('fieldset', {}, h('legend', {}, '속도와 용량'), field('글 미리 받기', select('ahead', [['all', '켜기(빠름)'], ['off', '끄기(데이터 절약)']], f.ahead), '첫 화면을 연 뒤 최근 글과 내 기록을 미리 받아, 눌렀을 때 바로 열립니다.'), field('새로 올리는 사진의 크기', select('photo', [['small', '작게: 한 장에 약 130KB까지'], ['normal', '보통: 한 장에 약 240KB까지'], ['large', '크게: 한 장에 약 450KB까지']], f.photo), '올리기 전에 기기에서 줄입니다. 화면으로 보고 A4에 넣기에는 보통이면 충분합니다.')),
    error, h('div', { class: 'actions' }, btn('처음 설정으로', async (b) => { if (await ask('처음 설정으로', '기능 설정과 확인서 글을 모두 처음으로 되돌릴까요?', '되돌리기')) save(b, 'admin/features', {}); }), h('button', { class: 'btn main' }, '저장'))),
    h('section', { class: 'part' }, h('h2', {}, '다른 곳에서 켜고 끄는 것'), h('ul', { class: 'lines' }, [['#menus', '메뉴 숨기기, 댓글 받기, 학생 글 확인', '메뉴에서 이름을 누릅니다'], ['#site', '첫 화면의 별길, 회원 카드, 메뉴 순서, 가입 받기', '화면 글'], ...(ev ? [[`index.html#/m/${ev.id}/out`, '보고서, 확인서, 행사표 만들러 가기', '행사·신청의 출력']] : [])].map(([u, a, b]) => h('li', {}, h('a', { href: u }, h('b', {}, a), h('small', {}, b)))))), photoPart());
}
// 예전에 크게 올린 사진을 이 화면에서 줄여 다시 넣습니다. 서버는 그림을 줄일 수 없어 브라우저가 합니다
function photoPart() {
  const now = h('div', {}), error = errorLine(), mb = (n) => (n < 1048576 ? `${Math.round(n / 1024)}KB` : `${(n / 1048576).toFixed(1)}MB`); let stop = false;
  const show = (r, words) => fill(now, words && h('p', { class: 'note' }, words), h('p', {}, h('b', {}, `사진 ${r.count}장`), `, 크기를 아는 사진은 ${mb(r.bytes)}${r.unknown ? `. 예전에 올려 크기를 모르는 사진 ${r.unknown}장` : ''}`), r.todo.length ? h('div', { class: 'small-tools' }, btn(`사진 ${r.todo.length}장 살펴보고 줄이기`, (b) => go(b, r.todo), 'main')) : h('p', { class: 'hint' }, '더 줄일 사진이 없습니다.'));
  const go = (b, ids) => run(b, async () => {
    if (!await ask('사진 줄이기', `사진 ${ids.length}장을 한 장씩 살펴보고, 큰 것만 줄입니다. 원래 크기로는 되돌릴 수 없고, 예전 파일은 드라이브 휴지통에 30일 동안 남습니다.`, '줄이기')) return;
    stop = false; const state = h('p', { class: 'note', role: 'status' }), size = st.features.photo; let n = 0, less = 0, cut = 0, lost = 0, row = 0;
    fill(now, state, btn('멈추기', () => { stop = true; }));
    for (const id of ids) {
      if (stop || !now.isConnected) break;
      state.textContent = `${ids.length}장 가운데 ${++n}번째를 보는 중입니다. ${cut}장, ${mb(less)}를 줄였습니다. 이 화면을 열어 두세요.`;
      try {
        const src = (await api('photos', { ids: [id], full: true })).photos[id]; if (!src) { lost++; continue; }
        const [head, b64] = src.split(','), was = Math.round(b64.length * 0.75), bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)), s = await shrink(new Blob([bytes], { type: head.slice(5, head.indexOf(';')) }), size), next = Math.round((s.data.length - s.data.indexOf(',')) * 0.75);
        if (next < was * 0.85) { await api('admin/photo/put', { id, ...s }); cut++; less += was - next; } else await api('admin/photo/put', { id });
        row = 0;
      } catch (e) { if (e.status === 401) throw e; lost++; if (++row >= 5) { toast('여러 번 실패해 멈추었습니다. 잠시 뒤에 이어서 해 주세요.'); break; } }
    }
    const r = await api('admin/photos'); show(r, `${cut}장을 줄여 ${mb(less)}를 아꼈습니다.${lost ? ` 살펴보지 못한 사진이 ${lost}장 있습니다.` : ''}`);
  }, error);
  fill(now, btn('사진 용량 보기', (b) => run(b, async () => show(await api('admin/photos')), error)));
  return h('section', { class: 'part' }, h('h2', {}, '사진 용량'), h('p', { class: 'hint' }, '구글 드라이브에 둔 사진의 크기를 보고, 큰 사진을 줄입니다. 글에서 뺀 사진은 휴지통으로 가고, 올리다 만 사진은 사흘 뒤 저절로 지웁니다.'), now, error);
}

// ---------- 담당자 ----------
const grantName = (g) => (g === 'all' ? '모든 메뉴' : g === 'members' ? '회원 관리' : g === 'alumni' ? '졸업생 관리' : st.menus.find((m) => m.id === g)?.name);
function grants(box) {
  const staff = st.members.filter((u) => u.role === 'staff' && u.status === 'on').sort((a, b) => b.grants.length - a.grants.length || a.name.localeCompare(b.name, 'ko'));
  box.append(title('담당자', '교직원에게 메뉴와 회원, 졸업생을 나누어 맡깁니다. 맡은 선생님은 그 메뉴에서 글과 행사를 올리고, 학생 글을 확인하고, 이야기에 답합니다. 관리자 비밀번호는 필요하지 않습니다.'),
    h('div', { class: 'scroll' }, h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, '메뉴'), h('th', {}, '맡은 선생님'))), h('tbody', {}, [...st.menus.filter((m) => m.type !== 'link').map((m) => m.id), 'members', 'alumni'].map((g) => h('tr', {}, h('th', {}, grantName(g)), h('td', {}, staff.filter((u) => u.grants.includes(g) || (!['members', 'alumni'].includes(g) && u.grants.includes('all')) || (u.grants.includes('alumni') && st.menus.some((m) => m.id === g && (m.type === 'alumni' || m.view === 'grad')))).map((u) => u.name).join(', ') || '관리자만')))))),
    h('h2', {}, '선생님을 골라 맡기기'), staff.length ? h('ul', { class: 'people' }, staff.map((u) => h('li', {}, h('button', { type: 'button', onclick: () => edit(u) }, h('b', {}, u.name), h('small', {}, u.grants.map(grantName).filter(Boolean).join(', ') || '맡은 일 없음'))))) : h('p', { class: 'empty' }, '승인한 교직원이 없습니다. 선생님이 가입 신청을 하면 회원에서 승인한 뒤 여기서 정합니다.'));
  function edit(u) {
    const error = errorLine(), list = [['all', '모든 메뉴', '아래 메뉴를 모두 맡습니다. 회원과 졸업생 관리는 따로 정합니다.'], ...st.menus.filter((m) => m.type !== 'link').map((m) => [m.id, m.name, TYPES[m.type]]), ['members', '회원 관리', '재학생과 보호자의 가입 승인, 핀번호 초기화, 중지와 삭제를 합니다.'], ['alumni', '졸업생 관리', '졸업생의 승인과 동의, 근황, 정리를 맡고, 졸업생이 쓰는 메뉴도 함께 맡습니다.']];
    const d = dialog(`${u.name} 선생님이 맡을 일`, h('form', { onsubmit: async (e) => { e.preventDefault(); if (await save(e.submitter, 'admin/grants', { id: u.id, grants: [...e.target.querySelectorAll('input:checked')].map((x) => x.name) }, '담당을 정했습니다.', error)) d.close(); } }, list.map(([k, t, w]) => tick(t, k, u.grants.includes(k), w)), error, h('div', { class: 'actions' }, h('button', { class: 'btn main' }, '저장'))));
  }
}
function members(box) { const at = h('div', {}); box.append(title('회원', '학생은 입학연도별로, 보호자와 교직원, 졸업생은 따로 나누어 봅니다.'), at); membersPanel(at, { all: true, site: st.site, first: { members: st.members, year: st.year, today: st.today }, changed: (r) => { st.members = r.members; } }); }

// ---------- 화면 글 ----------
function site(box) {
  const error = errorLine(), hide = st.site.hide || [], can = st.menus.filter((m) => HOME_TYPES.includes(m.type)), on = homeMenus(st.site, st.menus);
  let order = [...on, ...can.filter((m) => !on.includes(m))], shown = new Set(on.map((m) => m.id));
  const list = h('ul', { class: 'people menus' }), drawOrder = () => fill(list, ...order.map((m, i) => { const go = (n) => () => { order.splice(i + n, 0, order.splice(i, 1)[0]); touched = true; drawOrder(); }, x = tick(m.name, `home-${m.id}`, shown.has(m.id), m.hidden ? '숨긴 메뉴라 첫 화면에도 나오지 않습니다' : m.type === 'event' ? '다가오는 행사 네 개' : m.type === 'story' ? '최근 이야기 네 편' : m.type === 'alumni' ? '선배 소개와 최근 글' : LOOKS[m.look]); $('input', x).addEventListener('change', (e) => { if (e.target.checked) shown.add(m.id); else shown.delete(m.id); }); return h('li', { 'data-color': m.color }, x, h('div', { class: 'order' }, btn('↑', go(-1), '', { disabled: i === 0, 'aria-label': `${m.name} 위로` }), btn('↓', go(1), '', { disabled: i === order.length - 1, 'aria-label': `${m.name} 아래로` }))); }));
  drawOrder();
  const words = (k) => { const [basic, name, hint, max] = WORDS[k], long = max > 100; return field(name, h(long ? 'textarea' : 'input', { name: k, maxlength: max, rows: long ? 3 : null, placeholder: basic, value: st.site[k] || '' }), hint); };
  box.append(title('화면 글', '사이트 곳곳의 글과 첫 화면의 순서를 바꿉니다. 비우면 연한 글씨로 보이는 처음 글이 나옵니다.'), h('form', { class: 'sheet', onsubmit: (e) => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); save(e.submitter, 'admin/site', { site: { ...f, hide: ['trail', 'card'].filter((k) => !e.target[k].checked), home: order.filter((m) => shown.has(m.id)).map((m) => m.id) }, joinOpen: e.target.joinOpen.checked }, undefined, error); } },
    Object.entries(WORD_GROUPS).map(([g, keys]) => h('fieldset', {}, h('legend', {}, g), keys.map(words), g === '첫 화면' && [tick('올해의 별길 보이기', 'trail', !hide.includes('trail'), '행사마다 별을 놓은 금빛 곡선입니다.'), tick('회원 카드 보이기', 'card', !hide.includes('card')), h('h3', {}, '첫 화면에 보일 메뉴와 순서'), list])), h('fieldset', {}, h('legend', {}, '가입'), tick('가입 신청 받기', 'joinOpen', st.joinOpen, '닫아도 명단으로 회원을 만들 수 있습니다.')), error, h('div', { class: 'actions' }, h('button', { class: 'btn main' }, '저장'))));
}

async function restore(file) {
  let t, set;
  const json = (k) => { const v = set.find((x) => x.key === k)?.value; try { return v ? JSON.parse(v) : null; } catch { return null; } };
  try { t = JSON.parse(await file.text()); if (t.site !== '서여 아너스' || !Array.isArray(t.tables['메뉴']) || !t.tables['메뉴'].length) throw 0; set = t.tables['설정'] || []; } catch { toast('서여 아너스에서 내려받은 백업 파일을 골라 주세요.'); return; }
  const d = dialog('메뉴와 설정 되돌리기', h('p', {}, `${dayMs(Date.parse(t.at))}에 받은 백업입니다. 메뉴 ${t.tables['메뉴'].length}개(${t.tables['메뉴'].map((m) => m.name).join(', ')})와 화면 글, 기능 설정을 그때로 되돌립니다.`), h('p', { class: 'hint' }, '그 뒤에 만든 메뉴는 그대로 남습니다. 지금 설정을 남겨 두려면 백업 파일을 먼저 받아 두세요.'), h('div', { class: 'actions' }, btn('되돌리기', async (b) => { if (await save(b, 'admin/restore', { menus: t.tables['메뉴'], site: json('site') || {}, features: json('features'), joinOpen: set.find((x) => x.key === 'joinOpen')?.value !== '0' }, '되돌렸습니다.')) d.close(); }, 'main')));
}

// ---------- 도움말 ----------
function help(box) {
  const [user] = location.hostname.split('.github.io'), repo = location.pathname.split('/')[1], up = location.hostname.endsWith('.github.io') && repo ? `https://github.com/${user}/${repo}/upload/main` : '', L = st.links || {};
  const q = (t, ...list) => h('details', {}, h('summary', {}, t), h('ol', {}, list.map((x) => h('li', {}, x))));
  box.append(title('도움말', '코드를 고치지 않고 할 수 있는 해결 방법을 모았습니다.'),
    h('section', { class: 'part' }, h('h2', {}, '바로가기'), h('div', { class: 'small-tools' }, L.sheet && h('a', { class: 'btn', href: L.sheet, ...out }, '데이터 구글 시트'), L.photos && h('a', { class: 'btn', href: L.photos, ...out }, '사진 폴더'), L.copies && h('a', { class: 'btn', href: L.copies, ...out }, '사본 폴더'), up && h('a', { class: 'btn', href: up, ...out }, 'GitHub 파일 올리기')), h('p', { class: 'hint' }, '구글 시트는 보기만 합니다. 칸을 직접 고쳤으면 점검과 백업의 시트 다시 읽기를 눌러야 사이트에 나옵니다. 첫 줄을 바꾸면 사이트가 멈춥니다.')),
    h('section', { class: 'part' }, h('h2', {}, '이럴 때는'),
      q('핀번호를 잊었다고 해요', '회원에서 이름을 누릅니다.', '핀번호 초기화를 누르면 임시 번호 6자리가 나옵니다. 그 번호를 알려 줍니다.', '그 번호로 들어가면 새 번호를 정하는 창이 저절로 나옵니다.'),
      q('여러 번 틀려 잠겼다고 해요', '15분이 지나면 저절로 풀립니다.', '바로 풀려면 회원에서 이름을 누르고 잠금 풀기를 누릅니다.'),
      q('새 게시판이 필요해요', '메뉴에서 메뉴 더하기를 누르고 이름, 보이는 모양, 쓰는 사람을 고릅니다.', '첫 화면에도 보이려면 화면 글의 첫 화면에서 체크하고 순서를 정합니다.', '담당자에서 맡을 선생님을 고릅니다.'),
      q('담당 선생님이 바뀌었어요', '새 선생님이 교직원으로 가입 신청하면 회원에서 승인합니다.', '담당자에서 새 선생님에게 메뉴를 맡기고, 떠난 선생님의 체크를 풉니다.', '떠난 선생님의 계정은 회원에서 중지합니다.'),
      q('보호자가 자녀의 기록을 볼 수 없다고 해요', '회원에서 보호자의 이름을 누릅니다.', '자녀 이름과 입학연도를 학생 정보와 똑같이 고치고 저장하면 바로 이어집니다.'),
      q('졸업생을 맡을 선생님을 따로 두고 싶어요', '담당자에서 선생님을 고르고 졸업생 관리에 체크합니다.', '그 선생님은 졸업생의 동의와 근황을 보고, 선배와함께와 졸업생사랑방을 함께 맡습니다.'),
      q('졸업생에게 모임을 알리고 싶어요', '사이트 보기에서 졸업생사랑방에 글을 씁니다. 재학생에게는 보이지 않습니다.', '신청을 받으려면 행사·신청에 행사를 넣습니다. 졸업생도 신청할 수 있습니다.'),
      q('연말 책을 만들고 싶어요', '사이트 보기에서 이야기를 열고 책 만들기를 누릅니다.', '학년도와 실을 글을 고르고 미리 본 뒤, 인쇄하거나 PDF로 저장합니다.'),
      q('신청서 양식을 나눠 주고 싶어요', '사이트 보기에서 행사·신청을 열고 행사를 넣거나 고칩니다.', '신청서 양식에 한글 파일을 고르고 저장합니다.', '학생이 그 행사를 누르면 신청서 내려받기 단추가 보입니다.'),
      q('한글 파일이나 PDF로 남기고 싶어요', '행사·신청, 게시판, 이야기, 성장기록에서 출력을 누릅니다.', '한글 파일로 받거나, PDF·인쇄를 눌러 대상에서 PDF로 저장을 고릅니다.'),
      q('참여 확인서나 운영 보고서를 만들고 싶어요', '행사의 신청과 참여 확인에서 온 학생을 체크해 둡니다.', '사이트 보기에서 행사·신청을 열고 출력을 누른 뒤 고릅니다.', '제목, 확인하는 글, 넣을 내용은 기능에서 바꿉니다.'),
      q('쓰지 않는 단추를 없애고 싶어요', '기능에서 숨기기를 고르고 저장합니다. 메뉴는 메뉴에서, 첫 화면의 것은 화면 글에서 숨깁니다.'),
      q('구글 드라이브 공간이 모자라요', '기능의 사진 용량에서 큰 사진을 줄입니다.', '드라이브 휴지통을 비워야 공간이 바로 늘어납니다. 비우지 않아도 30일 뒤에 지워집니다.'),
      q('오늘 급하게 알릴 것이 있어요', '화면 글의 급한 알림 한 줄에 적고 저장합니다. 모든 화면 맨 위에 나옵니다.', '지나면 지우고 저장합니다.'),
      q('메뉴나 화면 글을 잘못 바꿨어요', '화면 글은 칸을 비우고 저장하면 처음 글로 돌아갑니다.', '점검과 백업의 메뉴와 설정 되돌리기에서 예전 백업 파일을 고릅니다.'),
      q('글이나 기록이 잘못 지워졌어요', '사이트를 잠시 쓰지 말고 데이터 구글 시트를 엽니다.', '파일 > 버전 기록 > 버전 기록 보기에서 지우기 전 시각을 고르고 복원합니다.', '그 뒤에 쓴 글은 사라지므로, 먼저 점검과 백업에서 지금 사본 만들기를 누릅니다. 복원한 뒤에는 점검과 백업의 시트 다시 읽기를 누릅니다.'),
      q('어떤 기기에서만 화면이 이상해요', '그 기기에서 오른쪽 위의 이름을 누르고 이 기기에 보관한 것에서 화면 파일 새로 받기를 누릅니다.', '그래도 이상하면 로그아웃한 뒤 다시 들어갑니다.'),
      q('모두에게 사이트가 열리지 않아요', '점검과 백업에서 점검하기를 누르고 고쳐야 함으로 나온 것을 봅니다.', '관리자 화면도 열리지 않으면 잠시 뒤 다시 해 봅니다. 구글이나 GitHub가 잠깐 멈춘 때가 있습니다.', '계속되면 구글 시트의 확장 프로그램 > Apps Script > 배포 > 배포 관리에서 바로 앞 버전으로 되돌립니다.'),
      q('새 서버 코드를 받았어요', '데이터 구글 시트에서 확장 프로그램 > Apps Script를 열고, 코드를 모두 지운 자리에 새 Code.gs를 붙여 넣어 저장합니다.', '배포 > 배포 관리 > 연필 > 버전: 새 버전 > 배포를 누릅니다. 새 배포는 누르지 않습니다.', '그다음 화면 파일을 GitHub에 올립니다.')),
    h('section', { class: 'part' }, h('h2', {}, '이 기기'), btn('화면 파일 새로 받기', (b) => run(b, refreshFiles)), h('p', { class: 'hint' }, '관리자 화면이 예전 모습으로 보일 때 누릅니다.')));
}

// ---------- 점검과 백업 ----------
function check(box) {
  const list = h('div', {}), logs = h('div', {}), error = errorLine(), LEVEL = { ok: '좋음', warn: '확인', bad: '고쳐야 함' };
  box.append(title('점검과 백업'), h('section', { class: 'part' }, h('h2', {}, '점검'), btn('점검하기', (b) => run(b, async () => {
    const r = await api('admin/health'), all = [...r.checks, { level: r.server < NEED ? 'bad' : 'ok', name: '서버 코드', text: r.server < NEED ? '새 서버 코드를 배포해 주세요.' : `${r.server}판, 화면과 맞습니다.` }];
    try { const t = await (await fetch(`index.html?check=${Date.now()}`, { cache: 'no-store' })).text(), up = t.match(/app\.js\?v=(\w+)/)?.[1]; all.push({ level: up === PAGE ? 'ok' : 'warn', name: '올라간 화면 파일', text: up === PAGE ? `${up}판` : `사이트에는 ${up}판이 있고 이 화면은 ${PAGE}판입니다. 몇 분 뒤 새로 고쳐 주세요.` }); } catch { all.push({ level: 'warn', name: '올라간 화면 파일', text: '확인하지 못했습니다.' }); }
    const boxes = await caches.keys().catch(() => []); all.push({ level: boxes.some((k) => k.startsWith('casg-site')) ? 'ok' : 'warn', name: '이 기기의 화면 보관', text: boxes.some((k) => k.startsWith('casg-site')) ? '보관하고 있어 다음부터 빨리 열립니다.' : '아직 보관하지 않았습니다. 사이트를 한 번 더 열어 주세요.' });
    fill(list, h('ul', { class: 'checks' }, all.map((c) => h('li', { class: c.level }, h('b', {}, `${LEVEL[c.level]} · ${c.name}`), h('span', {}, c.text)))));
  }), 'main'), list), h('section', { class: 'part' }, h('h2', {}, '백업'), h('p', { class: 'hint' }, '회원 명단, 글, 기록, 설정을 파일 하나로 받습니다. 핀번호와 사진 파일은 들어가지 않습니다. 사진은 구글 드라이브에 있습니다. 학생 이름과 기록이 들어 있으니 비공개 폴더에만 둡니다.'), btn('백업 파일 내려받기', (b) => run(b, async () => { const r = await api('admin/backup'); saveFile(`서여 아너스 백업 ${st.today}.json`, JSON.stringify(r.backup, null, 1), 'application/json'); toast('백업 파일을 받았습니다.'); })),
    h('h3', {}, '저절로 만드는 사본'), h('p', { class: 'hint' }, `담당 선생님이나 관리자가 접속하면 한 주에 한 번 데이터 시트 전체의 사본을 구글 드라이브에 만들고, 여덟 개까지 둡니다. ${st.copied ? `마지막 사본: ${dayMs(st.copied)}` : '아직 만든 사본이 없습니다.'}`), h('div', { class: 'small-tools' }, btn('지금 사본 만들기', (b) => save(b, 'admin/copy', {}, '사본을 만들었습니다.')), st.links?.copies && h('a', { class: 'btn', href: st.links.copies, ...out }, '사본 폴더 열기')),
    h('h3', {}, '시트 다시 읽기'), h('p', { class: 'hint' }, '구글 시트를 직접 고치거나 예전 버전으로 복원했을 때 누릅니다. 평소에는 누르지 않아도 됩니다.'), h('div', { class: 'small-tools' }, btn('시트 다시 읽기', (b) => save(b, 'admin/fresh', {}, '시트를 다시 읽었습니다.'))),
    h('h3', {}, '메뉴와 설정 되돌리기'), h('p', { class: 'hint' }, '내려받은 백업 파일로 메뉴, 화면 글, 기능만 그때로 되돌립니다. 회원, 글, 기록은 바뀌지 않습니다.'), h('label', { class: 'btn' }, '백업 파일 고르기', h('input', { type: 'file', class: 'sr', accept: '.json,application/json', onchange: (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) restore(f); } }))),
  h('section', { class: 'part' }, h('h2', {}, '관리자 비밀번호 바꾸기'), h('form', { class: 'sheet', onsubmit: (e) => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); run(e.submitter, async () => { await api('admin/password', f); e.target.reset(); toast('비밀번호를 바꾸었습니다.'); }, error); } }, field('지금 비밀번호', h('input', { name: 'password', type: 'password', required: true, autocomplete: 'current-password' })), field('새 비밀번호(12자 이상)', h('input', { name: 'newPassword', type: 'password', minlength: 12, required: true, autocomplete: 'new-password' })), error, h('button', { class: 'btn' }, '바꾸기'))),
  h('section', { class: 'part' }, h('h2', {}, '최근 기록'), btn('기록 보기', (b) => run(b, async () => { const r = await api('admin/logs'); fill(logs, h('div', { class: 'scroll' }, h('table', {}, h('tbody', {}, r.logs.map((l) => h('tr', {}, h('td', {}, clock(l.at)), h('th', {}, l.kind), h('td', {}, l.who), h('td', {}, l.detail))))))); })), logs));
}

if (admin.token) {
  st = store.json(sessionStorage, STATE);
  if (st) { try { draw(); } catch { st = null; } }
  if (!st) fill(root, h('main', { class: 'gate-wait' }, logo(), h('p', {}, '불러오는 중입니다.')));
  const before = JSON.stringify(st);
  api('admin/state').then((r) => { const changed = JSON.stringify(st) === before && JSON.stringify(r) !== before; if (changed) { st = r; if (!touched && !$('dialog[open]')) draw(); } later(); }, (e) => { if (e.status === 401) { admin.token = ''; st = null; keep(); login(); } else if (st) toast(`${e.message} 지난번 내용을 보여 드립니다.`); else login(e.message); });
} else login();
