// 행사·신청의 출력 모음: 행사 목록, 월간 행사표, 참여 확인서, 월간 운영 보고서. 누를 때 불러옵니다
import { api, btn, canUse, cohortName, day, dialog, errorLine, featureWord, field, fill, grade, h, openPaper, run, select, shortDay, tick, weekday, word } from './core.js?v=20270101c';

const span = (e) => shortDay(e.date) + (e.end ? ` ~ ${shortDay(e.end)}` : ''), monthName = (m) => `${+m.slice(0, 4)}년 ${+m.slice(5)}월`;
const addMonth = (m, n) => { const d = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5) - 1 + n, 1)); return d.toISOString().slice(0, 7); };
const monthPick = (today, from, to, now) => select('month', Array.from({ length: to - from + 1 }, (_, i) => addMonth(today.slice(0, 7), to - i)).map((m) => [m, monthName(m)]), now, { 'aria-label': '달' });

// 지금 이 사람이 쓸 수 있는 출력들
export function choices(data, m) {
  return [
    canUse(data, 'print') && data.events.length > 0 && ['행사 목록', '날짜, 장소, 신청 인원을 표로 만듭니다.', listPaper],
    canUse(data, 'calendar') && ['월간 행사표', '한 달을 달력 한 장으로 만듭니다.', calendarPaper],
    canUse(data, 'cert') && ['참여 확인서', m.manage ? '참여를 체크한 행사을 모아 학생마다 한 장씩 만듭니다.' : '내가 참여한 활동을 한 장으로 만듭니다.', certDialog],
    canUse(data, 'report') && ['월간 운영 보고서', '한 달의 행사, 참여 인원, 사진을 묶습니다.', reportPaper],
  ].filter(Boolean);
}
export function outputs(b, data, m) {
  const list = choices(data, m);
  if (list.length === 1) { list[0][2](b, data, m); return; }
  const d = dialog('무엇을 출력할까요?', h('div', { class: 'cards small' }, list.map(([t, w, fn]) => h('button', { type: 'button', onclick: () => { d.close(); fn(null, data, m); } }, h('b', {}, t), h('small', {}, w)))));
}

// ---------- 행사 목록 ----------
function listPaper(b, data, m) {
  openPaper(b, { title: m.name, options: [['guide', '안내 글 넣기', true], data.events.some((e) => (e.end || e.date) < data.today) && ['past', '지난 행사도 넣기', false]], make: (on) => {
    const list = data.events.filter((e) => on.past || (e.end || e.date) >= data.today);
    if (!list.length) throw new Error('다가오는 행사이 없습니다. 지난 행사도 넣기를 골라 주세요.');
    const doc = [['h1', m.name], ['small', `행사 ${list.length}개 · ${day(data.today)} 출력`], ['table', [['날짜', '행사', '시간', '장소', '신청'], ...list.map((e) => [span(e), e.title, e.time, e.place, e.open ? `${e.count}명${e.max ? ` / ${e.max}명` : ''}${e.until ? `, ${shortDay(e.until)}까지` : ''}` : ''])], [24, 30, 16, 14, 16]]];
    if (on.guide) for (const e of list) if (e.guide) doc.push(['h3', `${e.title}(${span(e)})`], ['p', e.guide]);
    return doc;
  } });
}

// ---------- 월간 행사표 ----------
function calendarPaper(b, data, m) {
  const now = data.today.slice(0, 7), pick = monthPick(data.today, -6, 6, +data.today.slice(8) > 20 ? addMonth(now, 1) : now), name = () => `${monthName(pick.value)} 서여 아너스 행사표`;
  openPaper(b, { title: name, wide: true, controls: [field('달', pick)], options: [['time', '시간 넣기', true], ['place', '장소 넣기', true]], make: (on) => {
    const month = pick.value, first = new Date(`${month}-01T00:00:00Z`), days = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate(), cells = Array(first.getUTCDay()).fill('');
    for (let n = 1; n <= days; n++) {
      const d = `${month}-${String(n).padStart(2, '0')}`, list = data.events.filter((e) => e.date <= d && (e.end || e.date) >= d);
      cells.push([String(n), ...list.flatMap((e) => [`• ${e.title}`, [on.time && e.time, on.place && e.place].filter(Boolean).join(' · ')].filter(Boolean))].join('\n'));
    }
    while (cells.length % 7) cells.push('');
    const weeks = []; for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
    const foot = featureWord(data, 'calFoot');
    return [['h1c', name()], ['table', [[...'일월화수목금토'], ...weeks], { w: [1, 1, 1, 1, 1, 1, 1], h: weeks.length > 5 ? 19 : 23, small: true }], foot && ['pc', foot], ['pc', word(data.site, 'foot')]];
  } });
}

// ---------- 참여 확인서 ----------
function certDoc(data, people, from, to, self) {
  const sign = featureWord(data, 'certSign') || `${word(data.site, 'foot')}`;
  return people.flatMap((s, i) => [i > 0 && ['break'], ['h1c', featureWord(data, 'certTitle')],
    ['table', [['이름', '구분', '기간'], [s.name, cohortName(s.cohort, data.year), `${day(from)} ~ ${day(to)}`]], [25, 30, 45]], ['p', featureWord(data, 'certText')],
    ['table', [['번호', '날짜', '활동', '시간', '장소'], ...s.events.map((e, n) => [String(n + 1), `${day(e.date)}${e.end ? ` ~ ${day(e.end)}` : ''}`, e.title, e.time, e.place])], [9, 25, 32, 18, 16]],
    ['p', `모두 ${s.events.length}번 참여`], ['pc', day(data.today)], ['sign', sign], self && ['pc', '학생이 직접 출력한 참고용입니다.']]).filter(Boolean);
}
function certDialog(b, data, m) {
  const from = h('input', { type: 'date', value: `${data.year}-03-01`, required: true }), to = h('input', { type: 'date', value: data.today, required: true }), list = h('div', {}), error = errorLine(), self = !m.manage;
  let got = [], on = new Set(), turn = 0;
  const load = async () => {
    const mark = ++turn; got = []; on = new Set(); error.hidden = true; fill(list, h('p', { class: 'hint', role: 'status' }, '불러오는 중입니다.'));
    const r = await run(null, () => api('out/cert', { from: from.value, to: to.value }), error); if (mark !== turn) return;
    got = r?.students || []; on = new Set(self ? got.map((s) => s.id) : []);
    if (!got.length) { fill(list, h('p', { class: 'empty' }, self ? '이 기간에 참여한 활동이 없습니다.' : '이 기간에 참여를 체크한 행사이 없습니다. 행사의 신청과 참여 확인에서 먼저 체크해 주세요.')); return; }
    if (self) { fill(list, h('p', {}, `참여한 활동 ${got[0].events.length}개`)); return; }
    const num = h('b', {}), count = () => { num.textContent = `${on.size}명 고름`; }, boxes = got.map((s) => h('li', {}, h('label', { class: 'tick' }, h('input', { type: 'checkbox', onchange: (e) => { if (e.target.checked) on.add(s.id); else on.delete(s.id); count(); } }), h('span', {}, s.name, h('small', {}, `${grade(s.cohort, data.year)} · ${s.events.length}번`)))));
    fill(list, h('div', { class: 'row' }, btn('모두 고르기', () => { const all = on.size < got.length; on = new Set(all ? got.map((s) => s.id) : []); boxes.forEach((x) => { x.querySelector('input').checked = all; }); count(); }), num), h('ul', { class: 'picks' }, boxes)); count();
  };
  from.addEventListener('change', load); to.addEventListener('change', load);
  const d = dialog(featureWord(data, 'certTitle'), h('div', { class: 'two' }, field('시작', from), field('끝', to)), list, error, h('div', { class: 'actions sticky' }, btn('다음', (x) => run(x, async () => {
    const people = got.filter((s) => on.has(s.id)), a = from.value, z = to.value; if (!people.length) throw new Error(self ? '참여한 활동이 없습니다.' : '학생을 골라 주세요.');
    d.close(); openPaper(null, { title: people.length === 1 ? `${people[0].name} ${featureWord(data, 'certTitle')}` : `${featureWord(data, 'certTitle')} ${people.length}명`, count: people.length > 1 ? `학생마다 한 장씩, 모두 ${people.length}명` : '', make: () => certDoc(data, people, a, z, self) });
  }, error), 'main')));
  load();
}

// ---------- 월간 운영 보고서 ----------
function reportPaper(b, data) {
  const f = data.features, now = data.today.slice(0, 7), pick = monthPick(data.today, -12, 0, +data.today.slice(8) < 20 ? addMonth(now, -1) : now), name = () => `${monthName(pick.value)} 서여 아너스 운영 보고서`, has = (k) => f.reportParts.includes(k);
  openPaper(b, { title: name, controls: [field('달', pick)], options: [['events', '행사과 참여 인원 표', has('events')], ['grades', '학년별 참여 학생', has('grades')], ['posts', '학생 이야기와 활동 기록 목록', has('posts')], f.reportPhotos > 0 && ['photos', `사진 ${f.reportPhotos}장까지 넣기`, has('photos')], ['memo', '돌아보기 쓰는 칸', has('memo')]], make: async (on) => {
    const month = pick.value, r = await api('out/month', { month }), doc = [['h1', name()], ['small', `${word(data.site, 'foot')} · ${day(data.today)} 출력`]]; let n = 0;
    const part = (t) => doc.push(['h2', `${++n}. ${t}`]);
    part('한눈에 보기'); doc.push(['table', [['구분', '내용'], ['행사', `${r.events.length}개`], ['참여한 학생', `${r.people}명(여러 번 온 횟수를 더하면 ${r.times}명)`], ['학생 이야기', `${r.stories.length}편`], ['활동 기록', `${r.posts.length}개`], ['이룬 목표', `${r.goals}개`]], [30, 70]]);
    if (on.events) { part('행사과 참여 인원'); doc.push(r.events.length ? ['table', [['날짜', '행사', '시간', '장소', '신청', '참여'], ...r.events.map((e) => [span(e), e.title, e.time, e.place, e.open || e.applied ? `${e.applied}명` : '', `${e.came}명`])], [23, 31, 16, 14, 8, 8]] : ['p', '이 달에 시작한 행사이 없습니다.']); }
    if (on.grades && r.grades.length) { part('학년별 참여 학생'); doc.push(['table', [['학년', '참여한 학생', '참여 횟수'], ...r.grades.map((g) => [cohortName(g.cohort, +month.slice(5) >= 3 ? +month.slice(0, 4) : +month.slice(0, 4) - 1), `${g.people}명`, `${g.times}번`])], [40, 30, 30]]); }
    if (on.posts && (r.posts.length || r.stories.length)) { part('학생 이야기와 활동 기록'); for (const p of r.stories) doc.push(['li', `${p.title}(${p.menu}, ${shortDay(p.date)})`]); for (const p of r.posts) doc.push(['li', `${p.title}(${p.menu}, ${shortDay(p.date)})`]); }
    if (on.photos) { // 글마다 한 장씩 고르고, 모자라면 둘째 사진부터 채웁니다
      const ids = []; for (let i = 0; i < 6 && ids.length < f.reportPhotos; i++) for (const p of [...r.posts, ...r.stories]) if (p.photos[i] && ids.length < f.reportPhotos) ids.push(p.photos[i]);
      if (ids.length) { part('활동 사진'); doc.push(['photos', ids]); }
    }
    if (on.memo) { part('돌아보기'); doc.push(['table', [['잘된 점', '다음에 고칠 점'], ['', '']], { w: [1, 1], h: 45 }]); }
    return doc;
  } });
}
