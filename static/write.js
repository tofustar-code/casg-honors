// 글쓰기(학생)와 초안 부탁(교직원) : 제미나이 요청문을 만들어 복사하고, 받은 글을 붙여 넣습니다.
(() => {
  'use strict';
  const A = window.CASG, { $, h, star, api, run, toast } = A, app = A.app, GEMINI = 'https://gemini.google.com/app';
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  // 이름, 연락처, 학교 이름을 가려서 제미나이에 보냅니다.
  function mask(text, names, own) {
    let out = String(text || '');
    out = out.replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '(이메일)').replace(/01\d[\s.-]?\d{3,4}[\s.-]?\d{4}/g, '(전화번호)');
    for (const s of [...(A.cfg.SCHOOL_NAMES || [])].sort((a, b) => b.length - a.length)) out = out.replace(new RegExp(esc(s), 'g'), '우리 학교');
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
  function buildPrompt(event, answers, marks, names, own) {
    const best = A.CASG_ITEMS.filter((c, i) => marks[i] >= 4).map((c) => `${c.ko}(${c.say})`);
    const memo = A.QUESTIONS.map((q, i) => answers[i] && `- ${q.label}\n  ${mask(answers[i], names, own)}`).filter(Boolean).join('\n');
    return `너는 중학생의 글쓰기를 돕는 다정한 국어 선생님이야. 아래 [활동 기록]만 근거로 학생이 직접 쓴 것 같은 짧은 에세이를 써 줘.

[규칙]
1. 기록에 없는 사실, 이름, 숫자, 대화를 지어내지 마. 기록이 짧으면 글도 짧게 써.
2. 학생의 표현과 느낌을 최대한 살려. 어려운 낱말이나 과장된 말은 쓰지 마.
3. '나'의 입장에서 '~했다', '~이다'로 끝나는 문장으로 써.
4. 400~700자, 3~4문단. 한 일, 기억에 남는 순간, 배운 것, 다음 도전이 자연스럽게 이어지게 해.
5. 첫 줄은 '제목: '으로 시작하는 20자 이내의 제목, 둘째 줄부터 본문만 써. 인사말, 설명, 굵은 글씨, # 기호는 쓰지 마.

[활동 기록]
- 행사: ${mask(event.title, [])}
${memo}${best.length ? `\n- 스스로 잘했다고 느낀 점: ${best.join(', ')}` : ''}`;
  }
  // 붙여 넣은 글에서 제목을 나누고 마크다운 기호를 지웁니다.
  function parseEssay(raw) {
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
          const tab = A.DEMO ? null : window.open(GEMINI, '_blank', 'noopener');
          copy(text).then((ok) => { toast(ok ? '요청문을 복사했습니다. 제미나이 입력 칸에 붙여 넣어 주세요.' : '복사하지 못했습니다. 요청문 미리 보기에서 직접 복사해 주세요.'); if (A.DEMO) A.DEMO.gemini(text); });
          onOpen?.(tab);
        } }, '복사하고 제미나이 열기')),
        h('div', {}, h('p', {}, h('b', {}, '둘.'), ' 제미나이가 써 준 글을 복사해 돌아와요.'), h('button', { type: 'button', class: 'btn', onclick: async () => {
          const t = await paste();
          if (t && !/^너는 중학생의 글쓰기를/.test(t.trim())) { onEssay(parseEssay(t)); return; }
          manual.hidden = false; area.focus(); if (t) toast('아직 요청문이 복사되어 있어요. 제미나이의 답을 복사해 주세요.');
        } }, '받은 글 붙여 넣기'))), manual, details);
  }

  // ---------- 글쓰기 ----------
  async function write(id, eventId) {
    const d = app.data;
    if (d.me.role !== 'student') { app.go('#'); return; }
    let p = { id: '', eventId: eventId || '', title: '', body: '', answers: ['', '', '', ''], marks: [0, 0, 0, 0], photos: [], status: 'draft', ai: false, book: true };
    if (id && id !== 'new') {
      app.frame('write', app.loading());
      p = (await api('post', { id })).post;
      if (!p.mine) { app.go(`#post/${id}`); return; }
    }
    const open = d.events.filter((e) => e.date <= d.today).reverse();
    if (!open.length) { app.frame('write', h('h1', {}, '이야기 쓰기'), h('p', { class: 'empty' }, `아직 열린 행사가 없습니다.${d.events[0] ? ` 첫 행사는 ${A.day(d.events[0].date)} ${d.events[0].title}입니다.` : ''}`)); return; }
    if (!p.eventId || !open.some((e) => e.id === p.eventId)) p.eventId = (open.find((e) => !d.posts.some((x) => x.userId === d.me.id && x.eventId === e.id)) || open[0]).id;
    const live = p.status === 'published';
    let dirty = false, uploading = 0;
    const touch = () => { dirty = true; };
    const area = (value, max, rows, set, extra) => h('textarea', { value, maxlength: max, rows, oninput: (e) => { set(e.target.value); touch(); }, ...extra });

    // 1. 행사와 사진
    const guide = h('p', { class: 'hint' }), showGuide = () => { guide.textContent = app.eventOf(p.eventId)?.guide || ''; };
    const picker = h('select', { onchange: (e) => { p.eventId = e.target.value; showGuide(); touch(); } }, open.map((e) => h('option', { value: e.id, selected: e.id === p.eventId }, `${A.day(e.date)} ${e.title}`)));
    showGuide();
    const strip = h('div', { class: 'strip' }), file = h('input', { type: 'file', accept: 'image/*', multiple: true, class: 'sr', id: 'files', onchange: addFiles });
    function drawPhotos() {
      strip.replaceChildren(...p.photos.map((x, i) => h('div', { class: 'shot' }, A.photoImg(x, `사진 ${i + 1}`), i === 0 && h('span', { class: 'tag gold' }, '대표 사진'),
        h('div', { class: 'shot-tools' }, i > 0 && h('button', { type: 'button', class: 'btn small', onclick: () => { p.photos.splice(i, 1); p.photos.unshift(x); touch(); drawPhotos(); } }, '대표로'), h('button', { type: 'button', class: 'btn small', onclick: () => { p.photos.splice(i, 1); touch(); drawPhotos(); } }, '빼기')))),
      ...Array.from({ length: uploading }, () => h('div', { class: 'shot wait', role: 'status' }, '올리는 중')),
      p.photos.length + uploading < 4 ? h('label', { class: 'shot add', for: 'files' }, star(), h('span', {}, '사진 넣기'), h('small', {}, `${p.photos.length} / 4장`)) : '');
    }
    async function addFiles() {
      const list = [...file.files].slice(0, 4 - p.photos.length - uploading);
      if (file.files.length > list.length) toast('사진은 4장까지 넣을 수 있습니다.');
      file.value = '';
      uploading += list.length; drawPhotos();
      for (const f of list) {
        try { const s = await A.shrink(f), r = await api('photo/add', s); A.keepPhoto(r.id, s.data, s.thumb); p.photos.push(r.id); touch(); } catch (e) { toast(e.message); }
        uploading--; drawPhotos();
      }
    }
    drawPhotos();

    // 2. 기록
    const mark = (c, i) => h('fieldset', { class: 'mark' }, h('legend', {}, h('strong', {}, c.ko), h('small', {}, c.say)),
      h('div', { class: 'mark-stars' }, [5, 4, 3, 2, 1].map((v) => [h('input', { type: 'radio', name: `mark${i}`, id: `m${i}${v}`, value: v, checked: p.marks[i] === v, onchange: () => { p.marks[i] = v; touch(); } }), h('label', { for: `m${i}${v}` }, h('span', { class: 'sr' }, `${v}점`), star())])));

    // 3. 에세이
    const names = () => [...new Set(d.posts.map((x) => x.author.name))].filter((n) => n !== d.me.name);
    const enough = () => p.answers.join('').replace(/\s/g, '').length >= 20;
    const title = h('input', { value: p.title, maxlength: 60, oninput: (e) => { p.title = e.target.value; touch(); } });
    const count = h('small', { class: 'hint' }), showCount = () => { count.textContent = `${p.body.replace(/\s/g, '').length}자(공백 제외)`; };
    const body = area(p.body, 4000, 14, (v) => { p.body = v; showCount(); });
    showCount();
    const ai = h('input', { type: 'checkbox', checked: p.ai, onchange: (e) => { p.ai = e.target.checked; touch(); } });
    const fill = async (essay) => {
      if (p.body.trim() && !(await A.ask('지금 쓴 에세이를 바꿀까요?', '에세이 칸의 글이 새로 붙여 넣은 글로 바뀝니다. 2단계 기록은 그대로 남습니다.', '바꾸기'))) return;
      p.body = body.value = essay.body.slice(0, 4000); if (essay.title) p.title = title.value = essay.title;
      p.ai = ai.checked = true; touch(); showCount(); body.focus(); toast('글을 넣었습니다. 내 경험과 맞는지 읽고 고쳐 주세요.');
    };
    const gem = geminiBox(() => { if (!enough()) { toast('2단계 질문에 조금 더 적으면 좋은 글이 나와요.'); return ''; } return buildPrompt(app.eventOf(p.eventId), p.answers, p.marks, names(), d.me.name); }, fill, () => { if (!live) save('draft', true).catch(() => {}); });

    // 저장
    const error = A.errorLine();
    // 저장이 겹치면 같은 글이 두 편 생길 수 있어 한 번에 하나씩 차례로 저장합니다.
    let saving = Promise.resolve();
    function save(mode, quiet) { const next = saving.then(() => saveNow(mode, quiet)); saving = next.catch(() => {}); return next; }
    async function saveNow(mode, quiet) {
      if (uploading) throw new Error('사진을 올리고 있습니다. 잠시만 기다려 주세요.');
      dirty = false;
      try {
        const r = await api('save', { id: p.id || undefined, eventId: p.eventId, title: p.title, body: p.body, answers: p.answers, marks: p.marks, photos: p.photos, ai: p.ai, book: p.book, mode });
        p.id = r.id; if (!quiet || mode !== 'draft') p.status = r.status;
        if (quiet) { app.refresh().catch(() => {}); return; }
      } catch (e) { dirty = true; throw e; }
      await app.refresh();
    }
    const checked = h('input', { type: 'checkbox', checked: live });
    const publish = h('button', { type: 'button', class: 'btn gold', onclick: (e) => run(e.currentTarget, async () => {
      if (!p.title.trim()) throw new Error('제목을 적어 주세요.');
      if (!checked.checked) throw new Error('에세이를 끝까지 읽고 ‘사실과 맞는지 확인했어요’에 표시해 주세요.');
      await save('publish'); toast(live ? '고친 내용을 올렸습니다.' : '이야기를 올렸습니다.'); app.go(`#post/${p.id}`);
    }, error) }, live ? '고친 내용 올리기' : '이야기 올리기');

    app.frame('write', h('div', { class: 'write' }, h('h1', {}, live ? '이야기 고치기' : '이야기 쓰기'),
      p.status === 'help' && h('p', { class: 'notice' }, h('strong', {}, '초안을 기다리는 중'), h('span', {}, '선생님이 초안을 준비하고 있어요. 지금 고쳐서 임시 저장하면 부탁이 취소됩니다.')),
      p.helped && h('p', { class: 'notice' }, h('strong', {}, '초안이 도착했어요'), h('span', {}, '3단계의 글을 읽고 내 말로 고친 다음 올려 주세요.')),
      h('section', { class: 'step' }, h('h2', {}, h('i', {}, '1'), '행사와 사진'), h('label', { class: 'field' }, h('span', {}, '참여한 행사'), picker), guide, strip, file, h('p', { class: 'hint' }, '친구 얼굴이 나온 사진은 올려도 되는지 친구에게 먼저 물어봐 주세요.')),
      h('section', { class: 'step' }, h('h2', {}, h('i', {}, '2'), '내 기록'), h('p', { class: 'hint' }, '짧은 문장이나 낱말로 적어도 괜찮아요.'),
        A.QUESTIONS.map((q, i) => h('label', { class: 'field' }, h('span', {}, q.label), area(p.answers[i], 800, 3, (v) => { p.answers[i] = v; }, { placeholder: q.hint }))), h('div', { class: 'marks' }, A.CASG_ITEMS.map(mark))),
      h('section', { class: 'step' }, h('h2', {}, h('i', {}, '3'), '에세이'), h('p', { class: 'hint' }, '2단계 기록을 제미나이에게 보여 주고 초안을 받아 보세요. 이름과 학교 이름은 가려서 보내요. 처음부터 직접 써도 좋아요.'), gem,
        !live && h('p', { class: 'ask-teacher' }, '제미나이를 쓸 수 없나요? ', h('button', { type: 'button', class: 'text-btn', onclick: (e) => run(e.currentTarget, async () => { await save('help'); toast('선생님께 초안을 부탁했습니다.'); app.go('#'); }, error) }, '선생님께 초안 부탁하기')),
        h('label', { class: 'field' }, h('span', {}, '제목'), title), h('label', { class: 'field' }, h('span', {}, '에세이'), body), count,
        h('label', { class: 'check' }, ai, h('span', {}, '제미나이의 도움을 받았어요', h('small', {}, '글 아래에 짧게 표시됩니다.')))),
      h('section', { class: 'step last' },
        h('label', { class: 'check' }, checked, h('span', {}, '사실과 맞는지 확인했어요', h('small', {}, '내가 하지 않은 일이나 느끼지 않은 것이 들어 있으면 고쳐 주세요.'))),
        h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: p.book, onchange: (e) => { p.book = e.target.checked; touch(); } }), h('span', {}, '연말 책에 이 글과 사진을 실어도 좋아요', h('small', {}, '언제든 바꿀 수 있어요.'))),
        error, h('div', { class: 'actions' }, !live && h('button', { type: 'button', class: 'btn', onclick: (e) => run(e.currentTarget, async () => { await save('draft'); toast('임시 저장했습니다. 첫 화면의 ‘쓰던 글’에서 이어 쓸 수 있어요.'); }, error) }, '임시 저장'), publish))));

    // 저장하지 않고 나갈 때 한 번 묻습니다.
    const here = location.hash;
    app.leaving = () => {
      if (!dirty || location.hash === here) { if (location.hash !== here) app.leaving = () => true; return true; }
      const to = location.hash; history.replaceState(null, '', here);
      A.ask('저장하지 않고 나갈까요?', '쓰던 내용이 사라집니다. 이어 쓰려면 취소하고 임시 저장을 눌러 주세요.', '나가기', true).then((ok) => { if (ok) { dirty = false; app.leaving = () => true; app.go(to || '#'); if (!to) { history.replaceState(null, '', location.pathname + location.search); app.route(); } } });
      return false;
    };
    onbeforeunload = (e) => { if (dirty && $('.write')) e.preventDefault(); };
  }

  // ---------- 초안 부탁(교직원) ----------
  async function help() {
    if (app.data.me.role !== 'staff') { app.go('#'); return; }
    app.frame('help', app.loading());
    const names = app.data.students.map((s) => s.name), wrap = h('div', {});
    const draw = (posts) => {
      app.data.waiting = posts.length;
      wrap.replaceChildren(...(posts.length ? posts.map(one) : [h('p', { class: 'empty' }, '초안을 기다리는 글이 없습니다.')]));
    };
    const one = (p) => {
      const event = app.eventOf(p.eventId), error = A.errorLine(), title = h('input', { value: p.title, maxlength: 60 }), body = h('textarea', { rows: 10, maxlength: 4000 });
      return h('section', { class: 'step' }, h('h2', {}, `${p.author.name}`), h('p', { class: 'hint' }, `${A.cohortName(p.author.cohort)} · ${event?.title || ''}`),
        p.photos.length > 0 && h('div', { class: 'strip' }, p.photos.map((x) => h('div', { class: 'shot' }, A.photoImg(x, '활동 사진')))),
        h('dl', { class: 'answers' }, A.QUESTIONS.map((q, i) => p.answers[i] && [h('dt', {}, q.label), h('dd', {}, p.answers[i])])),
        geminiBox(() => buildPrompt(event || { title: '' }, p.answers, p.marks, names.filter((n) => n !== p.author.name), p.author.name), (essay) => { title.value = essay.title || title.value; body.value = essay.body; body.focus(); }),
        h('label', { class: 'field' }, h('span', {}, '제목'), title), h('label', { class: 'field' }, h('span', {}, '초안'), body), error,
        h('div', { class: 'actions' }, h('button', { type: 'button', class: 'btn gold', onclick: (e) => run(e.currentTarget, async () => { draw((await api('help/fill', { id: p.id, title: title.value, body: body.value })).posts); toast('학생에게 초안을 보냈습니다.'); }, error) }, '학생에게 보내기')));
    };
    draw((await api('help/list')).posts);
    app.frame('help', h('h1', {}, '초안 부탁'), h('p', { class: 'hint' }, '제미나이를 쓰기 어려운 학생이 부탁한 글입니다. 초안을 보내면 학생이 고쳐서 직접 올립니다.'), wrap);
  }
  A.write = { mask, buildPrompt, parseEssay };
  Object.assign(app.views, { write, help });
})();
