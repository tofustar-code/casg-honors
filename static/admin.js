// 관리자 화면 : 가입 승인, 회원, 행사, 알림
(() => {
  'use strict';
  const A = window.CASG, { $, h, api, run, toast, admin } = A, root = $('#app');
  let state = null, tab = 'members';
  const show = { role: '', cohort: '', q: '' };

  function gate(message) {
    admin.token = ''; state = null;
    const error = A.errorLine(), ok = h('button', { class: 'btn main wide' }, '관리자 화면 열기');
    if (message) { error.textContent = message; error.hidden = false; }
    const form = h('form', { onsubmit: (e) => { e.preventDefault(); run(ok, async () => { const r = await api('admin/login', { password: form.elements.password.value }); admin.token = r.admin; state = r.state; draw(); }, error); } },
      h('label', { class: 'field' }, h('span', {}, '관리자 비밀번호'), h('input', { name: 'password', type: 'password', autocomplete: 'current-password', required: true })), error, ok);
    root.className = 'gate';
    root.replaceChildren(h('main', { id: 'main' }, h('div', { class: 'gate-box' }, h('img', { class: 'gate-logo', src: `${A.BASE}logo.png`, alt: 'CASG HONORS', width: 240, height: 122 }), h('h1', {}, '관리자'), form, A.DEMO?.admin?.(form) || '')), h('a', { class: 'admin-link', href: 'index.html' }, '첫 화면으로'));
  }
  addEventListener('casg:out', () => { if (state) gate('시간이 지나 로그아웃됐습니다. 다시 로그인해 주세요.'); });

  function draw() {
    const wait = state.members.filter((m) => m.status === 'wait').length, item = (k, name, n) => h('button', { type: 'button', 'aria-current': tab === k ? 'page' : null, onclick: () => { tab = k; draw(); } }, name, n ? h('b', { class: 'count' }, n) : null);
    root.className = '';
    root.replaceChildren(h('header', { class: 'top' }, h('div', { class: 'top-in' }, h('a', { class: 'logo', href: 'index.html' }, h('img', { src: `${A.BASE}logo-white.png`, alt: '서여 아너스 첫 화면', width: 98, height: 50 })),
      h('nav', { 'aria-label': '관리 메뉴' }, item('members', '회원', wait), item('events', '행사'), item('settings', '알림과 가입'), item('logs', '기록')),
      h('button', { type: 'button', class: 'account', onclick: (e) => run(e.currentTarget, async () => { await api('admin/logout'); gate(); }) }, '나가기'))),
    h('main', { class: 'wrap admin', id: 'main' }, ({ members, events, settings, logs })[tab]()));
  }

  // ---------- 회원 ----------
  function members() {
    const waiting = state.members.filter((m) => m.status === 'wait'), others = state.members.filter((m) => m.status !== 'wait');
    const picked = new Set(waiting.map((m) => m.id)), about = (m) => [A.ROLE[m.role], m.cohort && A.cohortName(m.cohort), m.child && `자녀 ${m.child}`].filter(Boolean).join(' · ');
    const table = h('div', { class: 'scroll' }), cohorts = [...new Set(others.map((m) => m.cohort).filter(Boolean))].sort((a, b) => b - a);
    const list = () => {
      const got = others.filter((m) => (!show.role || m.role === show.role) && (!show.cohort || m.cohort === +show.cohort) && (!show.q || `${m.name}${m.child}`.includes(show.q))).sort((a, b) => 'student parent staff'.indexOf(a.role) - 'student parent staff'.indexOf(b.role) || b.cohort - a.cohort || a.name.localeCompare(b.name));
      table.replaceChildren(got.length ? h('table', {}, h('thead', {}, h('tr', {}, ['이름', '구분', '이야기', '마지막 접속', '상태'].map((t) => h('th', {}, t)))), h('tbody', {}, got.map((m) => h('tr', {},
        h('td', {}, h('button', { type: 'button', class: 'text-btn', onclick: () => manage(m) }, m.name)), h('td', {}, about(m), m.role === 'parent' && !m.linked && h('small', {}, '자녀 계정과 연결 안 됨')), h('td', {}, m.role === 'student' ? `${m.posts}편` : ''), h('td', {}, m.lastLogin ? A.dayMs(m.lastLogin) : '아직 없음'),
        h('td', {}, m.status === 'off' ? h('span', { class: 'tag warn' }, '중지') : m.locked ? h('span', { class: 'tag warn' }, '잠김') : '이용 중'))))) : h('p', { class: 'empty' }, '조건에 맞는 회원이 없습니다.'));
    };
    const pick = (key, label, options) => h('select', { 'aria-label': label, onchange: (e) => { show[key] = e.target.value; list(); } }, options.map(([v, n]) => h('option', { value: v, selected: String(show[key]) === String(v) }, n)));
    list();
    return [
      h('section', { class: 'step' }, h('h1', {}, `가입 신청 ${waiting.length}건`), waiting.length ? [h('p', { class: 'hint' }, '아는 사람인지 확인하고 승인해 주세요. 만 14세가 되지 않은 학생은 보호자 동의서를 먼저 받아야 합니다.'),
        h('div', { class: 'people' }, waiting.map((m) => h('div', {}, h('label', {}, h('input', { type: 'checkbox', checked: true, onchange: (e) => { if (e.target.checked) picked.add(m.id); else picked.delete(m.id); } }), h('span', {}, h('strong', {}, m.name), h('small', {}, `${about(m)} · ${A.dayMs(m.created)} 신청`))),
          h('button', { type: 'button', class: 'text-btn', onclick: async (e) => { const b = e.currentTarget; if (await A.ask(`${m.name} 님의 신청을 거절할까요?`, '신청 정보가 지워집니다. 다시 신청할 수 있습니다.', '거절하기', true)) run(b, async () => { state = (await api('admin/member', { id: m.id, action: 'delete' })).state; draw(); }); } }, '거절')))),
        h('div', { class: 'actions start' }, h('button', { type: 'button', class: 'btn main', onclick: (e) => run(e.currentTarget, async () => { const n = picked.size; state = await api('admin/approve', { ids: [...picked] }); draw(); toast(`${n}명을 승인했습니다.`); }) }, '고른 사람 승인하기'))] : h('p', { class: 'hint' }, '기다리는 신청이 없습니다.')),
      h('section', { class: 'step' }, h('div', { class: 'list-head' }, h('h2', {}, `회원 ${others.length}명`), h('div', { class: 'picks' }, pick('role', '구분', [['', '모든 구분'], ...Object.entries(A.ROLE)]), pick('cohort', '기수', [['', '모든 기수'], ...cohorts.map((c) => [c, A.cohortName(c)])]),
        h('input', { type: 'search', placeholder: '이름 찾기', 'aria-label': '이름 찾기', value: show.q, oninput: (e) => { show.q = e.target.value.trim(); list(); } }))), table),
    ];
  }
  function manage(m) {
    const act = (action, extra) => async (e) => run(e.currentTarget, async () => { const r = await api('admin/member', { id: m.id, action, ...extra }); state = r.state; d.close(); draw(); if (r.pin) pinCard(m, r.pin); else toast('처리했습니다.'); });
    const name = h('input', { value: m.name, maxlength: 20 }), child = h('input', { value: m.child, maxlength: 20 }), cohort = h('input', { type: 'number', min: 2000, max: 2100, value: m.cohort || '' }), error = A.errorLine();
    const d = A.dialog(m.name, h('p', { class: 'hint' }, [A.ROLE[m.role], m.locked && '핀번호 오류로 잠김'].filter(Boolean).join(' · ')),
      h('label', { class: 'field' }, h('span', {}, '이름'), name), m.role !== 'staff' && h('label', { class: 'field' }, h('span', {}, m.role === 'parent' ? '자녀의 입학연도' : '입학연도'), cohort), m.role === 'parent' && h('label', { class: 'field' }, h('span', {}, '자녀 이름'), child), error,
      h('div', { class: 'actions' }, h('button', { type: 'button', class: 'btn main', onclick: (e) => run(e.currentTarget, async () => { state = (await api('admin/member', { id: m.id, action: 'edit', name: name.value, child: child.value, cohort: +cohort.value })).state; d.close(); draw(); toast('고쳤습니다.'); }, error) }, '정보 고치기')),
      h('div', { class: 'actions start line' }, h('button', { type: 'button', class: 'btn', onclick: act('reset') }, '핀번호 초기화'), m.locked && h('button', { type: 'button', class: 'btn', onclick: act('unlock') }, '잠금 풀기'),
        m.status === 'on' ? h('button', { type: 'button', class: 'btn', onclick: act('stop') }, '이용 중지') : h('button', { type: 'button', class: 'btn', onclick: act('resume') }, '이용 재개'),
        h('button', { type: 'button', class: 'btn danger', onclick: async () => { d.close(); if (await A.ask(`${m.name} 님을 삭제할까요?`, `글 ${m.posts}편과 사진, 댓글, 공감이 모두 지워지며 되돌릴 수 없습니다. 졸업생의 글을 남기려면 삭제하지 말고 이용 중지를 고르세요.`, '모두 삭제하기', true)) { try { state = (await api('admin/member', { id: m.id, action: 'delete' })).state; draw(); toast('삭제했습니다.'); } catch (e) { toast(e.message); } } } }, '회원 삭제'),
        h('button', { type: 'button', class: 'btn', onclick: () => d.close() }, '닫기')));
  }
  function pinCard(m, pin) {
    const d = A.dialog('새 핀번호', h('p', {}, `${m.name} 님께 아래 번호를 알려 주세요. 이 창을 닫으면 다시 볼 수 없습니다.`), h('p', { class: 'pin-big' }, pin), h('p', { class: 'hint' }, '로그인한 뒤 오른쪽 위의 이름을 누르면 핀번호를 바꿀 수 있습니다.'), h('div', { class: 'actions' }, h('button', { type: 'button', class: 'btn main', onclick: () => d.close() }, '확인')));
  }

  // ---------- 행사 ----------
  function events() {
    return h('section', { class: 'step' }, h('div', { class: 'list-head' }, h('h1', {}, '행사'), h('button', { type: 'button', class: 'btn main', onclick: () => editEvent({ title: '', date: state.today, place: '본교', guide: '' }) }, '행사 추가')), h('p', { class: 'hint' }, '행사 당일부터 학생이 그 행사의 이야기를 쓸 수 있습니다.'),
      h('div', { class: 'scroll' }, h('table', {}, h('thead', {}, h('tr', {}, ['날짜', '행사', '장소', '글'].map((t) => h('th', {}, t)))), h('tbody', {}, [...state.events].sort((a, b) => A.schoolYear(b.date) - A.schoolYear(a.date) || a.date.localeCompare(b.date)).map((e) => h('tr', {}, h('td', {}, A.day(e.date)), h('td', {}, h('button', { type: 'button', class: 'text-btn', onclick: () => editEvent(e) }, e.title)), h('td', {}, e.place), h('td', {}, `${e.posts}편`)))))));
  }
  function editEvent(e) {
    const title = h('input', { value: e.title, maxlength: 50 }), date = h('input', { type: 'date', value: e.date }), place = h('input', { value: e.place, maxlength: 40 }), guide = h('textarea', { rows: 3, maxlength: 150, value: e.guide }), error = A.errorLine();
    const d = A.dialog(e.id ? '행사 고치기' : '행사 추가', h('label', { class: 'field' }, h('span', {}, '행사 이름'), title), h('label', { class: 'field' }, h('span', {}, '날짜'), date), h('label', { class: 'field' }, h('span', {}, '장소'), place), h('label', { class: 'field' }, h('span', {}, '글쓰기 길잡이'), guide), error,
      h('div', { class: 'actions' }, e.id && !e.posts && h('button', { type: 'button', class: 'btn danger left', onclick: (x) => run(x.currentTarget, async () => { state = await api('admin/event/delete', { id: e.id }); d.close(); draw(); toast('행사를 지웠습니다.'); }, error) }, '지우기'), h('button', { type: 'button', class: 'btn', onclick: () => d.close() }, '취소'),
        h('button', { type: 'button', class: 'btn main', onclick: (x) => run(x.currentTarget, async () => { state = await api('admin/event', { id: e.id, title: title.value, date: date.value, place: place.value, guide: guide.value }); d.close(); draw(); toast('저장했습니다.'); }, error) }, '저장')));
  }

  // ---------- 알림과 가입, 기록 ----------
  function settings() {
    const notice = h('textarea', { rows: 3, maxlength: 300, value: state.notice, placeholder: '비워 두면 첫 화면에 알림이 나오지 않습니다.' }), open = h('input', { type: 'checkbox', checked: state.joinOpen });
    return h('section', { class: 'step' }, h('h1', {}, '알림과 가입'), h('label', { class: 'field' }, h('span', {}, '첫 화면 알림'), notice), h('label', { class: 'check' }, open, h('span', {}, '가입 신청 받기', h('small', {}, '회원 등록이 끝나면 꺼 두는 것이 안전합니다.'))),
      h('div', { class: 'actions start' }, h('button', { type: 'button', class: 'btn main', onclick: (e) => run(e.currentTarget, async () => { state = await api('admin/settings', { notice: notice.value, joinOpen: open.checked }); draw(); toast('저장했습니다.'); }) }, '저장')));
  }
  function logs() {
    const box = h('div', { class: 'scroll' }, h('p', { class: 'empty' }, '불러오는 중입니다.'));
    api('admin/logs').then((r) => box.replaceChildren(h('table', {}, h('thead', {}, h('tr', {}, ['때', '내용', '누가', '자세히'].map((t) => h('th', {}, t)))), h('tbody', {}, r.logs.map((l) => h('tr', {}, h('td', {}, A.clock(l.at)), h('td', {}, l.kind), h('td', {}, l.who), h('td', {}, l.detail)))))), (e) => box.replaceChildren(h('p', { class: 'empty' }, e.message)));
    return h('section', { class: 'step' }, h('h1', {}, '기록'), h('p', { class: 'hint' }, '최근 300건입니다. 180일이 지난 기록은 자동으로 지워집니다.'), box);
  }

  if (admin.token) api('admin/state').then((s) => { state = s; draw(); }, (e) => gate(e.status === 401 ? '' : e.message)); else gate();
})();
