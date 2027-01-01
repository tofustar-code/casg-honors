// 회원 관리: 관리자는 모든 회원, '회원 관리'를 맡은 교직원은 재학생과 보호자, '졸업생 관리'를 맡은 교직원은 졸업생. 실제 권한은 서버가 다시 확인합니다.
import { $, ROLE, wordList, api, ask, btn, chips, clock, cohortName, cohorts, dayMs, dialog, errorLine, field, fill, h, run, saveTable, select, tick, toast } from './core.js?v=20270101c';
import { qrSvg } from './qr.js?v=20270101c';

const info = (u, year) => (u.role === 'student' ? cohortName(u.cohort, year) : u.role === 'parent' ? `보호자 · 자녀 ${u.child}(${u.cohort} 입학)` : ROLE.staff), STATUS = (u) => (u.status === 'wait' ? '승인 기다림' : u.status === 'off' ? '중지' : u.locked ? '잠김' : '이용 중');
const STAY = (u) => (u.stay > 0 ? '이어서 함께함' : u.stay < 0 ? '정리를 부탁함' : '아직 정하지 않음');
const site = () => new URL('index.html', location.href).href.replace(/index\.html$/, '');

// 핀번호 안내지: 한 장에 여덟 명. 인쇄하고 오려서 나누어 줍니다
function pinSheet(pins, year) {
  const d = dialog('핀번호 안내지', h('p', { class: 'note' }, '핀번호는 지금 한 번만 보입니다. 인쇄하거나 적어 둔 뒤에 닫아 주세요.'), h('div', { class: 'slips' }, pins.map((p) => h('div', { class: 'slip' }, h('div', {}, h('b', {}, p.name), h('small', {}, info(p, year)), h('strong', {}, p.pin), h('small', {}, '처음 한 번만 쓰는 임시 번호입니다. 들어가면 새 번호를 정하는 창이 나옵니다.')), qrSvg(site())))), h('div', { class: 'actions' }, btn('인쇄', () => { document.body.classList.add('print-slips'); print(); document.body.classList.remove('print-slips'); }, 'main')));
  return d;
}
function inviteSheet() {
  dialog('가입 안내장', h('div', { class: 'invite' }, h('h3', {}, '서여 아너스 웹페이지에 초대합니다'), qrSvg(site()), h('p', {}, site()), h('ol', {}, ['QR코드를 찍거나 주소를 엽니다.', '가입 신청에서 학생, 보호자, 교직원 가운데 고르고 숫자 6자리 핀번호를 정합니다.', '학생은 입학연도와 이름을, 보호자는 자녀의 이름과 입학연도도 적습니다.', '선생님이 승인하면 이름과 핀번호로 들어갑니다.', '내 휴대폰이라면 자동 접속을 고르고 앱 설치를 누릅니다.'].map((t) => h('li', {}, t))), h('p', {}, '만 14세 미만 학생은 보호자의 동의를 먼저 받습니다.')), h('div', { class: 'actions' }, btn('인쇄', () => { document.body.classList.add('print-slips'); print(); document.body.classList.remove('print-slips'); }, 'main')));
}

export async function membersPanel(box, { all, first, changed, seg: want = '', site: words0 }) {
  let data = first, seg = want || 'wait', words = '', picked = new Set();
  fill(box, h('p', { class: 'empty' }, '불러오는 중입니다.'));
  if (!data) { data = await run(null, () => api('members')); if (!data) { fill(box, btn('다시 시도', () => membersPanel(box, { all, first, changed, seg: want, site: words0 }))); return; } }
  const use = (r) => { data = r; const left = new Set(r.members.map((u) => u.id)); picked = new Set([...picked].filter((id) => left.has(id))); changed?.(r); draw(); };
  const can = (k) => all || !data.scope || data.scope.includes(k), CAN = wordList(words0, 'gradCan');
  if (seg === 'wait' && !data.members.some((u) => u.status === 'wait')) seg = 'all';
  const list = h('div', {}), bar = h('div', {}), tools = h('div', { class: 'bulk' });
  fill(box, h('div', { class: 'small-tools' }, btn('명단으로 회원 만들기', addMany, 'main'), btn('가입 안내장', inviteSheet), btn('명단 내려받기', () => saveTable(`서여 아너스 회원 ${data.today}`, [['이름', '구분', '입학연도', '자녀', '상태', '보호자 동의', '참여', '이야기', '글', '목표', ...(can('alumni') ? ['졸업 뒤 동의', '지금 하는 일', '관심 분야', '도울 수 있는 일', '연락처', '담당 메모'] : []), '마지막 접속'], ...now().map((u) => [u.name, u.grad ? '졸업생' : ROLE[u.role], u.cohort || '', u.child, STATUS(u), u.role === 'student' && !u.grad ? (u.guard ? '확인' : '확인 전') : '', u.came, u.stories, u.posts, u.goals, ...(can('alumni') ? u.grad && u.alum ? [STAY(u), u.alum.now, u.alum.field, u.alum.can.map((i) => CAN[i]).join(', '), u.alum.reach, u.memo] : ['', '', '', '', '', ''] : []), u.lastLogin ? dayMs(u.lastLogin) : ''])]))),
    bar, h('input', { type: 'search', class: 'find', placeholder: '이름 찾기', 'aria-label': '이름 찾기', oninput: (e) => { words = e.target.value.trim(); draw(); } }), tools, list);
  const groups = () => {
    const c = [...new Set(data.members.filter((u) => u.role === 'student' && !u.grad).map((u) => u.cohort))].sort((a, b) => b - a), n = (f) => data.members.filter(f).length, G = { wait: ['승인 기다림', (u) => u.status === 'wait'], all: ['모두', () => true] };
    for (const y of c) G[y] = [cohortName(y, data.year), (u) => u.role === 'student' && u.cohort === y];
    G.parent = ['보호자', (u) => u.role === 'parent']; G.staff = ['교직원', (u) => u.role === 'staff']; G.grad = ['졸업생', (u) => u.grad]; G.undecided = ['졸업생 가운데 아직 정하지 않음', (u) => u.grad && !u.stay]; G.leave = ['정리를 부탁한 졸업생', (u) => u.grad && u.stay < 0];
    G.guard = ['보호자 동의 확인 전', (u) => u.role === 'student' && !u.grad && !u.guard]; G.apart = ['자녀와 이어지지 않은 보호자', (u) => u.role === 'parent' && !u.linked]; G.off = ['중지', (u) => u.status === 'off'];
    return Object.entries(G).filter(([k, v]) => ['wait', 'all'].includes(k) || n(v[1])).map(([k, v]) => ({ k, name: `${v[0]} ${n(v[1])}`, f: v[1] }));
  };
  const now = () => { const g = groups(), f = (g.find((x) => x.k === seg) || g[1]).f; return data.members.filter((u) => f(u) && (!words || u.name.includes(words))).sort((a, b) => (b.status === 'wait') - (a.status === 'wait') || b.cohort - a.cohort || a.name.localeCompare(b.name, 'ko')); };
  function draw() {
    const g = groups(), l = now(), here = l.filter((u) => picked.has(u.id));
    fill(bar, chips(g.map((x) => [x.k, x.name]), seg, (v) => { seg = v; picked.clear(); draw(); }, '회원 구분'));
    fill(tools, h('label', { class: 'tick' }, h('input', { type: 'checkbox', checked: l.length > 0 && here.length === l.length, onchange: (e) => { for (const u of l) if (e.target.checked) picked.add(u.id); else picked.delete(u.id); draw(); } }), h('span', {}, here.length ? `${here.length}명 고름` : '모두 고르기')),
      ...(here.length ? [here.some((u) => u.status === 'wait') && btn('승인', (b) => approve(b, here.filter((u) => u.status === 'wait')), 'main'), here.some((u) => u.role === 'student' && !u.grad && !u.guard) && btn('보호자 동의 확인', act('guard', here.filter((u) => u.role === 'student'), '동의를 확인한 것으로 표시했습니다.')), btn('핀번호 초기화', async (b) => { if (await ask('핀번호 초기화', `${here.length}명의 핀번호를 새로 만듭니다. 지금 쓰는 기기에서 모두 로그아웃됩니다.`, '초기화')) act('reset', here)(b); }), here.some((u) => u.status === 'on') && btn('중지', async (b) => { if (await ask('이용 중지', `${here.length}명이 들어올 수 없게 합니다. 글과 기록은 그대로 있습니다.`, '중지')) act('stop', here, '중지했습니다.')(b); }), here.some((u) => u.status === 'off') && btn('다시 쓰게 하기', act('resume', here.filter((u) => u.status === 'off'), '다시 쓸 수 있습니다.')), btn('삭제', (b) => erase(b, here), 'danger')].filter(Boolean) : []));
    fill(list, l.length ? h('ul', { class: 'people' }, l.map((u) => h('li', {}, h('input', { type: 'checkbox', checked: picked.has(u.id), 'aria-label': `${u.name} 고르기`, onchange: (e) => { if (e.target.checked) picked.add(u.id); else picked.delete(u.id); draw(); } }),
      h('button', { type: 'button', onclick: () => open(u) }, h('b', {}, u.name), h('small', {}, info(u, data.year)), h('span', {}, u.status !== 'on' || u.locked ? h('em', { class: `mark${u.status === 'wait' ? ' wait' : ''}` }, STATUS(u)) : '', u.role === 'student' && !u.grad && !u.guard && h('em', { class: 'mark' }, '동의 확인 전'), u.role === 'parent' && !u.linked && h('em', { class: 'mark' }, '자녀와 이어지지 않음'), u.grad && h('em', { class: `mark${u.stay > 0 ? ' on' : u.stay < 0 ? ' wait' : ''}` }, STAY(u)), u.grants.length > 0 && h('em', { class: 'mark on' }, '담당')))))) : h('p', { class: 'empty' }, seg === 'wait' ? '승인을 기다리는 사람이 없습니다.' : '회원이 없습니다.'));
  }
  // 40명씩 나누어 보냅니다
  const act = (what, people, done, more = {}) => (b) => run(b, async () => {
    const pins = []; let r = null;
    for (let i = 0; i < people.length; i += 40) { r = await api('members/act', { act: what, ids: people.slice(i, i + 40).map((u) => u.id), ...more }); pins.push(...(r.pins || [])); }
    if (r) { picked.clear(); use(r); }
    if (pins.length) pinSheet(pins, data.year); else if (done) toast(done);
    return true;
  });
  function approve(b, people) {
    const kids = people.some((u) => u.role === 'student' && !u.grad), ok = tick('보호자 동의를 확인했습니다', 'guard', false, '동의서를 아직 받지 못했으면 체크하지 말고, 받은 뒤에 표시합니다.'), d = dialog(`${people.length}명 승인`, h('p', {}, people.map((u) => `${u.name}(${info(u, data.year)})`).join(', ')), people.some((u) => u.role === 'staff') && h('p', { class: 'note' }, '교직원으로 신청한 사람은 본인이 맞는지 꼭 확인해 주세요.'), kids && ok, h('div', { class: 'actions' }, btn('승인', async (x) => { if (await act('approve', people, '승인했습니다.', { guard: !!$('input', ok)?.checked })(x)) d.close(); }, 'main')));
  }
  function erase(b, people) {
    const go = btn('지우기', async (x) => { if (await act('delete', people, '지웠습니다.')(x)) d.close(); }, 'danger', { disabled: true }), d = dialog(`${people.length}명 삭제`, h('p', {}, '이야기, 글, 댓글, 목표, 사진까지 모두 지웁니다. 되돌릴 수 없습니다.'), h('p', { class: 'hint' }, people.slice(0, 12).map((u) => u.name).join(', ') + (people.length > 12 ? ` 외 ${people.length - 12}명` : '')), field('계속하려면 ‘삭제’라고 적어 주세요', h('input', { autocomplete: 'off', oninput: (e) => { go.disabled = e.target.value.trim() !== '삭제'; } })), h('div', { class: 'actions' }, go));
  }
  function open(u) {
    const error = errorLine(), one = (what, label, done, cls) => btn(label, async (b) => { if (await act(what, [u], done)(b)) d.close(); }, cls), d = dialog(u.name, h('p', { class: 'hint' }, `${info(u, data.year)} · ${STATUS(u)} · 신청 ${dayMs(u.created)} · 마지막 접속 ${u.lastLogin ? clock(u.lastLogin) : '없음'}`),
      u.role === 'student' && h('p', {}, `참여 ${u.came}번 · 이야기 ${u.stories}편 · 글 ${u.posts}개 · 목표 ${u.goals}개`), u.role === 'parent' && h('p', { class: u.linked ? 'hint' : 'note' }, u.linked ? '자녀와 이어져 있습니다.' : '자녀의 이름과 입학연도가 학생 정보와 같아야 이어집니다. 아래에서 고쳐 주세요.'), u.grad && u.alum && alumBox(u),
      h('form', { onsubmit: (e) => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); run(e.submitter, async () => { use(await api('members/edit', { id: u.id, name: f.name, cohort: +f.cohort || 0, child: f.child })); d.close(); toast('고쳤습니다.'); }, error); } }, h('div', { class: 'two' }, field('이름', h('input', { name: 'name', maxlength: 20, required: true, value: u.name })), u.role === 'parent' && field('자녀 이름', h('input', { name: 'child', maxlength: 20, required: true, value: u.child })), u.role !== 'staff' && field(u.role === 'parent' ? '자녀의 입학연도' : '입학연도', select('cohort', [...new Set([u.cohort, ...cohorts(data.year, 11)])].sort((a, b) => b - a).map((c) => [String(c), cohortName(c, data.year)]), String(u.cohort)))), error, h('button', { class: 'btn' }, '고친 내용 저장')),
      h('div', { class: 'small-tools' }, u.status === 'wait' && btn('승인', () => { d.close(); approve(null, [u]); }, 'main'), u.role === 'student' && !u.grad && (u.guard ? one('unguard', '보호자 동의 표시 지우기', '표시를 지웠습니다.') : one('guard', '보호자 동의 확인', '확인으로 표시했습니다.')), u.locked && one('unlock', '잠금 풀기', '잠금을 풀었습니다.'), one('reset', '핀번호 초기화'), u.status === 'on' && one('stop', '이용 중지', '중지했습니다.'), u.status === 'off' && one('resume', '다시 쓰게 하기', '다시 쓸 수 있습니다.'), btn(u.status === 'wait' ? '신청 거절' : '삭제', () => { d.close(); erase(null, [u]); }, 'danger')));
  }
  // 졸업생의 근황과 담당자 메모. 졸업생 관리를 맡은 사람에게만 서버가 보냅니다
  function alumBox(u) {
    const a = u.alum, memo = h('textarea', { rows: 3, maxlength: 500, value: u.memo || '' }), line = (t, v) => v && [h('dt', {}, t), h('dd', {}, v)];
    return h('section', { class: 'note' }, h('b', {}, STAY(u), u.stay > 0 && ` (${dayMs(u.stay)})`), h('dl', { class: 'facts' }, line('지금', a.now), line('분야', a.field), line('도울 수 있는 일', a.can.map((i) => CAN[i]).join(', ')), line('연락처', a.reach), line('한마디', a.word), line('후배에게', a.open ? '소개를 보임' : '')), field('담당 메모(졸업생 담당만 봅니다)', memo), btn('메모 저장', (b) => run(b, async () => { use(await api('alumni/memo', { id: u.id, memo: memo.value })); toast('메모를 저장했습니다.'); })));
  }
  function addMany() {
    let role = 'student';
    const error = errorLine(), kind = all && select('role', [['student', '학생'], ['staff', '교직원']], role, { onchange: (e) => { role = e.target.value; year.hidden = guard.hidden = role === 'staff'; } }), cohort = select('cohort', cohorts(data.year, 11).map((c) => [String(c), cohortName(c, data.year)]), String(data.year)), year = field('입학연도', cohort), guard = tick('보호자 동의를 확인했습니다', 'guard', false), names = h('textarea', { rows: 8, placeholder: '한 줄에 한 명씩 이름을 적습니다', 'aria-label': '이름' });
    const d = dialog('명단으로 회원 만들기', h('p', { class: 'hint' }, '엑셀의 이름 칸을 복사해 붙여 넣어도 됩니다. 만들면 임시 핀번호 안내지가 나옵니다. 졸업생도 입학연도를 골라 만들 수 있습니다. 보호자는 직접 가입합니다.'), kind && field('구분', kind), year, field('이름', names), guard, error, h('div', { class: 'actions' }, btn('만들기', (b) => run(b, async () => {
      const l = names.value.split(/[\n\t,]+/).map((x) => x.trim()).filter(Boolean), pins = [], skipped = []; let r;
      if (!l.length) throw new Error('이름을 적어 주세요.');
      for (let i = 0; i < l.length; i += 40) { r = await api('members/add', { role, guard: $('input', guard).checked, list: l.slice(i, i + 40).map((name) => ({ name, cohort: +cohort.value })) }); pins.push(...r.pins); skipped.push(...r.skipped); }
      d.close(); seg = 'all'; use(r);
      if (skipped.length) dialog('만들지 못한 사람', h('ul', {}, skipped.map((s) => h('li', {}, `${s.name}: ${s.why}`))));
      if (pins.length) pinSheet(pins, data.year);
    }, error), 'main')));
  }
  draw();
}
