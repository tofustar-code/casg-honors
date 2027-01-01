// 성장기록: 목표, 자기 점검의 흐름, 걸어온 길, 배운 것과 다음 도전. 본인과 연결된 보호자, 맡은 선생님만 봅니다.
import { $, VALUES, api, ask, btn, canUse, chips, cohortName, day, dialog, errorLine, field, fill, grade, h, openPaper, questions, run, saveTable, select, session, shortDay, star, svg, tick, toast, wordList } from './core.js?v=20270101c';

// 지난번에 받은 것을 먼저 보여 주고 새것으로 바꿉니다
async function load(app, key, body, show) {
  const saved = session.note(key), mark = location.hash;
  if (saved) show(saved);
  try { const r = await api('growth', body); session.keepNote(key, r); if (location.hash === mark && JSON.stringify(r) !== JSON.stringify(saved) && !$('dialog[open]')) show(r); } catch (e) {
    if (e.status === 401) dispatchEvent(new CustomEvent('casg:out', { detail: e.message })); else if (saved) toast('새 내용을 받지 못해 지난번 기록을 보여 드립니다.'); else if (location.hash === mark) app.frame('', app.empty(e.message, btn('다시 시도', app.redraw)));
  }
}
export function growthPage(app, m, mode, id) {
  const me = app.data.me, own = me.role === 'student', wait = () => app.frame(m.name, app.head(m), h('p', { class: 'empty', role: 'status' }, '불러오는 중입니다.'));
  if (me.role === 'parent' && !me.childId) { app.frame(m.name, app.head(m), app.empty(`자녀 ${me.child} 학생이 가입하고 승인되면 저절로 이어집니다. 이름이나 입학연도가 다르면 담당 선생님께 말씀해 주세요.`)); return; }
  if (me.role === 'staff' && !m.manage) { app.frame(m.name, app.head(m), app.empty('성장기록은 학생 본인과 연결된 보호자, 이 메뉴를 맡은 선생님만 봅니다.')); return; }
  wait();
  if (me.role === 'staff' && mode !== 'of') { load(app, 'growth', {}, (r) => studentList(app, m, r)); return; }
  const key = `growth:${me.role === 'staff' ? id : ''}`;
  load(app, key, me.role === 'staff' ? { id } : {}, (r) => person(app, m, r, key, own));
}

// ---------- 학생 명단과 이야기 작성 현황(맡은 선생님) ----------
function studentList(app, m, r) {
  const now = r.students.filter((s) => !s.grad), years = [...new Set(r.students.map((s) => s.cohort))], list = h('ul', { class: 'lines big' }), bar = h('div', {}); let pick = '재학생', words = '';
  const draw = () => {
    const l = r.students.filter((s) => (pick === '재학생' ? !s.grad : pick === '졸업생' ? s.grad : pick === '기다림' ? s.wait : s.cohort === +pick) && (!words || s.name.includes(words)));
    fill(bar, chips([['재학생', `재학생 ${now.length}`], ['기다림', `답을 기다리는 학생 ${r.students.filter((s) => s.wait).length}`], ...years.filter((c) => grade(c, app.data.year) !== '졸업생').map((c) => [String(c), `${c} 입학(${grade(c, app.data.year)})`]), ...(now.length < r.students.length ? [['졸업생', `졸업생 ${r.students.length - now.length}`]] : [])], pick, (v) => { pick = v; draw(); }, '입학연도'));
    fill(list, l.length ? l.map((s) => h('li', {}, h('a', { href: `#/m/${m.id}/of/${s.id}` }, h('span', { class: 'line-title' }, h('b', {}, s.name), h('small', {}, ` ${cohortName(s.cohort, app.data.year)}`)), h('small', {}, `이야기 ${s.count}편 · 목표 ${s.goals}개${s.last ? ` · 마지막 ${day(s.last)}` : ''}`), s.wait > 0 && h('em', { class: 'mark on' }, `답할 글 ${s.wait}`)))) : h('li', { class: 'empty' }, '학생이 없습니다.'));
  };
  // 작성 현황: 올해 연 행사마다 누가 이야기를 썼는지
  const done = (e) => now.filter((s) => s.did[e.id]).length, head = ['이름', '구분', ...r.held.map((e) => `${shortDay(e.date)} ${e.title}`)], line = (s) => [s.name, cohortName(s.cohort, app.data.year), ...r.held.map((e) => (s.did[e.id] ? '올림' : ''))];
  const status = r.held.length > 0 && now.length > 0 && h('details', { class: 'guide' }, h('summary', {}, '이야기 작성 현황'), h('p', { class: 'hint' }, r.held.map((e) => `${e.title} ${done(e)}/${now.length}명`).join(' · ')), h('div', { class: 'scroll' }, h('table', { class: 'did' }, h('thead', {}, h('tr', {}, h('th', {}, '이름'), r.held.map((e) => h('th', {}, e.title)))), h('tbody', {}, now.map((s) => h('tr', {}, h('th', {}, s.name), r.held.map((e) => h('td', {}, s.did[e.id] ? h('a', { href: `#/p/${s.did[e.id]}`, 'aria-label': `${s.name}의 이야기 보기` }, star('star on')) : ''))))))), h('div', { class: 'small-tools' }, btn('표로 내려받기', () => saveTable(`이야기 작성 현황 ${app.data.today}`, [head, ...now.map(line)]))));
  app.frame(m.name, app.head(m), status, h('div', { class: 'filter' }, bar, h('input', { type: 'search', class: 'find', placeholder: '이름 찾기', 'aria-label': '이름 찾기', oninput: (e) => { words = e.target.value.trim(); draw(); } })), list);
  draw();
}

// ---------- 한 학생의 성장 ----------
// 네 가지 가치의 자기 점검이 어떻게 달라졌는지 꺾은선으로 그립니다. 왼쪽이 처음, 오른쪽이 최근입니다
function chart(v, say, points) {
  const W = 300, H = 128, x = (i) => (points.length === 1 ? W / 2 : 22 + (i * (W - 40)) / (points.length - 1)), y = (n) => H - 22 - ((n - 1) * (H - 40)) / 4, at = points.map((p, i) => ({ ...p, x: x(i) })).filter((p) => p.v > 0), last = at[at.length - 1];
  const g = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `${v.ko}: ${at.map((p) => `${p.name} ${p.v}점`).join(', ') || '기록 없음'}` });
  for (let n = 1; n <= 5; n++) { g.append(svg('line', { x1: 20, x2: W - 6, y1: y(n), y2: y(n), class: 'grid' })); const t = svg('text', { x: 4, y: y(n) + 4, class: 'axis' }); t.textContent = n; g.append(t); }
  if (at.length > 1) g.append(svg('polyline', { points: at.map((p) => `${p.x},${y(p.v)}`).join(' '), class: 'line' }));
  for (const p of at) { const t = svg('title', {}); t.textContent = `${p.name}: ${p.v}점`; g.append(svg('path', { d: 'M0-9 2-2 9 0 2 2 0 9-2 2-9 0-2-2Z', transform: `translate(${p.x} ${y(p.v)})`, class: `dot${p === last ? ' last' : ''}` }, t)); }
  return h('figure', { class: 'chart' }, h('figcaption', {}, h('i', {}, v.key), h('b', {}, v.ko), h('small', {}, say)), g);
}
function person(app, m, r, key, own) {
  const d = app.data, year = d.year, Q = questions(d.site), says = wordList(d.site, 'says'), boss = d.me.role === 'staff', posts = r.posts, goalOn = d.features.goal !== 'off', wrote = new Set(posts.map((p) => p.eventId)), story = d.menus.find((x) => x.type === 'story' && !x.hidden), reload = (n) => { session.keepNote(key, n); session.keepNote('growth'); person(app, m, n, key, own); };
  const marked = posts.filter((p) => p.marks?.some(Boolean)), learned = posts.filter((p) => p.answers?.[2] || p.answers?.[3]).slice().reverse(), goals = r.goals.filter((g) => g.year === year), old = r.goals.filter((g) => g.year !== year);
  const reply = (x, title) => { const t = h('textarea', { rows: 5, maxlength: 1000, value: x.reply || '', 'aria-label': '답' }), error = errorLine(), w = dialog('답 쓰기', h('p', { class: 'hint' }, `‘${title}’에 답합니다. ${r.student.name} 학생과 연결된 보호자, 맡은 선생님만 봅니다.`), t, error, h('div', { class: 'actions' }, btn('저장', (b) => run(b, async () => { const n = await api('growth/reply', { id: x.id, reply: t.value }); session.keepNote(`post:${x.id}`); w.close(); reload(n); toast('답을 남겼습니다.'); }, error), 'main'))); };
  const answer = (x) => x.reply && h('div', { class: 'reply' }, h('b', {}, `${x.replyBy} 선생님의 답`), h('p', { class: 'words' }, x.reply));
  const goalCard = (g) => h('article', { class: `goal${g.done ? ' reached' : ''}` }, h('p', { class: 'goal-top' }, h('i', { class: 'tag' }, VALUES.find((v) => v.key === g.area)?.ko), h('em', { class: `mark${g.done ? ' on' : ''}` }, g.done ? '이룸' : '도전 중')), h('h3', {}, g.goal), g.plan && h('p', { class: 'words' }, g.plan), g.look && h('div', {}, h('h4', {}, '돌아보기'), h('p', { class: 'words' }, g.look)), answer(g),
    h('div', { class: 'small-tools' }, own && btn(g.done ? '고치기' : '고치기·돌아보기', () => goalEdit(g)), own && btn('지우기', async (b) => { if (await ask('목표 지우기', '이 목표를 지울까요? 되돌릴 수 없습니다.', '지우기', true)) run(b, async () => reload(await api('goal/delete', { id: g.id }))); }, 'text'), boss && btn(g.reply ? '답 고치기' : '답 쓰기', () => reply(g, g.goal))));
  function goalEdit(g) {
    const error = errorLine(), w = dialog(g ? '목표 고치기' : '목표 세우기', h('form', { onsubmit: (e) => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); run(e.submitter, async () => { const n = await api('goal/save', { ...f, id: g?.id, done: !!e.target.done?.checked }); w.close(); reload(n); toast('저장했습니다.'); }, error); } }, field('어떤 힘을 키우고 싶나요?', select('area', VALUES.map((v, i) => [v.key, `${v.ko}: ${says[i]}`]), g?.area)), field('목표', h('input', { name: 'goal', maxlength: 80, required: true, value: g?.goal || '', placeholder: '관심 있는 대학의 학과 두 곳을 조사해 발표하기' })), field('실천 계획', h('textarea', { name: 'plan', rows: 4, maxlength: 600, value: g?.plan || '', placeholder: '언제, 무엇을, 얼마나 할지 적어요.' })), g && [tick('이 목표를 이루었어요', 'done', g.done), field('돌아보기', h('textarea', { name: 'look', rows: 4, maxlength: 600, value: g.look, placeholder: '해 보니 어땠나요? 무엇이 달라졌나요?' }))], error, h('div', { class: 'actions' }, h('button', { class: 'btn main' }, '저장'))));
  }
  // 걸어온 길: 행사와 스스로 한 활동을 날짜 순서로
  const road = [...r.events.filter((e) => !wrote.has(e.id)).map((e) => ({ e, date: e.date })), ...posts.map((p) => ({ p, date: p.date }))].sort((a, b) => b.date.localeCompare(a.date));
  const step = ({ e, p, date }) => h('li', { class: p ? 'on' : '' }, star(), h('div', {}, h('small', {}, `${day(date)}${p?.event ? ` · ${p.event}` : ''}`), p ? h('a', { href: `#/p/${p.id}` }, h('b', {}, p.title)) : h('b', {}, e.title), p?.only && h('em', { class: 'mark' }, '나만 보기'), e && h('small', {}, e.came ? '참여했습니다' : '아직 쓴 이야기가 없습니다'), e && own && story && h('a', { class: 'btn', href: `#/write/${story.id}/new/${e.id}` }, '이야기 쓰기'), p && answer(p), p && boss && h('div', { class: 'small-tools' }, btn(p.reply ? '답 고치기' : '답 쓰기', () => reply(p, p.title), p.reply ? '' : 'main'))));
  const years = new Set(posts.map((p) => (+p.date.slice(5, 7) >= 3 ? +p.date.slice(0, 4) : +p.date.slice(0, 4) - 1)));
  app.frame(m.name, app.head(own ? m : { ...m, name: `${r.student.name}의 성장`, intro: cohortName(r.student.cohort, year) }, boss && h('a', { class: 'btn', href: `#/m/${m.id}` }, '학생 명단'), !boss && canUse(d, 'book') && h('a', { class: 'btn', href: '#/book' }, '성장책'), (posts.length > 0 || r.goals.length > 0) && canUse(d, 'print') && btn('출력', (b) => print(b)), own && story && h('a', { class: 'btn main', href: `#/write/${story.id}/new` }, '이야기 쓰기')),
    h('dl', { class: 'sums' }, [['올린 이야기', `${posts.length}편`], ['참여한 행사', `${r.events.filter((e) => e.came).length}번`], ['이룬 목표', `${r.goals.filter((g) => g.done).length}개`], ['받은 공감과 댓글', `${r.likes + r.comments}개`]].map(([a, b]) => h('div', {}, h('dt', {}, a), h('dd', {}, b)))),
    goalOn && h('section', { class: 'part' }, h('div', { class: 'part-top' }, h('h2', {}, `${year}학년도 목표`), own && btn('목표 세우기', () => goalEdit())), goals.length ? h('div', { class: 'goals' }, goals.map(goalCard)) : app.empty(own ? '올해 이루고 싶은 것을 하나 적어 보세요.' : '아직 세운 목표가 없습니다.'), old.length > 0 && h('details', { class: 'past' }, h('summary', {}, `지난 목표 ${old.length}개`), h('div', { class: 'goals' }, old.map((g) => h('div', {}, h('small', {}, `${g.year}학년도`), goalCard(g)))))),
    marked.length > 0 && h('section', { class: 'part' }, h('h2', {}, '스스로 돌아본 나'), h('p', { class: 'hint' }, '이야기마다 별 다섯 개로 매긴 자기 점검입니다. 왼쪽이 처음, 오른쪽이 최근입니다.'), h('div', { class: 'charts' }, VALUES.map((v, i) => chart(v, says[i], marked.map((p) => ({ v: p.marks[i], name: p.event || p.title })))))),
    h('section', { class: 'part' }, h('h2', {}, '걸어온 길'), road.length ? h('ol', { class: 'road' }, road.map(step)) : app.empty('아직 기록이 없습니다.')),
    learned.length > 0 && h('div', { class: 'cols' }, [[2, '배운 것'], [3, '다음 도전']].map(([i, t]) => { const l = learned.filter((p) => p.answers[i]); return l.length > 0 && h('section', { class: 'part' }, h('h2', {}, t), h('ul', { class: 'said' }, l.slice(0, 20).map((p) => h('li', {}, h('p', { class: 'words' }, p.answers[i]), h('small', {}, p.event || p.title))))); })));
  function print(b) {
    const list = [...years].sort((a, c) => c - a), pick = select('year', [['', '모든 학년도'], ...list.map((y) => [String(y), `${y}학년도`])], list.length > 1 ? String(list[0]) : '');
    openPaper(b, { title: () => `${r.student.name} 성장기록${pick.value ? ` ${pick.value}학년도` : ''}`, controls: list.length > 1 ? [field('기간', pick)] : [], options: [goalOn && r.goals.length > 0 && ['goals', '목표 넣기', true], marked.length > 0 && ['marks', '자기 점검 넣기', true], ['answers', '처음 쓴 기록 넣기', false], ['body', '에세이 넣기', true], posts.some((p) => p.photos.length) && ['photos', '사진 넣기', true], [...posts, ...r.goals].some((x) => x.reply) && ['reply', '선생님의 답 넣기', true]], make: (on) => {
      const y = +pick.value, inYear = (x) => !y || (+x.slice(5, 7) >= 3 ? +x.slice(0, 4) : +x.slice(0, 4) - 1) === y, l = posts.filter((p) => inYear(p.date)), gs = r.goals.filter((g) => !y || g.year === y), mk = l.filter((p) => p.marks?.some(Boolean));
      const doc = [['h1', `${r.student.name}의 성장기록`], ['small', [cohortName(r.student.cohort, year), y && `${y}학년도`, `이야기 ${l.length}편`, `참여 ${r.events.filter((e) => e.came && inYear(e.date)).length}번`, `${day(d.today)} 출력`].filter(Boolean).join(' · ')]];
      if (on.goals && gs.length) doc.push(['h2', '목표'], ['table', [['힘', '목표와 실천', '돌아보기', '결과'], ...gs.map((g) => [VALUES.find((v) => v.key === g.area)?.ko || '', [g.goal, g.plan].filter(Boolean).join('\n'), g.look, g.done ? '이룸' : '도전 중'])], [14, 42, 30, 14]], ...(on.reply ? gs.filter((g) => g.reply).map((g) => ['li', `${g.replyBy} 선생님의 답(${g.goal}): ${g.reply}`]) : []));
      if (on.marks && mk.length) doc.push(['h2', '자기 점검'], ['table', [['이야기', ...VALUES.map((v) => v.ko)], ...mk.map((p) => [p.event || p.title, ...p.marks.map((n) => (n ? '★'.repeat(n) : ''))])], [32, 17, 17, 17, 17]]);
      for (const p of l) {
        doc.push(['h2', p.title], ['small', [p.event, day(p.date)].filter(Boolean).join(' · ')]);
        if (on.answers) Q.forEach((q, i) => { if (p.answers?.[i]) doc.push(['h3', q], ['p', p.answers[i]]); });
        if (on.body && p.body) doc.push(...(on.answers ? [['h3', '에세이']] : []), ['p', p.body]);
        if (on.photos && p.photos.length) doc.push(['photos', p.photos]);
        if (on.reply && p.reply) doc.push(['h3', `${p.replyBy} 선생님의 답`], ['p', p.reply]);
      }
      if (doc.length < 3) throw new Error('출력할 기록이 없습니다.');
      return doc;
    } });
  }
}
