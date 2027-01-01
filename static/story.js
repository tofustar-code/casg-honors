// 이야기 쓰기(학생)와 초안 부탁(이야기 담당 선생님): 제미나이 요청문을 만들어 복사하고, 받은 글을 붙여 넣습니다.
import { QUESTION_HINTS, SCHOOL_NAMES, VALUES, api, ask, btn, canUse, cohortName, day, errorLine, field, fill, h, photoImg, photoPicker, questions, run, select, session, star, tick, toast, wordList } from './core.js?v=20270101c';

const GEMINI = 'https://gemini.google.com/app', esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// 이름, 연락처, 학교 이름을 가려서 제미나이에 보냅니다.
export function mask(text, names, own) {
  let out = String(text || '');
  out = out.replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '(이메일)').replace(/01\d[\s.-]?\d{3,4}[\s.-]?\d{4}/g, '(전화번호)');
  for (const s of [...(SCHOOL_NAMES || [])].sort((a, b) => b.length - a.length)) out = out.replace(new RegExp(esc(s), 'g'), '우리 학교');
  for (const full of own ? [own, ...names] : names) {
    const n = String(full || '').replace(/\(.*?\)|\s/g, '');
    if (n.length < 2) continue;
    const to = full === own ? '나' : '친구';
    // 받침이 있는 이름 뒤의 조사도 함께 고칩니다. ('서윤이랑' → '친구랑', '서윤은' → '친구는')
    const closed = (n.charCodeAt(n.length - 1) - 0xac00) % 28 > 0, JOSA = { 은: '는', 을: '를', 과: '와', 이: '가', 아: '야' };
    const swap = (_, tail = '') => to + (!closed ? tail : tail.length > 1 ? tail.slice(1) : JOSA[tail] || tail);
    const tails = closed ? '(이(?:가|는|를|와|랑|도|의|에게|한테)|[은을과이아](?=[\\s,.!?]|$))' : '((?:가|는|를|와|랑|도|의|에게|한테|야)(?=[\\s,.!?]|$))';
    out = out.replace(new RegExp(`${[...n].map(esc).join('\\s*')}${tails}?`, 'g'), swap);
    if (!/^[가-힣]{3}$/.test(n)) continue;
    // 성을 뺀 이름은 사람을 가리킬 때만 가립니다. ('하늘이랑'은 가리고 '하늘이 맑다'는 그대로)
    const short = closed ? '(이(?:가|는|를|와|랑|도|의|에게|한테)|아)(?=[\\s,.!?]|$)' : tails;
    out = out.replace(new RegExp(`${esc(n.slice(1))}${short}`, 'g'), swap).replace(new RegExp(`${esc(n.slice(1))}(?=\\s?(언니|선배|학생|친구))`, 'g'), to);
  }
  return out;
}
export function buildPrompt(event, answers, marks, names, own, Q, says) {
  const best = VALUES.map((c, i) => marks[i] >= 4 && `${c.ko}(${says[i]})`).filter(Boolean);
  const memo = Q.map((q, i) => answers[i] && `- ${q}\n  ${mask(answers[i], names, own)}`).filter(Boolean).join('\n');
  return `너는 중학생의 글쓰기를 돕는 다정한 국어 선생님이야. 아래 [활동 기록]만 근거로 학생이 직접 쓴 것 같은 짧은 에세이를 써 줘.

[규칙]
1. 기록에 없는 사실, 이름, 숫자, 대화를 지어내지 마. 기록이 짧으면 글도 짧게 써.
2. 학생의 표현과 느낌을 최대한 살려. 어려운 낱말이나 과장된 말은 쓰지 마.
3. '나'의 입장에서 '~했다', '~이다'로 끝나는 문장으로 써.
4. 400~700자, 3~4문단. 한 일, 기억에 남는 순간, 배운 것, 다음 도전이 자연스럽게 이어지게 해.
5. 첫 줄은 '제목: '으로 시작하는 20자 이내의 제목, 둘째 줄부터 본문만 써. 인사말, 설명, 굵은 글씨, # 기호는 쓰지 마.

[활동 기록]
${event?.title ? `- 행사: ${mask(event.title, [])}` : `- 스스로 한 활동`}
${memo}${best.length ? `\n- 스스로 잘했다고 느낀 점: ${best.join(', ')}` : ''}`;
}
// 붙여 넣은 글에서 제목을 나누고 마크다운 기호를 지웁니다.
export function parseEssay(raw) {
  let t = String(raw || '').replace(/\r/g, '').replace(/\*\*|__|`/g, '').replace(/^#+\s*/gm, '').trim(), title = '';
  const m = t.match(/^\s*제목\s*[::]\s*(.+)$/m);
  if (m && t.indexOf(m[0]) < 200) { title = m[1].replace(/^['"‘“<《]+|['"’”>》]+$/g, '').trim().slice(0, 60); t = t.slice(t.indexOf(m[0]) + m[0].length).trim(); }
  return { title, body: t.replace(/\n{2,}/g, '\n\n') };
}
async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {
    const area = h('textarea', { class: 'sr', value: text }); document.body.append(area); area.select();
    const ok = document.execCommand('copy'); area.remove(); return ok;
  }
}
async function paste() {
  try { const t = await navigator.clipboard.readText(); if (t.trim()) return t; } catch { /* 권한 없음 */ }
  return null;
}
// 요청문 상자 : 복사하고 제미나이 열기 → 받은 글 붙여 넣기
function geminiBox(getPrompt, onEssay, onOpen) {
  const promptBox = h('textarea', { rows: 8, readonly: true, 'aria-label': '제미나이 요청문' });
  const details = h('details', { ontoggle: () => { if (details.open) promptBox.value = getPrompt() || ''; } }, h('summary', {}, '요청문 미리 보기'), promptBox);
  const area = h('textarea', { rows: 5, placeholder: '여기를 길게 누르거나 Ctrl+V로 붙여 넣으세요.', 'aria-label': '제미나이가 써 준 글' });
  const use = h('button', { type: 'button', class: 'btn main', onclick: () => {
    if (area.value.replace(/\s/g, '').length < 30) { toast('제미나이가 써 준 글을 먼저 붙여 넣어 주세요.'); area.focus(); return; }
    onEssay(parseEssay(area.value)); area.value = ''; manual.hidden = true;
  } }, '이 글로 채우기');
  const manual = h('div', { class: 'manual', hidden: true }, area, use);
  return h('div', { class: 'gemini' },
    h('div', { class: 'gemini-steps' },
      h('div', {}, h('p', {}, h('b', {}, '하나.'), ' 요청문을 복사하고 제미나이에 붙여 넣어요.'), h('button', { type: 'button', class: 'btn main', onclick: () => {
        const text = getPrompt(); if (!text) return;
        window.open(GEMINI, '_blank', 'noopener');
        copy(text).then((ok) => { toast(ok ? '요청문을 복사했습니다. 제미나이 입력 칸에 붙여 넣어 주세요.' : '복사하지 못했습니다. 요청문 미리 보기에서 직접 복사해 주세요.'); });
        onOpen?.();
      } }, '복사하고 제미나이 열기')),
      h('div', {}, h('p', {}, h('b', {}, '둘.'), ' 제미나이가 써 준 글을 복사해 돌아와요.'), h('button', { type: 'button', class: 'btn', onclick: async () => {
        const t = await paste();
        if (t && !/^너는 중학생의 글쓰기를/.test(t.trim())) { onEssay(parseEssay(t)); return; }
        manual.hidden = false; area.focus(); if (t) toast('아직 요청문이 복사되어 있어요. 제미나이의 답을 복사해 주세요.');
      } }, '받은 글 붙여 넣기'))), manual, details);
}

// ---------- 이야기 쓰기 ----------
export async function writeStory(app, m, id, eventId) {
  const d = app.data;
  if (d.me.role !== 'student') { app.frame('', app.empty('이야기는 학생이 씁니다.')); return; }
  let p = { id: '', eventId: eventId || '', date: d.today, title: '', body: '', answers: ['', '', '', ''], marks: [0, 0, 0, 0], photos: [], status: 'draft', ai: false, book: true, only: false };
  if (id && id !== 'new') {
    app.frame('이야기', h('p', { class: 'empty', role: 'status' }, '불러오는 중입니다.'));
    const mark = location.hash;
    try { p = (await api('post', { id })).post; } catch (e) { app.frame('', app.empty(e.message, btn('다시 시도', app.redraw))); return; }
    if (location.hash !== mark) return;
    if (!p.mine || !p.story) { app.go(`#/p/${id}`); return; }
  }
  // 쓰던 글은 이 기기에도 저절로 보관합니다. 창이 꺼져도 이어 쓸 수 있고, 저장하거나 로그아웃하면 지웁니다
  const open = d.events.filter((e) => e.date <= d.today).reverse(), key = `story:${id && id !== 'new' ? id : 'new'}`, kept = session.draft(key), again = !!kept && (!eventId || kept.eventId === eventId);
  if (again) p = { ...p, ...kept, id: p.id || kept.id || '', status: p.status };
  else if (!p.id && !p.eventId) p.eventId = (open.find((e) => e.came && !d.stories.some((x) => x.mine && x.eventId === e.id)) || open.find((e) => !d.stories.some((x) => x.mine && x.eventId === e.id)) || { id: '' }).id;
  if (p.eventId && !open.some((e) => e.id === p.eventId)) open.push({ id: p.eventId, date: p.date, title: p.event || '고른 행사', guide: '' });
  const live = p.status === 'published' || p.status === 'wait', gem = d.features.gemini, eventOf = () => open.find((e) => e.id === p.eventId);
  let dirty = again, later = 0;
  const note = () => { clearTimeout(later); if (dirty) session.keepDraft(key, { id: p.id, eventId: p.eventId, date: p.date, title: p.title, body: p.body, answers: p.answers, marks: p.marks, photos: p.photos, ai: p.ai, book: p.book, only: p.only }); };
  const touch = () => { dirty = true; clearTimeout(later); later = setTimeout(note, 400); }, forget = () => { clearTimeout(later); dirty = false; session.keepDraft(key); };
  const area = (value, max, rows, set, extra) => h('textarea', { value, maxlength: max, rows, oninput: (e) => { set(e.target.value); touch(); }, ...extra });
  const box = (label, name, hint) => { const t = tick(label, name, p[name], hint); t.querySelector('input').addEventListener('change', (e) => { p[name] = e.target.checked; touch(); if (name === 'only') showBook(); }); return t; };

  // 1. 행사와 사진
  const guide = h('p', { class: 'hint' }), when = field('활동한 날', h('input', { type: 'date', value: p.date, max: d.today, onchange: (e) => { p.date = e.target.value; touch(); } })), showGuide = () => { guide.textContent = eventOf()?.guide || ''; when.hidden = !!p.eventId; };
  const picker = select('event', [...open.map((e) => [e.id, `${day(e.date)} ${e.title}`]), ['', '행사가 아닌 나의 활동']], p.eventId, { onchange: (e) => { p.eventId = e.target.value; showGuide(); touch(); } });
  showGuide();
  const photos = photoPicker(p.photos, 6, touch);
  // 2. 기록과 자기 점검
  const says = wordList(d.site, 'says'), Q = questions(d.site);
  const marks = h('div', { class: 'marks' }, VALUES.map((c, i) => h('fieldset', { class: `star-field v${c.key}` }, h('legend', {}, h('b', {}, c.ko), h('small', {}, says[i])), h('div', { class: 'star-pick' }, [5, 4, 3, 2, 1].map((v) => [h('input', { type: 'radio', name: `mark${i}`, id: `m${i}${v}`, value: String(v), checked: p.marks[i] === v, onchange: () => { p.marks[i] = v; touch(); } }), h('label', { for: `m${i}${v}` }, h('span', { class: 'sr' }, `${v}점`), star())])))));
  // 3. 에세이
  const names = () => [...new Set([...d.stories, ...d.posts].map((x) => x.author.name))].filter((n) => n !== d.me.name && n !== '관리자'), enough = () => p.answers.join('').replace(/\s/g, '').length >= 20;
  const title = h('input', { value: p.title, maxlength: 60, oninput: (e) => { p.title = e.target.value; touch(); } }), count = h('small', { class: 'hint', role: 'status' }), showCount = () => { count.textContent = `${p.body.replace(/\s/g, '').length}자(공백 제외)`; };
  const body = area(p.body, 4000, 14, (v) => { p.body = v; showCount(); }), ai = box('제미나이의 도움을 받았어요', 'ai', '글 아래에 짧게 표시됩니다.');
  showCount();
  const put = async (essay) => {
    if (p.body.trim() && !(await ask('지금 쓴 에세이를 바꿀까요?', '에세이 칸의 글이 새로 붙여 넣은 글로 바뀝니다. 2단계 기록은 그대로 남습니다.', '바꾸기'))) return;
    p.body = body.value = essay.body.slice(0, 4000); if (essay.title) p.title = title.value = essay.title;
    p.ai = ai.querySelector('input').checked = true; touch(); showCount(); body.focus(); toast('글을 넣었습니다. 내 경험과 맞는지 읽고 고쳐 주세요.');
  };
  const helper = gem === 'all' && geminiBox(() => { if (!enough()) { toast('2단계 질문에 조금 더 적으면 좋은 글이 나와요.'); return ''; } return buildPrompt(eventOf(), p.answers, p.marks, names(), d.me.name, Q, says); }, put, () => { if (!live) save('draft', true).catch(() => {}); });
  // 저장이 겹치면 같은 글이 두 편 생길 수 있어 한 번에 하나씩 차례로 저장합니다
  const error = errorLine(); let saving = Promise.resolve();
  function save(mode, quiet) { const next = saving.then(() => saveNow(mode, quiet)); saving = next.catch(() => {}); return next; }
  async function saveNow(mode, quiet) {
    if (photos.busy) throw new Error('사진을 올리고 있습니다. 잠시만 기다려 주세요.');
    dirty = false;
    try {
      const r = await api('story/save', { id: p.id || undefined, eventId: p.eventId, date: p.date, title: p.title, body: p.body, answers: p.answers, marks: p.marks, photos: p.photos, ai: p.ai, book: p.book && !p.only, only: p.only, mode });
      p.id = r.id; if (!quiet || mode !== 'draft') p.status = r.status;
      if (!dirty) forget();
      app.setHome(r.home); session.keepNote(`post:${r.id}`); session.keepNote('growth:');
      return r;
    } catch (e) { dirty = true; note(); throw e; }
  }
  const leaveTo = (hash) => { forget(); app.keepLeave(null); location.replace(hash); };
  const checked = tick('사실과 맞는지 확인했어요', 'sure', live, '내가 하지 않은 일이나 느끼지 않은 것이 들어 있으면 고쳐 주세요.'), book = box('연말 책에 이 글과 사진을 실어도 좋아요', 'book', '언제든 바꿀 수 있어요.'), showBook = () => { book.hidden = p.only || !canUse(d, 'book'); };
  showBook();
  const publish = btn(live ? '고친 내용 올리기' : '이야기 올리기', (b) => run(b, async () => {
    if (!p.title.trim()) throw new Error('제목을 적어 주세요.');
    if (!checked.querySelector('input').checked) throw new Error('에세이를 끝까지 읽고 ‘사실과 맞는지 확인했어요’에 표시해 주세요.');
    const r = await save('publish'); toast(r.status === 'wait' ? '올렸습니다. 선생님이 확인하면 모두에게 보입니다.' : live ? '고친 내용을 올렸습니다.' : '이야기를 올렸습니다.'); leaveTo(`#/p/${p.id}`);
  }, error), 'sun');
  const step = (n, name, ...c) => h('section', { class: 'step' }, h('h2', {}, h('i', {}, n), name), c);
  app.keepLeave(() => note());
  app.frame(live ? '이야기 고치기' : '이야기 쓰기', h('div', { class: 'sheet story-write' }, h('h1', {}, live ? '이야기 고치기' : '이야기 쓰기'),
    again && h('p', { class: 'note' }, '저장하지 않고 나간 글을 되살렸습니다. 이어서 쓰고 꼭 저장해 주세요.', btn('버리고 다시 열기', async () => { if (await ask('되살린 글을 버릴까요?', '이 기기에만 있던 내용이 사라집니다.', '버리기', true)) { forget(); app.keepLeave(null); writeStory(app, m, id, eventId); } }, 'text')),
    p.status === 'help' && h('p', { class: 'note' }, '선생님이 초안을 준비하고 있어요. 지금 고쳐서 임시 저장하면 부탁이 취소됩니다.'),
    p.helped && p.status === 'draft' && h('p', { class: 'note' }, h('b', {}, '초안이 도착했어요. '), '3단계의 글을 읽고 내 말로 고친 다음 올려 주세요.'),
    step('1', '행사와 사진', field('참여한 행사', picker), when, guide, photos.nodes, h('p', { class: 'hint' }, '친구 얼굴이 나온 사진은 올려도 되는지 친구에게 먼저 물어봐 주세요.')),
    step('2', '내 기록', h('p', { class: 'hint' }, '짧은 문장이나 낱말로 적어도 괜찮아요. 이 기록은 나와 연결된 보호자, 담당 선생님만 봅니다.'), Q.map((q, i) => field(q, area(p.answers[i], 800, 3, (v) => { p.answers[i] = v; }, { placeholder: QUESTION_HINTS[i] }))), marks),
    step('3', '에세이', helper && [h('p', { class: 'hint' }, '2단계 기록을 제미나이에게 보여 주고 초안을 받아 보세요. 이름과 학교 이름은 가려서 보내요. 처음부터 직접 써도 좋아요.'), helper],
      !live && gem !== 'off' && h('p', { class: 'ask-teacher' }, gem === 'all' ? '제미나이를 쓸 수 없나요? ' : '글로 다듬기 어려우면 선생님께 부탁할 수 있어요. ', btn('선생님께 초안 부탁하기', (b) => run(b, async () => { await save('help'); toast('선생님께 초안을 부탁했습니다.'); leaveTo(`#/m/${m.id}`); }, error), 'text')),
      field('제목', title), field('에세이', body), count, gem === 'all' && ai),
    h('section', { class: 'step last' }, checked, box('나만 보기', 'only', '나와 연결된 보호자, 성장기록 담당 선생님에게만 보입니다.'), book, error, h('div', { class: 'actions' }, !live && btn('임시 저장', (b) => run(b, async () => { await save('draft'); toast('임시 저장했습니다. 첫 화면에서 이어 쓸 수 있어요.'); }, error)), publish))));
}

// ---------- 초안 부탁(이야기 담당 선생님) ----------
export async function helpPage(app, m) {
  const box = h('div', {}, h('p', { class: 'empty', role: 'status' }, '불러오는 중입니다.')), site = app.data.site, Q = questions(site), says = wordList(site, 'says');
  app.frame('초안 부탁', h('div', { class: 'sheet' }, h('a', { class: 'back', href: `#/m/${m.id}` }, `‹ ${m.name}`), h('h1', {}, '초안 부탁'), h('p', { class: 'hint' }, '제미나이를 쓰기 어려운 학생이 부탁한 글입니다. 초안을 보내면 학생이 고쳐서 직접 올립니다.'), box));
  const r = await run(null, () => api('help/list')); if (!r) { fill(box, btn('다시 시도', app.redraw)); return; }
  const draw = (posts) => { if (app.data.todo) app.data.todo.help = posts.length; fill(box, posts.length ? posts.map(one) : app.empty('초안을 기다리는 글이 없습니다.')); };
  const one = (p) => {
    const error = errorLine(), title = h('input', { value: p.title, maxlength: 60 }), body = h('textarea', { rows: 10, maxlength: 4000 });
    return h('section', { class: 'step' }, h('h2', {}, p.author.name), h('p', { class: 'hint' }, [cohortName(p.author.cohort, app.data.year), p.event || '행사가 아닌 활동', day(p.date)].join(' · ')),
      p.photos.length > 0 && h('div', { class: 'strip' }, p.photos.map((x) => h('div', { class: 'shot' }, photoImg(x, '활동 사진')))), Q.map((q, i) => p.answers[i] && [h('h3', {}, q), h('p', { class: 'words' }, p.answers[i])]),
      geminiBox(() => buildPrompt({ title: p.event || '' }, p.answers, p.marks, r.names.filter((n) => n !== p.author.name), p.author.name, Q, says), (essay) => { title.value = essay.title || title.value; body.value = essay.body; body.focus(); }),
      field('제목', title), field('초안', body), error, h('div', { class: 'actions' }, btn('학생에게 보내기', (b) => run(b, async () => { draw((await api('help/fill', { id: p.id, title: title.value, body: body.value })).posts); toast('학생에게 초안을 보냈습니다.'); }, error), 'sun')));
  };
  draw(r.posts);
}
