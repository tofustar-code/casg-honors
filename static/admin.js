// 관리자 화면 : 현황, 회원, 행사, 공지사항, 활동 기록, 댓글, 책 만들기, 알림과 가입
(() => {
  'use strict';
  const A = window.CASG, { $, h, api, run, toast, admin } = A, T = A.tools, root = $('#app');
  let state = null, tab = 'home', editing = null; // editing: 쓰고 있는 공지사항이나 활동 기록
  const show = { role: '', cohort: '', state: '', q: '', on: '' }, picked = new Set(), LAST = 'casg-backup-at'; // picked: 회원 표에서 고른 사람
  const BOARDS = { notice: '공지사항', activity: '활동 기록', story: '이야기' };
  A.PHOTOS = 'admin/photos';
  // book.js가 쓰는 연결 부분
  A.app = {
    admin: true, views: {}, eventOf: (id) => state.events.find((e) => e.id === id), get data() { return { ...state, me: { role: 'staff' } }; },
    loading: () => h('p', { class: 'empty', role: 'status' }, '불러오는 중입니다.'), frame: (view, ...content) => { if (state && tab === view) $('#view').replaceChildren(...content); },
  };

  function gate(message) {
    admin.token = ''; state = null; editing = null;
    const error = A.errorLine(), ok = h('button', { class: 'btn main wide' }, '관리자 화면 열기');
    if (message) { error.textContent = message; error.hidden = false; }
    const form = h('form', { onsubmit: (e) => { e.preventDefault(); run(ok, async () => { const r = await api('admin/login', { password: form.elements.password.value }); admin.token = r.admin; state = r.state; draw(); }, error); } },
      h('label', { class: 'field' }, h('span', {}, '관리자 비밀번호'), h('input', { name: 'password', type: 'password', autocomplete: 'current-password', required: true })), error, ok);
    root.className = 'gate';
    root.replaceChildren(h('main', { id: 'main' }, h('div', { class: 'gate-box' }, h('img', { class: 'gate-logo', src: A.pic('logo.webp'), alt: 'CASG HONORS', width: 240, height: 122 }), h('h1', {}, '관리자'), form, A.DEMO?.admin?.(form) || '')), h('a', { class: 'admin-link', href: 'index.html' }, '첫 화면으로'));
  }
  addEventListener('casg:out', () => { if (state) gate('시간이 지나 로그아웃됐습니다. 다시 로그인해 주세요.'); });

  // 쓰던 글이 있으면 나가기 전에 한 번 묻습니다.
  async function leave(go) { if (!editing?.dirty || await A.ask('저장하지 않고 나갈까요?', '쓰던 내용이 사라집니다.', '나가기', true)) go(); }
  addEventListener('beforeunload', (e) => { if (editing?.dirty) e.preventDefault(); });

  function draw() {
    const wait = state.members.filter((m) => m.status === 'wait').length, item = (k, name, n) => h('button', { type: 'button', 'aria-current': tab === k ? 'page' : null, onclick: () => leave(() => { tab = k; editing = null; show.on = ''; draw(); }) }, name, n ? h('b', { class: 'count' }, n) : null);
    root.className = '';
    root.replaceChildren(h('header', { class: 'top' }, h('div', { class: 'top-in' }, h('a', { class: 'logo', href: 'admin.html' }, h('img', { src: A.pic('logo.webp'), alt: '서여 아너스', width: 94, height: 48 })), h('strong', {}, '관리자'),
      h('div', { class: 'top-links' }, h('a', { class: 'text-btn', href: 'index.html' }, '회원 화면'), h('button', { type: 'button', class: 'account', onclick: (e) => { const b = e.currentTarget; leave(() => run(b, async () => { await api('admin/logout'); gate(); })); } }, '로그아웃')))),
    h('main', { class: 'wrap admin', id: 'main' }, h('nav', { class: 'tabs', 'aria-label': '관리 메뉴' }, item('home', '현황'), item('members', '회원', wait), item('events', '행사'), item('notice', '공지사항'), item('activity', '활동 기록'), item('comments', '댓글'), item('book', '책 만들기'), item('site', '첫 화면'), item('settings', '설정과 점검'), item('logs', '이용 기록')),
      h('div', { id: 'view' }, ({ home, members, events, notice: board, activity: board, comments, book: () => A.app.loading(), site, settings, logs })[tab]())));
    $('.tabs [aria-current]')?.scrollIntoView?.({ block: 'nearest', inline: 'center' });
    if (tab === 'book') A.app.views.book().catch((e) => { if (e.status === 401) gate('시간이 지나 로그아웃됐습니다. 다시 로그인해 주세요.'); else A.app.frame('book', h('p', { class: 'empty', role: 'alert' }, e.message)); });
  }

  // ---------- 현황 ----------
  const go = (to, more) => { tab = to; editing = null; Object.assign(show, { role: '', cohort: '', state: '', q: '', on: '' }, more); picked.clear(); draw(); scrollTo(0, 0); };
  const graduated = (m) => m.status === 'on' && m.role !== 'staff' && m.cohort && state.year - m.cohort >= 3; // 세 학년을 마친 기수
  const NEED = {
    locked: ['핀번호를 여러 번 틀려 잠긴 회원', (m) => m.locked], never: ['승인한 뒤 한 번도 들어오지 않은 회원', (m) => m.status === 'on' && !m.lastLogin],
    unlinked: ['자녀 계정과 연결되지 않은 보호자', (m) => m.status === 'on' && m.role === 'parent' && !m.linked], graduated: ['졸업한 기수인데 아직 이용 중인 회원', graduated], off: ['이용 중지한 회원', (m) => m.status === 'off'],
  };
  const backedUp = () => { try { return +localStorage.getItem(LAST) || 0; } catch { return 0; } };
  function home() {
    const on = state.members.filter((m) => m.status === 'on'), students = on.filter((m) => m.role === 'student'), wait = state.members.filter((m) => m.status === 'wait').length;
    const held = state.events.filter((e) => e.date <= state.today && A.schoolYear(e.date) === state.year), next = [...state.events].filter((e) => e.date >= state.today).sort((a, b) => a.date.localeCompare(b.date))[0], at = backedUp(), old = at ? Math.floor((Date.now() - at) / 864e5) : -1;
    const todo = [
      wait && ['가입 신청이 기다리고 있습니다', `${wait}명`, '확인하기', () => go('members')],
      ...['locked', 'unlinked', 'graduated', 'never'].map((k) => { const n = state.members.filter(NEED[k][1]).length; return n && [NEED[k][0], `${n}명`, '명단 보기', () => go('members', { state: k })]; }),
      next && !next.guide && ['다음 행사에 글쓰기 길잡이가 없습니다', next.title, '적기', () => { go('events'); editEvent(next); }],
      !next && ['앞으로 열릴 행사가 없습니다', '', '행사 넣기', () => go('events')],
      state.joinOpen && !wait && ['가입 신청을 받고 있습니다', '회원 등록이 끝났다면 꺼 두세요', '설정 열기', () => go('settings')],
      (old < 0 || old > 30) && [old < 0 ? '이 컴퓨터에서 백업한 적이 없습니다' : '백업한 지 오래되었습니다', old < 0 ? '' : `${old}일 전`, '백업하기', () => go('settings')],
    ].filter(Boolean);
    return [
      h('dl', { class: 'numbers' }, [['학생', students.length], ['보호자', on.filter((m) => m.role === 'parent').length], ['교직원', on.filter((m) => m.role === 'staff').length], ['올해 연 행사', held.length], ['모든 이야기', state.events.reduce((n, e) => n + e.posts, 0)]].map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v)))),
      h('section', { class: 'step' }, h('h1', {}, todo.length ? `살펴볼 것 ${todo.length}가지` : '살펴볼 것이 없습니다'), h('div', { class: 'todo' }, todo.map(([t, more, label, act]) => h('div', {}, h('span', {}, t, more && h('small', {}, more)), h('button', { type: 'button', class: 'btn small', onclick: act }, label))))),
      h('section', { class: 'step' }, h('h2', {}, '자주 하는 일'), h('div', { class: 'actions start' }, h('button', { type: 'button', class: 'btn', onclick: () => { go('notice'); openBoard(); } }, '공지사항 쓰기'), h('button', { type: 'button', class: 'btn', onclick: () => { go('activity'); openBoard(); } }, '활동 사진 올리기'), h('button', { type: 'button', class: 'btn', onclick: () => { go('events'); editEvent({ title: '', date: state.today, place: '본교', guide: '' }); } }, '행사 넣기'), h('button', { type: 'button', class: 'btn', onclick: () => go('members') }, '회원 한꺼번에 관리'))),
    ];
  }

  // ---------- 회원 ----------
  const call = async (m, action, extra) => { const r = await api('admin/member', { id: m.id, action, ...extra }); state = r.state; return r; };
  // 고른 회원에게 같은 일을 차례로 합니다.
  async function many(title, list, job, after) {
    const r = await T.batch(title, list, (x) => (x.m || x).name, job);
    if (!state) return;
    picked.clear(); for (const f of r.failed) picked.add((f.x.m || f.x).id); // 안 된 사람은 고른 채로 둡니다
    draw(); after?.(r);
  }
  const BULK = [
    ['표로 고치기', null, (list) => T.editTable(list, (changes) => many('회원 정보 고치기', changes, ({ m, next }) => call(m, 'edit', next)))],
    ['핀번호 새로 만들기', null, async (list) => { if (await A.ask(`${list.length}명의 핀번호를 새로 만들까요?`, '지금 쓰는 핀번호로는 더 들어올 수 없습니다. 새 번호는 끝난 뒤 한 번만 보여 드리니 인쇄하거나 복사해 주세요.', '새로 만들기')) many('핀번호 새로 만들기', list, (m) => call(m, 'reset'), (r) => { if (r.done.length) T.pinSheet(r.done.map(({ x, r: got }) => ({ m: x, pin: got.pin }))); }); }],
    ['잠금 풀기', (m) => m.locked, (list) => many('잠금 풀기', list, (m) => call(m, 'unlock'))],
    ['이용 중지', (m) => m.status === 'on', async (list) => { if (await A.ask(`${list.length}명의 이용을 중지할까요?`, '들어올 수 없게 되지만 글과 사진은 남습니다. 언제든 다시 풀 수 있습니다.', '이용 중지')) many('이용 중지', list, (m) => call(m, 'stop')); }],
    ['이용 재개', (m) => m.status === 'off', (list) => many('이용 재개', list, (m) => call(m, 'resume'))],
    ['명단 저장', null, (list) => { T.saveMembers(list); toast('이름이 든 파일입니다. 비공개 폴더에 보관해 주세요.'); }],
    ['삭제', null, async (list) => { const n = list.reduce((s, m) => s + (m.posts || 0), 0); if (await T.askWord(`${list.length}명을 삭제할까요?`, `${list.slice(0, 8).map((m) => m.name).join(', ')}${list.length > 8 ? ` 외 ${list.length - 8}명` : ''}의 계정과 글 ${n}편, 사진, 댓글, 공감이 모두 지워지며 되돌릴 수 없습니다. 글을 남기려면 이용 중지를 고르세요.`, '삭제', '모두 삭제하기')) many('회원 삭제', list, (m) => call(m, 'delete')); }],
  ];
  function members() {
    const waiting = state.members.filter((m) => m.status === 'wait'), others = state.members.filter((m) => m.status !== 'wait');
    const yes = new Set(waiting.map((m) => m.id)), table = h('div', { class: 'scroll' }), bar = h('div', { class: 'bulk' }), cohorts = [...new Set(others.map((m) => m.cohort).filter(Boolean))].sort((a, b) => b - a), ROLES = ['student', 'parent', 'staff'];
    for (const id of [...picked]) if (!others.some((m) => m.id === id)) picked.delete(id);
    let got = [];
    const paint = () => {
      const list = others.filter((m) => picked.has(m.id)), hidden = list.filter((m) => !got.includes(m)).length;
      bar.hidden = !list.length;
      bar.replaceChildren(h('strong', {}, `${list.length}명 고름`, hidden > 0 && h('small', {}, `지금 목록에 보이지 않는 ${hidden}명 포함`)), ...BULK.map(([name, can, act]) => { const ok = can ? list.filter(can) : list; return ok.length > 0 && h('button', { type: 'button', class: name === '삭제' ? 'btn small danger' : 'btn small', onclick: () => act(ok) }, can && ok.length < list.length ? `${name} ${ok.length}명` : name); }).filter(Boolean), h('button', { type: 'button', class: 'text-btn', onclick: () => { picked.clear(); list_(); } }, '고른 것 풀기'));
      const all = $('thead input', table); if (all) { const n = got.filter((m) => picked.has(m.id)).length; all.checked = n > 0 && n === got.length; all.indeterminate = n > 0 && n < got.length; }
      for (const tr of table.querySelectorAll('tbody tr')) tr.classList.toggle('picked', $('input', tr).checked);
    };
    const list_ = () => {
      got = others.filter((m) => (!show.role || m.role === show.role) && (!show.cohort || m.cohort === +show.cohort) && (!show.state || NEED[show.state][1](m)) && (!show.q || `${m.name}${m.child}`.includes(show.q))).sort((a, b) => ROLES.indexOf(a.role) - ROLES.indexOf(b.role) || b.cohort - a.cohort || a.name.localeCompare(b.name));
      let last = -1;
      // Shift를 누른 채 고르면 사이에 있는 사람까지 함께 고릅니다.
      const pick = (i) => (e) => { const on = e.target.checked, [from, to] = e.shiftKey && last >= 0 ? [Math.min(last, i), Math.max(last, i)] : [i, i]; for (let k = from; k <= to; k++) { if (on) picked.add(got[k].id); else picked.delete(got[k].id); table.querySelectorAll('tbody input')[k].checked = on; } last = i; paint(); };
      table.replaceChildren(got.length ? h('table', { class: 'member-table' }, h('thead', {}, h('tr', {}, h('th', {}, h('input', { type: 'checkbox', 'aria-label': '보이는 회원 모두 고르기', onchange: (e) => { for (const m of got) if (e.target.checked) picked.add(m.id); else picked.delete(m.id); list_(); } })), ['이름', '구분', '이야기', '마지막 접속', '상태'].map((t) => h('th', {}, t)))), h('tbody', {}, got.map((m, i) => h('tr', {},
        h('td', {}, h('input', { type: 'checkbox', checked: picked.has(m.id), 'aria-label': `${m.name} 고르기`, onclick: pick(i) })),
        h('td', {}, h('button', { type: 'button', class: 'text-btn', onclick: () => manage(m) }, m.name)), h('td', {}, T.info(m), m.role === 'parent' && !m.linked && h('small', {}, '자녀 계정과 연결 안 됨')), h('td', {}, m.role === 'student' ? `${m.posts}편` : ''), h('td', {}, m.lastLogin ? A.dayMs(m.lastLogin) : '아직 없음'),
        h('td', {}, m.status === 'on' && !m.locked ? '이용 중' : h('span', { class: 'tag warn' }, T.STATUS(m)))))))  : h('p', { class: 'empty' }, '조건에 맞는 회원이 없습니다.'));
      paint();
    };
    const pick = (key, label, options) => h('select', { 'aria-label': label, onchange: (e) => { show[key] = e.target.value; list_(); } }, options.map(([v, n]) => h('option', { value: v, selected: String(show[key]) === String(v) }, n)));
    list_();
    return [
      waiting.length > 0 && h('section', { class: 'step' }, h('h1', {}, `가입 신청 ${waiting.length}건`), h('p', { class: 'hint' }, '아는 사람인지 확인하고 승인해 주세요. 만 14세가 되지 않은 학생은 보호자 동의서를 먼저 받아야 합니다.'),
        h('div', { class: 'people' }, waiting.map((m) => h('div', {}, h('label', {}, h('input', { type: 'checkbox', checked: true, onchange: (e) => { if (e.target.checked) yes.add(m.id); else yes.delete(m.id); } }), h('span', {}, h('strong', {}, m.name), h('small', {}, `${T.info(m)} · ${A.dayMs(m.created)} 신청`)))))),
        h('div', { class: 'actions start' }, h('button', { type: 'button', class: 'btn main', onclick: (e) => run(e.currentTarget, async () => { const n = yes.size; if (!n) throw new Error('승인할 사람을 골라 주세요.'); state = await api('admin/approve', { ids: [...yes] }); draw(); toast(`${n}명을 승인했습니다.`); }) }, '고른 사람 승인하기'),
          h('button', { type: 'button', class: 'btn danger', onclick: async () => { const list = waiting.filter((m) => yes.has(m.id)); if (!list.length) { toast('거절할 사람을 골라 주세요.'); return; } if (await A.ask(`${list.length}명의 신청을 거절할까요?`, `${list.map((m) => m.name).join(', ')}의 신청 정보가 지워집니다. 다시 신청할 수 있습니다.`, '거절하기', true)) many('신청 거절', list, (m) => call(m, 'delete')); } }, '고른 사람 거절하기'))),
      h('section', { class: 'step' }, h('div', { class: 'list-head' }, h('h2', {}, `회원 ${others.length}명`), h('div', { class: 'picks' }, pick('role', '구분', [['', '모든 구분'], ...Object.entries(A.ROLE)]), pick('cohort', '기수', [['', '모든 기수'], ...cohorts.map((c) => [c, A.cohortName(c)])]),
        pick('state', '상태', [['', '모든 상태'], ...Object.entries(NEED).map(([k, [n]]) => [k, n])]), h('input', { type: 'search', placeholder: '이름 찾기', 'aria-label': '이름 찾기', value: show.q, oninput: (e) => { show.q = e.target.value.trim(); list_(); } }))),
      h('p', { class: 'hint' }, '왼쪽 칸에서 여러 명을 고르면 한꺼번에 처리할 수 있습니다. 한 명만 고칠 때는 이름을 누르세요.'), bar, table),
    ].filter(Boolean);
  }
  function manage(m) {
    const act = (action, extra) => async (e) => run(e.currentTarget, async () => { const r = await api('admin/member', { id: m.id, action, ...extra }); state = r.state; d.close(); draw(); if (r.pin) T.pinSheet([{ m, pin: r.pin }]); else toast('처리했습니다.'); });
    const name = h('input', { value: m.name, maxlength: 20 }), child = h('input', { value: m.child, maxlength: 20 }), cohort = h('input', { type: 'number', min: 2000, max: 2100, value: m.cohort || '' }), error = A.errorLine();
    const d = A.dialog(m.name, h('p', { class: 'hint' }, [A.ROLE[m.role], m.locked && '핀번호 오류로 잠김'].filter(Boolean).join(' · ')),
      h('label', { class: 'field' }, h('span', {}, '이름'), name), m.role !== 'staff' && h('label', { class: 'field' }, h('span', {}, m.role === 'parent' ? '자녀의 입학연도' : '입학연도'), cohort), m.role === 'parent' && h('label', { class: 'field' }, h('span', {}, '자녀 이름'), child), error,
      h('div', { class: 'actions' }, h('button', { type: 'button', class: 'btn main', onclick: (e) => run(e.currentTarget, async () => { state = (await api('admin/member', { id: m.id, action: 'edit', name: name.value, child: child.value, cohort: +cohort.value })).state; d.close(); draw(); toast('고쳤습니다.'); }, error) }, '정보 고치기')),
      h('div', { class: 'actions start line' }, h('button', { type: 'button', class: 'btn', onclick: act('reset') }, '핀번호 초기화'), m.locked && h('button', { type: 'button', class: 'btn', onclick: act('unlock') }, '잠금 풀기'),
        m.status === 'on' ? h('button', { type: 'button', class: 'btn', onclick: act('stop') }, '이용 중지') : h('button', { type: 'button', class: 'btn', onclick: act('resume') }, '이용 재개'),
        h('button', { type: 'button', class: 'btn danger', onclick: async () => { d.close(); if (await A.ask(`${m.name} 님을 삭제할까요?`, `글 ${m.posts}편과 사진, 댓글, 공감이 모두 지워지며 되돌릴 수 없습니다. 졸업생의 글을 남기려면 삭제하지 말고 이용 중지를 고르세요.`, '모두 삭제하기', true)) { try { state = (await api('admin/member', { id: m.id, action: 'delete' })).state; draw(); toast('삭제했습니다.'); } catch (e) { toast(e.message); } } } }, '회원 삭제'),
        h('button', { type: 'button', class: 'btn', onclick: () => d.close() }, '닫기')));
  }
  // ---------- 행사 ----------
  function events() {
    const years = [...new Set(state.events.map((e) => A.schoolYear(e.date)))].sort((a, b) => b - a), chosen = new Set(), del = h('button', { type: 'button', class: 'btn small danger', hidden: true, onclick: async () => { const list = state.events.filter((e) => chosen.has(e.id)); if (await A.ask(`행사 ${list.length}개를 지울까요?`, '글이 없는 행사만 골랐습니다. 지운 행사는 되돌릴 수 없습니다.', '지우기', true)) { await T.batch('행사 지우기', list, (e) => e.title, async (e) => { state = await api('admin/event/delete', { id: e.id }); }); if (state) draw(); } } });
    return h('section', { class: 'step' }, h('div', { class: 'list-head' }, h('h1', {}, '행사'), h('div', { class: 'picks' }, del, h('button', { type: 'button', class: 'btn', onclick: () => addEvents() }, '여러 개 넣기'), h('button', { type: 'button', class: 'btn main', onclick: () => editEvent({ title: '', date: state.today, place: '본교', guide: '' }) }, '행사 추가'))), h('p', { class: 'hint' }, '행사 당일부터 학생이 그 행사의 이야기를 쓸 수 있습니다. 첫 화면의 별길에는 올해 행사가 저절로 나옵니다.'),
      years.length ? years.map((y) => [h('h2', { class: 'sub' }, `${y}학년도`), h('div', { class: 'scroll' }, h('table', {}, h('thead', {}, h('tr', {}, [h('span', { class: 'sr' }, '고르기'), '날짜', '행사', '장소', '글'].map((t) => h('th', {}, t)))), h('tbody', {}, state.events.filter((e) => A.schoolYear(e.date) === y).sort((a, b) => a.date.localeCompare(b.date)).map((e) => h('tr', {}, h('td', {}, h('input', { type: 'checkbox', disabled: e.posts > 0, title: e.posts > 0 ? '글이 있는 행사는 지울 수 없습니다' : null, 'aria-label': `${e.title} 고르기`, onchange: (x) => { if (x.target.checked) chosen.add(e.id); else chosen.delete(e.id); del.hidden = !chosen.size; del.textContent = `고른 ${chosen.size}개 지우기`; } })), h('td', {}, A.day(e.date)), h('td', {}, h('button', { type: 'button', class: 'text-btn', onclick: () => editEvent(e) }, e.title), !e.guide && h('small', {}, '길잡이 없음')), h('td', {}, e.place), h('td', {}, `${e.posts}편`))))))]) : h('p', { class: 'empty' }, '아직 넣은 행사가 없습니다.'));
  }
  // 한 줄에 행사 하나. 엑셀에서 복사해 붙여 넣거나, 지난 학년도 행사를 불러와 날짜만 고칩니다.
  function addEvents() {
    const area = h('textarea', { rows: 9, placeholder: '2027-04-09\t발대식\t본교\t처음 만난 날의 마음을 적어 보세요.' }), look = h('div', { class: 'scroll tall' }), ok = h('button', { type: 'button', class: 'btn main', disabled: true }, '넣기'), years = [...new Set(state.events.map((e) => A.schoolYear(e.date)))].sort((a, b) => b - a);
    const read = () => area.value.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
      const [d = '', title = '', place = '', guide = ''] = (l.includes('\t') ? l.split('\t') : l.split(/\s*[,|]\s*/)).map((x) => x.trim()), m = d.match(/^(20\d\d)[-./년\s]+(\d{1,2})[-./월\s]+(\d{1,2})/), date = m ? `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : '';
      const real = date && new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) === date;
      return { date, title: title.slice(0, 50), place: (place || '본교').slice(0, 40), guide: guide.slice(0, 150), why: !real ? '날짜를 확인해 주세요' : !title ? '행사 이름이 없습니다' : state.events.some((e) => e.date === date && e.title === title) ? '이미 있는 행사입니다' : '' };
    });
    const safe = () => { try { return read(); } catch { return []; } };
    const paint = () => { const list = safe(), good = list.filter((x) => !x.why).length; ok.disabled = !good; ok.textContent = good ? `${good}개 넣기` : '넣기'; look.replaceChildren(list.length ? h('table', {}, h('tbody', {}, list.map((x) => h('tr', {}, h('td', {}, x.date || '?'), h('td', {}, x.title), h('td', {}, x.place), h('td', {}, x.why ? h('span', { class: 'tag warn' }, x.why) : '넣을 수 있음'))))) : ''); };
    area.addEventListener('input', paint);
    const d = A.dialog('행사 여러 개 넣기', h('p', { class: 'hint' }, '한 줄에 날짜, 행사 이름, 장소, 글쓰기 길잡이를 적습니다. 엑셀에서 네 칸을 복사해 붙여 넣으면 됩니다. 장소와 길잡이는 비워도 됩니다.'),
      years.length > 0 && h('div', { class: 'fill' }, h('span', {}, '지난 행사 불러오기'), years.slice(0, 3).map((y) => h('button', { type: 'button', class: 'btn small', onclick: () => { area.value = state.events.filter((e) => A.schoolYear(e.date) === y).sort((a, b) => a.date.localeCompare(b.date)).map((e) => [`${+e.date.slice(0, 4) + 1}${e.date.slice(4)}`, e.title, e.place, e.guide].join('\t')).join('\n'); paint(); toast('한 해 뒤 날짜로 불러왔습니다. 날짜를 고친 뒤 넣어 주세요.'); } }, `${y}학년도`))),
      h('label', { class: 'field' }, h('span', {}, '행사 목록'), area), look, h('div', { class: 'actions' }, h('button', { type: 'button', class: 'btn', onclick: () => d.close() }, '취소'), ok));
    d.classList.add('wide');
    ok.onclick = async () => { const list = safe().filter((x) => !x.why); d.close(); await T.batch('행사 넣기', list, (x) => x.title, async ({ why, ...x }) => { state = await api('admin/event', x); }); if (state) draw(); };
  }
  function editEvent(e) {
    const title = h('input', { value: e.title, maxlength: 50 }), date = h('input', { type: 'date', value: e.date }), place = h('input', { value: e.place, maxlength: 40 }), guide = h('textarea', { rows: 3, maxlength: 150, value: e.guide }), error = A.errorLine();
    const d = A.dialog(e.id ? '행사 고치기' : '행사 추가', h('label', { class: 'field' }, h('span', {}, '행사 이름'), title), h('label', { class: 'field' }, h('span', {}, '날짜'), date), h('label', { class: 'field' }, h('span', {}, '장소'), place), h('label', { class: 'field' }, h('span', {}, '글쓰기 길잡이'), guide), error,
      h('div', { class: 'actions' }, e.id && !e.posts && h('button', { type: 'button', class: 'btn danger left', onclick: (x) => run(x.currentTarget, async () => { state = await api('admin/event/delete', { id: e.id }); d.close(); draw(); toast('행사를 지웠습니다.'); }, error) }, '지우기'), h('button', { type: 'button', class: 'btn', onclick: () => d.close() }, '취소'),
        h('button', { type: 'button', class: 'btn main', onclick: (x) => run(x.currentTarget, async () => { state = await api('admin/event', { id: e.id, title: title.value, date: date.value, place: place.value, guide: guide.value }); d.close(); draw(); toast('저장했습니다.'); }, error) }, '저장')));
  }

  // ---------- 공지사항, 활동 기록 ----------
  function openBoard(b) { editing = { id: b?.id, kind: tab, title: b?.title || '', date: b?.date || state.today, body: b?.body || '', photos: [...(b?.photos || [])], dirty: false }; draw(); }
  function board() {
    if (editing) return editBoard(editing);
    const kind = tab, name = BOARDS[kind], act = kind === 'activity', list = state.boards.filter((b) => b.kind === kind);
    const open = openBoard;
    return h('section', { class: 'step' }, h('div', { class: 'list-head' }, h('h1', {}, name), h('button', { type: 'button', class: 'btn main', onclick: () => open() }, `${name} 등록`)),
      h('p', { class: 'hint' }, act ? '사진과 간단한 활동 내용을 올리면 회원 화면의 활동 기록에 나옵니다.' : '회원 화면의 공지사항에 나옵니다. 회원이 댓글을 달 수 있습니다.'),
      list.length ? h('div', { class: 'posts' }, list.map((b) => h('div', {}, act && h('div', { class: 'thumb' }, A.photoImg(b.photos[0])),
        h('div', { class: 'post-text' }, h('strong', {}, b.title), h('small', {}, [act ? A.day(b.date) : A.dayMs(b.at), act && `사진 ${b.photos.length}장`].filter(Boolean).join(' · '))),
        h('div', { class: 'post-tools' }, b.comments > 0 && h('button', { type: 'button', class: 'text-btn', onclick: () => { tab = 'comments'; show.on = b.id; draw(); } }, `댓글 ${b.comments}`),
          h('button', { type: 'button', class: 'btn small', onclick: () => open(b) }, '고치기'),
          h('button', { type: 'button', class: 'btn small danger', onclick: async (e) => { const x = e.currentTarget; if (await A.ask(`‘${b.title}’ 글을 지울까요?`, `${act ? '사진과 ' : ''}댓글 ${b.comments}개도 함께 지워지며 되돌릴 수 없습니다.`, '지우기', true)) run(x, async () => { state = await api('admin/board/delete', { id: b.id }); draw(); toast('글을 지웠습니다.'); }); } }, '지우기'))))) : h('p', { class: 'empty' }, `아직 올린 ${kind === 'notice' ? '공지사항이' : '활동 기록이'} 없습니다.`));
  }
  function editBoard(p) {
    const act = p.kind === 'activity', name = BOARDS[p.kind], touch = () => { p.dirty = true; }, bind = (key) => (e) => { p[key] = e.target.value; touch(); }, error = A.errorLine();
    const photos = act && A.photoPicker(p.photos, { max: 10, action: 'admin/photo/add', changed: touch });
    return h('section', { class: 'step edit' }, h('h1', {}, `${name} ${p.id ? '고치기' : '등록'}`),
      h('label', { class: 'field' }, h('span', {}, '제목'), h('input', { value: p.title, maxlength: 60, oninput: bind('title') })),
      act && [h('label', { class: 'field' }, h('span', {}, '활동한 날'), h('input', { type: 'date', value: p.date, oninput: bind('date') })), photos.nodes, h('p', { class: 'hint' }, '사진 게시에 동의하지 않은 학생이 나온 사진은 올리지 마세요.')],
      h('label', { class: 'field' }, h('span', {}, act ? '활동 내용' : '내용'), h('textarea', { rows: act ? 6 : 12, maxlength: 4000, value: p.body, oninput: bind('body') })), error,
      h('div', { class: 'actions' }, h('button', { type: 'button', class: 'btn', onclick: () => leave(() => { editing = null; draw(); }) }, '취소'),
        h('button', { type: 'button', class: 'btn main', onclick: (e) => run(e.currentTarget, async () => {
          if (photos?.busy) throw new Error('사진을 올리고 있습니다. 잠시만 기다려 주세요.');
          state = await api('admin/board', { id: p.id, kind: p.kind, title: p.title, date: p.date, body: p.body, photos: p.photos });
          editing = null; draw(); toast(p.id ? '고친 내용을 저장했습니다.' : `${name}을 등록했습니다.`);
        }, error) }, p.id ? '저장' : '등록')));
  }

  // ---------- 댓글 ----------
  function comments() {
    const box = h('div', {}, A.app.loading()), one = state.boards.find((b) => b.id === show.on); let list = []; const chosen = new Set();
    const del = h('button', { type: 'button', class: 'btn small danger', hidden: true, onclick: async () => { const some = list.filter((c) => chosen.has(c.id)); if (!(await A.ask(`댓글 ${some.length}개를 지울까요?`, '지운 댓글은 되돌릴 수 없습니다.', '지우기', true))) return; await T.batch('댓글 지우기', some, (c) => c.by.name, async (c) => { list = (await api('admin/comment/delete', { id: c.id })).comments; chosen.delete(c.id); const p = state.boards.find((x) => x.id === c.postId); if (p) p.comments--; }); if (state) paint(); } });
    const kinds = [['', '모든 댓글'], ...Object.entries(BOARDS), ...(one ? [[one.id, `‘${one.title}’의 댓글`]] : [])];
    const paint = () => {
      del.hidden = !chosen.size; del.textContent = `고른 ${chosen.size}개 지우기`;
      const got = list.filter((c) => !show.on || c.on.kind === show.on || c.postId === show.on);
      box.replaceChildren(...(got.length ? got.map((c) => h('article', { class: 'comment' }, h('header', {}, h('input', { type: 'checkbox', checked: chosen.has(c.id), 'aria-label': `${c.by.name}의 댓글 고르기`, onchange: (e) => { if (e.target.checked) chosen.add(c.id); else chosen.delete(c.id); del.hidden = !chosen.size; del.textContent = `고른 ${chosen.size}개 지우기`; } }), h('strong', {}, c.by.name), h('span', { class: `role ${c.by.role}` }, A.ROLE[c.by.role] || '회원'), h('time', {}, A.clock(c.at)),
        h('button', { type: 'button', class: 'text-btn', onclick: async (e) => { const b = e.currentTarget; if (await A.ask('댓글을 지울까요?', '지운 댓글은 되돌릴 수 없습니다.', '지우기', true)) run(b, async () => { list = (await api('admin/comment/delete', { id: c.id })).comments; const p = state.boards.find((x) => x.id === c.postId); if (p) p.comments--; paint(); toast('댓글을 지웠습니다.'); }); } }, '지우기')),
      h('p', {}, c.body), h('small', { class: 'hint' }, `${BOARDS[c.on.kind] || ''} · ${c.on.title}`))) : [h('p', { class: 'empty' }, '댓글이 없습니다.')]));
    };
    api('admin/comments').then((r) => { list = r.comments; paint(); }, (e) => { if (e.status === 401) gate('시간이 지나 로그아웃됐습니다. 다시 로그인해 주세요.'); else box.replaceChildren(h('p', { class: 'empty', role: 'alert' }, e.message)); });
    return h('section', { class: 'step' }, h('div', { class: 'list-head' }, h('h1', {}, '댓글'), h('div', { class: 'picks' }, del, h('select', { 'aria-label': '댓글이 달린 곳', onchange: (e) => { show.on = e.target.value; paint(); } }, kinds.map(([v, n]) => h('option', { value: v, selected: show.on === v }, n))))),
      h('p', { class: 'hint' }, '최근 댓글 500개입니다. 알맞지 않은 댓글을 지울 수 있습니다.'), box);
  }

  // ---------- 첫 화면 글과 메뉴 ----------
  function site() {
    const now = state.site || {}, old = !(state.server >= 2), inputs = {}, shows = {};
    const field = (key) => { const [basic, name, hint, max] = A.WORDS[key]; inputs[key] = h('input', { maxlength: max, value: now[key] || '', placeholder: basic || '비어 있음', autocomplete: 'off', disabled: old }); return h('label', { class: 'field' }, h('span', {}, name), inputs[key], hint && h('small', { class: 'hint' }, hint)); };
    const part = (key, name) => { shows[key] = h('input', { type: 'checkbox', checked: !now.hide?.includes(key), disabled: old }); return h('label', { class: 'check' }, shows[key], h('span', {}, name)); };
    const save = async (v, message) => { state = await api('admin/site', { site: v }); editing = null; draw(); toast(message); };
    const form = h('form', { class: 'step site', oninput: () => { editing = { dirty: true }; }, onsubmit: (e) => { e.preventDefault(); run(ok, () => save({ ...Object.fromEntries(Object.entries(inputs).map(([k, i]) => [k, i.value])), hide: Object.keys(shows).filter((k) => !shows[k].checked) }, '저장했습니다. 회원 화면에 바로 나옵니다.')); } });
    const ok = h('button', { class: 'btn main', disabled: old }, '저장');
    form.append(h('h1', {}, '첫 화면'), old ? h('p', { class: 'error' }, '구글 서버가 예전 판입니다. 구글 서버코드 폴더의 Code.gs를 배포한 뒤에 바꿀 수 있습니다.') : h('p', { class: 'hint' }, '흐린 글은 기본 글입니다. 칸을 비우면 기본 글이 나옵니다.'),
      h('h2', {}, '로그인 화면'), h('div', { class: 'pairs' }, field('slogan'), field('values')),
      h('h2', {}, '첫 화면 인사'), h('div', { class: 'pairs' }, field('ask'), field('calm'), field('welcome'), field('intro')),
      h('h2', {}, '메뉴와 제목 이름'), h('div', { class: 'pairs' }, field('stories'), field('notice'), field('activity'), field('growth'), field('foot')),
      h('h2', {}, '보일 부분'), h('div', { class: 'shows' }, part('trail', '올해 행사의 별길'), part('notice', '공지사항'), part('activity', '활동 기록'), part('book', '성장책 메뉴')), h('p', { class: 'hint' }, '감추면 메뉴와 첫 화면에서만 사라집니다. 올린 글과 사진은 그대로 남습니다.'),
      h('div', { class: 'actions start' }, ok, h('button', { type: 'button', class: 'btn', disabled: old, onclick: async (e) => { const b = e.currentTarget; if (await A.ask('기본 글로 되돌릴까요?', '이 화면에서 바꾼 글과 감춘 부분이 모두 처음으로 돌아갑니다.', '되돌리기', true)) run(b, () => save({}, '기본 글로 되돌렸습니다.')); } }, '모두 기본 글로')));
    return form;
  }

  // ---------- 알림과 가입, 이용 기록 ----------
  function settings() {
    const notice = h('textarea', { rows: 3, maxlength: 300, value: state.notice, placeholder: '비워 두면 첫 화면에 알림이 나오지 않습니다.' }), open = h('input', { type: 'checkbox', checked: state.joinOpen });
    const photos = h('input', { type: 'checkbox' }), said = h('p', { class: 'hint', role: 'status' }), at = backedUp(), checks = h('div', { class: 'todo' });
    const check = async () => {
      const t = Date.now(); let line;
      try { state = await api('admin/state'); const s = (Date.now() - t) / 1000; line = [s > 8 ? '느림' : '정상', '서버 연결', `응답까지 ${s.toFixed(1)}초${s > 8 ? '. 구글이 잠시 바쁜 것일 수 있으니 조금 뒤 다시 점검해 주세요.' : ''}`]; } catch (e) { if (e.status === 401) { gate('시간이 지나 로그아웃됐습니다. 다시 로그인해 주세요.'); return; } line = ['확인', '서버 연결', e.message]; }
      const files = await (async () => { try { return (await (await caches.open('casg-files')).keys()).length; } catch { return 0; } })();
      checks.replaceChildren(...[line, state.server >= 2 ? ['정상', '서버 코드', `${state.server}판`] : ['확인', '서버 코드', '예전 판입니다. 새 Code.gs를 배포하면 첫 화면의 글을 바꿀 수 있습니다.'], ['정상', '화면 파일', `${A.V.replace('?v=', '') || '판 번호 없음'} 판. 이 기기에 ${files}개를 보관하고 있습니다.`]].map(([s, n, t2]) => h('div', {}, h('span', {}, n, h('small', {}, t2)), h('span', { class: s === '정상' ? 'tag ok' : 'tag warn' }, s))));
    };
    return [
      h('section', { class: 'step' }, h('h1', {}, '알림과 가입'), h('label', { class: 'field' }, h('span', {}, '첫 화면 알림'), notice), h('label', { class: 'check' }, open, h('span', {}, '가입 신청 받기', h('small', {}, '회원 등록이 끝나면 꺼 두는 것이 안전합니다.'))),
        h('div', { class: 'actions start' }, h('button', { type: 'button', class: 'btn main', onclick: (e) => run(e.currentTarget, async () => { state = await api('admin/settings', { notice: notice.value, joinOpen: open.checked }); draw(); toast('저장했습니다.'); }) }, '저장'))),
      h('section', { class: 'step' }, h('h2', {}, '백업'), h('p', { class: 'hint' }, `회원, 행사, 공지사항, 활동 기록, 최근 댓글 500개, 책에 싣기로 한 글을 한 파일로 내려받습니다. 책에 싣지 않기로 한 글과 임시 저장 글은 들어가지 않습니다. ${at ? `이 컴퓨터에서는 ${A.dayMs(at)}에 마지막으로 백업했습니다.` : '이 컴퓨터에서 백업한 적이 없습니다.'}`), h('label', { class: 'check' }, photos, h('span', {}, '사진도 함께 받기', h('small', {}, '사진이 많으면 몇 분 걸립니다.'))),
        h('div', { class: 'actions start' }, h('button', { type: 'button', class: 'btn main', onclick: (e) => run(e.currentTarget, async () => { const r = await T.backup(state, photos.checked, (t) => { said.textContent = t; }); try { localStorage.setItem(LAST, Date.now()); } catch { /* 날짜를 적지 못함 */ } said.textContent = `글 ${r.posts}편${photos.checked ? `, 사진 ${r.photos}장` : ''}을 저장했습니다.${r.lost ? ` 사진 ${r.lost}장은 받지 못했습니다.` : ''} 이름이 들어 있으니 비공개 폴더에 보관해 주세요.`; }) }, '백업 파일 내려받기'), h('button', { type: 'button', class: 'btn', onclick: () => T.saveMembers(state.members) }, '회원 명단 저장(엑셀)')), said),
      h('section', { class: 'step' }, h('h2', {}, '사이트 점검'), checks, h('div', { class: 'actions start' }, h('button', { type: 'button', class: 'btn', onclick: (e) => run(e.currentTarget, check) }, '점검하기'),
        h('button', { type: 'button', class: 'btn', onclick: async () => { try { await caches.delete('casg-files'); } catch { /* 보관한 것이 없음 */ } location.reload(); } }, '이 기기의 화면 파일 새로 받기')), h('p', { class: 'hint' }, '새 파일을 올린 뒤에도 예전 화면이 나오면 화면 파일을 새로 받으세요. 로그인과 자료는 그대로입니다.')),
    ];
  }
  function logs() {
    const box = h('div', { class: 'scroll' }, h('p', { class: 'empty' }, '불러오는 중입니다.'));
    api('admin/logs').then((r) => box.replaceChildren(h('table', {}, h('thead', {}, h('tr', {}, ['때', '내용', '누가', '자세히'].map((t) => h('th', {}, t)))), h('tbody', {}, r.logs.map((l) => h('tr', {}, h('td', {}, A.clock(l.at)), h('td', {}, l.kind), h('td', {}, l.who), h('td', {}, l.detail)))))), (e) => box.replaceChildren(h('p', { class: 'empty' }, e.message)));
    return h('section', { class: 'step' }, h('h1', {}, '이용 기록'), h('p', { class: 'hint' }, '최근 300건입니다. 180일이 지난 기록은 자동으로 지워집니다.'), box);
  }

  if (admin.token) api('admin/state').then((s) => { state = s; draw(); }, (e) => gate(e.status === 401 ? '' : e.message)); else gate();
})();
