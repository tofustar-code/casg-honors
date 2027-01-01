// 가입, 로그인, 공지사항, 이야기, 성장 기록, 활동 기록
(() => {
  'use strict';
  const A = window.CASG, { $, h, svg, star, session, api, run, toast } = A;
  const CASG = [
    { key: 'C', en: 'Curiosity', ko: '호기심', say: '질문하고 탐구했다' },
    { key: 'A', en: 'Ambition', ko: '도전', say: '새로운 일에 도전했다' },
    { key: 'S', en: 'Self-leadership', ko: '자기주도', say: '스스로 참여하고 책임을 다했다' },
    { key: 'G', en: 'Growth', ko: '성장', say: '어제보다 성장했다' },
  ];
  const QUESTIONS = [
    { label: '무엇을 했나요?', hint: '언제, 어디에서, 누구와 무엇을 했는지 적어요.' },
    { label: '가장 기억에 남는 순간은 언제였나요?', hint: '그때 본 것, 들은 말, 내 마음을 떠올려 보세요.' },
    { label: '새로 알게 되거나 배운 것은 무엇인가요?', hint: '전에는 몰랐는데 이제 알게 된 것을 적어요.' },
    { label: '다음에 해 보고 싶은 것은 무엇인가요?', hint: '작은 실천 한 가지여도 좋아요.' },
  ];
  const LIKES = ['멋져요', '공감해요', '응원해요', '배웠어요'];
  const root = $('#app');
  let data = null; // 서버에서 받은 마지막 목록
  const filter = { cohort: '', event: '', who: '' };
  A.CASG_ITEMS = CASG; A.QUESTIONS = QUESTIONS;
  A.app = {
    get data() { return data; }, refresh, go, eventOf: (id) => data.events.find((e) => e.id === id),
    views: { '': stories, post: readPost, growth, notice, activity },
  };
  const eventOf = A.app.eventOf, w = (key) => A.word(data?.site, key), hid = (key) => !!data?.site?.hide?.includes(key); // w: 관리자가 바꾼 글, hid: 감춘 부분
  function go(hash) { if (location.hash === hash) route(); else location.hash = hash; }

  // ---------- 틀 ----------
  let hero = null, staying = false; // hero: 첫 화면에만 넣는 첫머리, staying: 새 내용으로 바꿀 때 보던 자리를 지킵니다
  function frame(view, ...content) {
    const me = data.me, item = (hash, name, extra) => h('a', { href: `#${hash}`, 'aria-current': view === hash ? 'page' : null }, name, extra);
    root.className = '';
    root.replaceChildren(
      h('header', { class: 'top' }, h('div', { class: 'top-in' },
        h('a', { class: 'logo', href: '#' }, h('img', { src: A.pic('logo.webp'), alt: '서여 아너스 CASG HONORS', width: 94, height: 48 })),
        h('nav', { 'aria-label': '주 메뉴' }, item('', '첫 화면'), !hid('notice') && item('notice', w('notice')), !hid('activity') && item('activity', w('activity')), me.role === 'student' && item('write', '글쓰기'), item('growth', w('growth')), me.role !== 'staff' && !hid('book') && item('book', '성장책'),
          me.role === 'staff' && item('help', '초안 부탁', data.waiting ? h('b', { class: 'count' }, data.waiting) : null)),
        h('button', { type: 'button', class: 'account', 'aria-label': `${me.name}, 내 계정`, onclick: account }, me.name))),
      view === '' && hero || '',
      h('main', { class: 'wrap', id: 'main' }, content),
      h('footer', { class: 'foot' }, h('div', { class: 'foot-in' }, h('span', {}, w('foot')), h('a', { href: 'admin.html' }, '관리자'))));
    hero = null;
    $('.top nav [aria-current]')?.scrollIntoView?.({ block: 'nearest', inline: 'center' });
    if (!staying) scrollTo(0, 0);
  }
  A.app.frame = frame;
  const loading = () => h('p', { class: 'empty', role: 'status' }, '불러오는 중입니다.');
  A.app.loading = loading;

  function account() {
    const me = data.me, error = A.errorLine(), ok = h('button', { class: 'btn main' }, '핀번호 바꾸기');
    const form = h('form', { onsubmit: (e) => {
      e.preventDefault();
      const f = new FormData(form);
      run(ok, async () => {
        if (f.get('newPin') !== f.get('again')) throw new Error('새 핀번호가 서로 다릅니다.');
        await api('pin', { pin: f.get('pin'), newPin: f.get('newPin') });
        d.close(); toast('핀번호를 바꿨습니다. 다른 기기에서는 다시 로그인해야 합니다.');
      }, error);
    } }, A.pinField('지금 쓰는 핀번호', 'pin', 'current-password'), A.pinField('새 핀번호(숫자 4자리)', 'newPin', 'new-password'), A.pinField('새 핀번호 다시 입력', 'again', 'new-password'), error,
    h('div', { class: 'actions' }, h('button', { type: 'button', class: 'btn left', onclick: (e) => run(e.currentTarget, async () => { try { await api('logout'); } finally { d.close(); out(); } }) }, '로그아웃'),
      h('button', { type: 'button', class: 'btn', onclick: () => d.close() }, '닫기'), ok), window.appInstall?.('btn wide'));
    const d = A.dialog(A.byline(me), h('p', { class: 'hint' }, [A.ROLE[me.role], me.cohort && A.cohortName(me.cohort), me.role === 'parent' && (me.childId ? `자녀 ${me.child} 학생과 연결됨` : `자녀 ${me.child} 학생이 가입하면 연결됩니다`)].filter(Boolean).join(' · ')), form);
  }
  function out(message) { session.clear(); data = null; gate(message); }
  addEventListener('casg:out', (e) => { if (data) out(e.detail); });

  // ---------- 로그인과 가입 ----------
  function rolePicker(value, onchange) {
    return h('fieldset', { class: 'roles' }, h('legend', {}, '나는'), Object.entries(A.ROLE).map(([k, name]) => h('label', {}, h('input', { type: 'radio', name: 'role', value: k, checked: k === value, required: true, onchange: () => onchange?.(k) }), h('span', {}, name))));
  }
  let asked = false;
  function gate(message, mode = 'login') {
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    const error = A.errorLine(), box = h('div', { class: 'gate-box' });
    if (message) { error.textContent = message; error.hidden = false; }
    const tab = (m, name) => h('button', { type: 'button', 'aria-pressed': String(mode === m), onclick: () => gate('', m) }, name);
    const name = h('label', { class: 'field' }, h('span', {}, '이름'), h('input', { name: 'name', maxlength: 20, autocomplete: 'username', required: true }));
    const form = mode === 'login' ? loginForm() : joinForm();
    function loginForm() {
      const ok = h('button', { class: 'btn main wide' }, '들어가기');
      const f = h('form', { onsubmit: (e) => {
        e.preventDefault();
        const v = Object.fromEntries(new FormData(f)), keep = v.remember === 'on';
        run(ok, async () => { const r = await api('login', { ...v, remember: keep }); session.save(r.token, keep); take(r.home); route(); }, error);
      } }, rolePicker('student'), name, A.pinField('핀번호(숫자 4자리)', 'pin', 'current-password'),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'remember' }), h('span', {}, '이 기기에서 자동 로그인', h('small', {}, '함께 쓰는 컴퓨터나 태블릿에서는 선택하지 마세요.'))), error, ok);
      return f;
    }
    function joinForm() {
      const now = new Date(), y = now.getMonth() >= 2 ? now.getFullYear() : now.getFullYear() - 1, ok = h('button', { class: 'btn main wide' }, '가입 신청하기');
      const cohort = h('label', { class: 'field' }, h('span', {}, '입학연도'), h('select', { name: 'cohort', required: true }, h('option', { value: '' }, '골라 주세요'), Array.from({ length: 8 }, (_, i) => y + 1 - i).map((v) => h('option', { value: v }, `${v}년 입학`))));
      const child = h('label', { class: 'field' }, h('span', {}, '자녀 이름'), h('input', { name: 'child', maxlength: 20, autocomplete: 'off' }));
      const show = (role) => {
        cohort.hidden = role === 'staff'; $('select', cohort).required = role !== 'staff';
        child.hidden = role !== 'parent'; $('input', child).required = role === 'parent';
        $('span', cohort).textContent = role === 'parent' ? '자녀의 입학연도' : '중학교 입학연도';
      };
      const f = h('form', { onsubmit: (e) => {
        e.preventDefault();
        const v = Object.fromEntries(new FormData(f));
        run(ok, async () => {
          if (v.pin !== v.again) throw new Error('핀번호가 서로 다릅니다.');
          await api('join', { ...v, again: undefined, cohort: +v.cohort || 0, consent: v.consent === 'on' });
          box.replaceChildren(logo(), h('h1', {}, '가입 신청을 받았습니다'), h('p', {}, '담당 선생님이 확인하면 이름과 핀번호로 들어올 수 있습니다.'), h('button', { type: 'button', class: 'btn main wide', onclick: () => gate() }, '로그인 화면으로'));
        }, error);
      } }, rolePicker('student', show), name, child, cohort, A.pinField('핀번호(숫자 4자리)', 'pin', 'new-password'), A.pinField('핀번호 다시 입력', 'again', 'new-password'),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'consent', required: true }), h('span', {}, '개인정보 수집과 이용에 동의합니다.')),
      h('details', {}, h('summary', {}, '개인정보 안내 보기'), h('p', {}, '모으는 정보: 이름, 구분, 입학연도, 자녀 이름(보호자), 글, 사진, 댓글, 접속 기록. 쓰는 곳: 서여 아너스 회원 확인, 활동 기록 공유, 성장책 만들기. 보관: 학교 담당자의 구글 계정(구글 LLC의 해외 서버)에 비공개로 보관하고, 학년도가 끝나는 2월 말이나 탈퇴할 때 지웁니다. 다음 학년도에도 활동하기로 다시 동의하면 이어서 보관합니다. 동의하지 않을 수 있으며 이때는 가입할 수 없습니다.'), h('p', {}, '만 14세가 되지 않은 학생은 보호자의 동의가 필요합니다. 학교에 동의서를 먼저 내 주세요.')), error, ok);
      show('student');
      return f;
    }
    const logo = () => h('img', { class: 'gate-logo', src: A.pic('logo.webp'), alt: 'CASG HONORS 서여 아너스', width: 240, height: 122 });
    const slogan = h('p', { class: 'slogan' }), values = h('p', { class: 'values' }), say = (s) => { slogan.textContent = A.word(s, 'slogan'); values.textContent = A.word(s, 'values'); };
    say(A.front.get());
    // 관리자가 바꾼 표어가 있는지 한 번만 묻습니다. 예전 서버이거나 연결이 안 되면 그대로 둡니다.
    if (!asked) { asked = true; api('front').then((s) => { A.front.set(s); document.querySelectorAll('.slogan, .values').forEach((p) => { p.textContent = A.word(s, p.className); }); }, () => {}); }
    box.append(logo(), slogan, values, h('div', { class: 'gate-tabs' }, tab('login', '로그인'), tab('join', '처음이에요')), form, A.DEMO?.gate?.((v) => { $(`input[value=${v.role}]`, form).checked = true; form.elements.name.value = v.name; form.elements.pin.value = v.pin; }) || '', (mode === 'login' && window.appInstall?.('btn wide install')) || '');
    root.className = 'gate';
    root.replaceChildren(h('main', { id: 'main' }, box), h('a', { class: 'admin-link', href: 'admin.html' }, '관리자'));
    document.title = '서여 아너스';
  }

  // ---------- 이야기 목록 ----------
  function card(p) {
    const e = eventOf(p.eventId);
    return h('a', { class: 'card', href: `#post/${p.id}` },
      h('div', { class: p.photo ? 'card-photo' : 'card-photo none' }, p.photo ? A.photoImg(p.photo) : star()),
      h('div', { class: 'card-text' }, h('small', { class: 'event' }, e?.title), h('h3', {}, p.title), h('p', {}, p.excerpt),
        h('div', { class: 'card-foot' }, h('span', {}, p.author.name, p.author.cohort ? ` · ${A.cohortName(p.author.cohort)}` : ''), h('span', {}, `공감 ${p.likes}`), h('span', {}, `댓글 ${p.comments}`)),
        p.hidden && h('span', { class: 'tag warn' }, '숨긴 글')));
  }
  function stories() {
    const me = data.me, live = data.posts.filter((p) => p.status === 'published'), mine = data.posts.filter((p) => p.userId === me.id);
    const cohorts = [...new Set(live.map((p) => p.author.cohort).filter(Boolean))].sort((a, b) => b - a);
    const list = h('div', { class: 'cards' }), none = h('p', { class: 'empty' }), more = h('button', { type: 'button', class: 'btn more' }, '이야기 더 보기');
    let shown = 12;
    const draw = () => {
      const got = live.filter((p) => (!filter.cohort || p.author.cohort === +filter.cohort) && (!filter.event || p.eventId === filter.event) && (!filter.who || p.userId === filter.who));
      list.replaceChildren(...got.slice(0, shown).map(card));
      none.hidden = got.length > 0; more.hidden = got.length <= shown;
      none.textContent = live.length ? '조건에 맞는 이야기가 없습니다.' : '아직 올라온 이야기가 없습니다. 행사에 다녀온 학생의 첫 글을 기다리고 있어요.';
    };
    more.onclick = () => { shown += 12; draw(); };
    const pick = (key, label, options) => h('label', {}, h('span', { class: 'sr' }, label), h('select', { onchange: (e) => { filter[key] = e.target.value; shown = 12; draw(); } }, options.map(([v, n]) => h('option', { value: v, selected: String(filter[key]) === String(v) }, n))));
    const usedEvents = data.events.filter((e) => live.some((p) => p.eventId === e.id)).reverse();
    const whose = me.role === 'student' ? [['', '모두의 이야기'], [me.id, '내 이야기']] : me.role === 'parent' && me.childId ? [['', '모두의 이야기'], [me.childId, `${me.child}의 이야기`]] : null;
    hero = top(me, mine);
    frame('', welcome(me, mine),
      h('section', { id: 'stories' }, h('div', { class: 'list-head' }, h('h2', {}, w('stories')), h('div', { class: 'picks' },
        whose && pick('who', '누구의 이야기', whose), pick('cohort', '기수(입학연도)', [['', '모든 기수'], ...cohorts.map((c) => [c, A.cohortName(c)])]), pick('event', '행사', [['', '모든 행사'], ...usedEvents.map((e) => [e.id, e.title])]))), list, none, more));
    draw();
  }
  // 첫머리: 인사와 할 일, 올해의 별길. 별 하나가 행사 하나이고, 이야기를 쓴 행사는 금빛으로 찹니다.
  function top(me, mine) {
    const past = data.events.filter((e) => e.date <= data.today && !mine.some((p) => p.eventId === e.id) && A.schoolYear(e.date) === data.year).reverse();
    let title = `${A.byline(me)}, ${w('welcome')}`, action = null;
    if (me.role === 'student') {
      title = past.length ? `${me.name}님, ‘${past[0].title}’에서 ${w('ask')}` : `${me.name}님, ${w('calm')}`;
      action = past.length ? h('a', { class: 'btn gold', href: `#write/new/${past[0].id}` }, '이야기 쓰기') : h('a', { class: 'btn gold', href: '#growth' }, `나의 ${w('growth')} 보기`);
    } else if (me.role === 'parent') action = h('a', { class: 'btn gold', href: '#growth' }, me.childId ? `${me.child}의 ${w('growth')} 보기` : `${w('growth')} 보기`);
    else if (data.waiting) action = h('a', { class: 'btn gold', href: '#help' }, `초안을 기다리는 글 ${data.waiting}편`);
    return h('section', { class: 'hero' }, h('div', { class: 'hero-in' }, h('h1', {}, title), w('intro') && h('p', { class: 'intro' }, w('intro')), action, !hid('trail') && trail(me)));
  }
  function trail(me) {
    const list = data.events.filter((e) => A.schoolYear(e.date) === data.year).sort((a, b) => a.date.localeCompare(b.date)), n = list.length;
    if (!n) return null;
    const whose = me.role === 'student' ? me.id : me.role === 'parent' ? me.childId : '';
    const wrote = (e) => data.posts.some((p) => p.status === 'published' && p.eventId === e.id && (!whose || p.userId === whose)), next = list.find((e) => e.date >= data.today);
    // 로고의 곡선처럼 오른쪽으로 갈수록 높아집니다.
    const at = (i) => { const t = (i + .5) / n; return 100 - 86 * Math.sin(t * Math.PI / 2); };
    const line = svg('svg', { class: 'trail-line', viewBox: '0 0 100 100', preserveAspectRatio: 'none', 'aria-hidden': 'true' }, svg('path', { d: 'M0 100' + Array.from({ length: 41 }, (_, i) => `L${i * 2.5} ${(100 - 86 * Math.sin(i / 40 * Math.PI / 2)).toFixed(2)}`).join('') }));
    const done = list.filter(wrote).length, held = list.filter((e) => e.date <= data.today).length;
    return h('div', { class: 'trail' }, h('p', { class: 'trail-note' }, `${data.year}학년도 행사 ${n}개 가운데 ${held}개를 열었고, ${whose === me.id ? '나는 ' : ''}${done}개의 이야기를 남겼습니다.`.replace('개의 이야기', me.role === 'staff' ? '개 행사의 이야기' : '개의 이야기')),
      h('div', { class: 'trail-sky' }, line, h('ol', {}, list.map((e, i) => {
        const ok = wrote(e), open = e.date <= data.today, say = `${A.day(e.date)} ${e.title}, ${ok ? '이야기 있음' : open ? '아직 이야기 없음' : '열릴 행사'}`;
        const li = h('li', { class: ok ? 'on' : open ? 'open' : '' }, ok || open ? h('button', { type: 'button', title: say, 'aria-label': say, onclick: () => pickEvent(e, ok) }, star()) : h('span', { class: 'dot', role: 'img', title: say, 'aria-label': say }, star()),
          e === next && h('span', { class: i / n < .5 ? 'trail-next' : 'trail-next left' }, h('b', {}, dday(e)), e.title));
        li.style.top = `${at(i)}%`; li.style.left = `${((i + .5) / n) * 100}%`;
        return li;
      }))));
  }
  const dday = (e) => { const n = Math.round((Date.parse(e.date) - Date.parse(data.today)) / 864e5); return n ? `D-${n}` : '오늘'; };
  function pickEvent(e, ok) {
    if (!ok && data.me.role === 'student') { go(`#write/new/${e.id}`); return; }
    if (!data.posts.some((p) => p.status === 'published' && p.eventId === e.id)) { toast('이 행사에는 아직 이야기가 없습니다.'); return; }
    filter.event = e.id; filter.who = ''; filter.cohort = '';
    staying = true; stories(); staying = false;
    $('#stories').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  function welcome(me, mine) {
    const next = data.events.find((e) => e.date >= data.today), unfinished = mine.filter((p) => p.status !== 'published');
    const row = (name, ...items) => h('section', {}, h('h2', {}, name), h('ul', {}, items.flat().filter(Boolean).map((x) => h('li', {}, x))));
    const acts = (hid('activity') ? [] : data.activities || []).slice(0, 4);
    return [
      h('div', { class: 'boards' },
        unfinished.length > 0 && row('쓰던 글', unfinished.map((p) => h('a', { href: `#write/${p.id}` }, h('span', {}, p.title || eventOf(p.eventId)?.title || '제목 없는 글'), h('small', { class: p.helped ? 'tag gold' : 'tag' }, p.status === 'help' ? '선생님이 초안을 준비하고 있어요' : p.helped ? '선생님의 초안이 도착했어요' : '임시 저장')))),
        data.notice && row('알림', h('span', { class: 'pre' }, data.notice)),
        next && row('다음 행사', h('span', { class: 'line' }, h('span', {}, next.title), h('small', {}, `${A.day(next.date)} ${next.place} · ${dday(next)}`))),
        !hid('notice') && data.notices?.length > 0 && row(w('notice'), data.notices.slice(0, 3).map((n) => h('a', { href: `#notice/${n.id}` }, h('span', {}, n.title, fresh(n.at) && h('span', { class: 'tag gold' }, 'new')), h('small', {}, A.dayMs(n.at)))))),
      acts.length > 0 && h('section', { class: 'recent' }, h('div', { class: 'list-head' }, h('h2', {}, w('activity')), h('a', { class: 'text-btn', href: '#activity' }, '모두 보기')), h('div', { class: 'tiles' }, acts.map(tile))),
    ];
  }
  const fresh = (at) => Date.now() - at < 7 * 86400000;
  const tile = (n) => h('a', { class: 'tile', href: `#activity/${n.id}` }, h('div', { class: n.photo ? 'card-photo' : 'card-photo none' }, n.photo ? A.photoImg(n.photo) : star(), n.photos > 1 && h('span', { class: 'tag shots-count' }, `사진 ${n.photos}장`)),
    h('h3', {}, n.title), h('p', {}, h('span', {}, A.day(n.date)), talks(n.comments)));

  // ---------- 글 보기 ----------
  // 지난번에 읽은 내용을 먼저 보여 주고, 새로 받은 내용이 다르면 바꿉니다. 댓글을 쓰고 있으면 바꾸지 않습니다.
  async function quick(key, view, load, draw) {
    const old = session.note(key), here = location.hash;
    if (old) draw(old); else frame(view, loading());
    let now;
    try { now = await load(); } catch (e) {
      if (!old || e.status) { session.keepNote(key); throw e; }
      toast('새 내용을 받지 못해 지난번 내용을 보여 드립니다.'); return;
    }
    session.keepNote(key, now);
    if (location.hash !== here || (old && JSON.stringify(old) === JSON.stringify(now)) || (old && ($('.comment-form textarea')?.value || $('dialog[open]')))) return;
    staying = !!old; try { draw(now); } finally { staying = false; }
  }
  function readPost(id) { return quick(`post:${id}`, '', () => api('post', { id }), (r) => drawPost(id, r)); }
  function drawPost(id, r) {
    const p = r.post, e = eventOf(p.eventId), me = data.me;
    if (p.status !== 'published') { go(`#write/${p.id}`); return; }
    document.title = `${p.title} | 서여 아너스`;
    const likes = h('div', { class: 'likes', role: 'group', 'aria-label': '공감' });
    const drawLikes = (l) => likes.replaceChildren(...LIKES.map((name, i) => h('button', { type: 'button', class: 'like', 'aria-pressed': String(l.mine.includes(i)), onclick: (ev) => run(ev.currentTarget, async () => { r.likes = (await api('react', { id: p.id, kind: i })).likes; drawLikes(r.likes); session.keepNote(`post:${id}`, r); stale(); }) }, star(), name, l.counts[i] > 0 && h('b', {}, l.counts[i]))));
    drawLikes(r.likes);
    frame('', h('article', { class: 'story' },
      h('a', { class: 'back', href: '#' }, '첫 화면으로'),
      h('header', {}, h('small', { class: 'event' }, `${e?.title || ''} · ${e ? A.day(e.date) : ''}`), h('h1', {}, p.title), h('p', { class: 'by' }, h('strong', {}, p.author.name), p.author.cohort ? h('span', {}, A.cohortName(p.author.cohort)) : '', h('span', {}, `${A.dayMs(p.at)} 올림`)), p.hidden && h('p', { class: 'tag warn' }, me.role === 'staff' ? '숨긴 글입니다. 교직원과 글쓴이에게만 보입니다.' : '선생님이 잠시 숨긴 글입니다. 담당 선생님께 확인해 주세요.')),
      photosOf(p.photos, `${p.author.name} 학생이 올린 활동 사진`),
      h('div', { class: 'prose' }, p.body.split(/\n+/).map((t) => h('p', {}, t))),
      p.ai && h('p', { class: 'ai-note' }, '학생이 쓴 활동 기록을 바탕으로 제미나이의 도움을 받아 다듬은 글입니다.'),
      p.answers && inside(p),
      likes,
      h('div', { class: 'tools' }, p.mine && h('a', { class: 'btn', href: `#write/${p.id}` }, '고치기'),
        p.mine && h('button', { type: 'button', class: 'btn danger', onclick: async (ev) => { const b = ev.currentTarget; if (await A.ask('글을 지울까요?', '사진, 댓글, 공감도 함께 지워지며 되돌릴 수 없습니다.', '지우기', true)) run(b, async () => { await api('post/delete', { id: p.id }); await refresh(); toast('글을 지웠습니다.'); go('#'); }); } }, '지우기'),
        me.role === 'staff' && h('button', { type: 'button', class: 'btn', onclick: (ev) => run(ev.currentTarget, async () => { await api('post/hide', { id: p.id, hidden: !p.hidden }); await refresh(); toast(p.hidden ? '글을 다시 보이게 했습니다.' : '글을 숨겼습니다.'); route(); }) }, p.hidden ? '다시 보이기' : '이 글 숨기기'))),
    talk(p.id, r.comments, '글에서 좋았던 점이나 응원의 말을 남겨 주세요.', (list) => { r.comments = list; session.keepNote(`post:${id}`, r); }));
  }
  function photosOf(ids, name) {
    return ids.length > 0 && h('div', { class: `photos ${ids.length > 4 ? 'many' : `n${ids.length}`}` }, ids.map((x, i) => h('button', { type: 'button', 'aria-label': `사진 ${i + 1} 크게 보기`, onclick: () => zoom(x) }, A.photoImg(x, `${name} ${i + 1}`, true))));
  }
  // 댓글 : 이야기, 공지사항, 활동 기록이 함께 씁니다.
  function talk(id, first, placeholder, keep) {
    const me = data.me, comments = h('div', { class: 'comments' });
    const drawComments = (list) => comments.replaceChildren(h('h2', {}, `댓글 ${list.length}`), ...list.map((c) => h('article', { class: `comment ${c.by.role}` },
      h('header', {}, h('strong', {}, c.by.name), h('span', { class: `role ${c.by.role}` }, A.ROLE[c.by.role] || '회원'), h('time', {}, A.clock(c.at)),
        (c.mine || me.role === 'staff') && h('button', { type: 'button', class: 'text-btn', onclick: async (ev) => { const b = ev.currentTarget; if (await A.ask('댓글을 지울까요?', '지운 댓글은 되돌릴 수 없습니다.', '지우기', true)) run(b, async () => { const left = (await api('comment/delete', { id: c.id })).comments; keep(left); drawComments(left); stale(); }); } }, '지우기')),
      h('p', {}, c.body))));
    const area = h('textarea', { rows: 3, maxlength: 500, required: true, placeholder, 'aria-label': '댓글' }), send = h('button', { class: 'btn main' }, '댓글 남기기');
    const form = h('form', { class: 'comment-form', onsubmit: (ev) => { ev.preventDefault(); run(send, async () => { const out = await api('comment', { id, body: area.value }); area.value = ''; keep(out.comments); drawComments(out.comments); stale(); }); } }, area, send);
    drawComments(first);
    return h('section', { class: 'talk' }, comments, form);
  }

  // ---------- 공지사항과 활동 기록 : 관리자 화면에서 올립니다 ----------
  // 가진 목록을 먼저 보여 주고, 새로 받은 내용이 다르면 다시 그립니다.
  function board(key, draw) {
    draw(data[key] || []);
    const before = JSON.stringify(data[key]), here = location.hash;
    refresh().then(() => { if (location.hash === here && JSON.stringify(data[key]) !== before) draw(data[key] || []); }, (e) => { if (e.status === 401) out('로그인 기간이 지났습니다. 다시 로그인해 주세요.'); });
  }
  const talks = (n) => h('span', {}, `댓글 ${n}`);
  function notice(id) {
    if (id) return readBoard(id, 'notice', `${w('notice')} 목록`, '궁금한 점이나 의견을 남겨 주세요.');
    return board('notices', (list) => frame('notice', h('h1', {}, w('notice')),
      list.length ? h('div', { class: 'notices' }, list.map((n) => h('a', { href: `#notice/${n.id}` }, h('div', {}, h('h2', {}, n.title, fresh(n.at) && h('span', { class: 'tag gold' }, 'new')), h('p', {}, n.excerpt)), h('div', { class: 'meta' }, h('time', {}, A.dayMs(n.at)), talks(n.comments))))) : h('p', { class: 'empty' }, '아직 올라온 공지사항이 없습니다.')));
  }
  function activity(id) {
    if (id) return readBoard(id, 'activity', `${w('activity')} 목록`, '활동하며 느낀 점이나 응원의 말을 남겨 주세요.');
    return board('activities', (list) => frame('activity', h('h1', {}, w('activity')), h('p', { class: 'hint' }, '사진을 누르면 활동 내용과 댓글을 볼 수 있습니다.'),
      list.length ? h('div', { class: 'tiles many' }, list.map(tile)) : h('p', { class: 'empty' }, '아직 올라온 활동 기록이 없습니다.')));
  }
  function readBoard(id, view, back, placeholder) { return quick(`board:${id}`, view, () => api('board', { id }), (r) => drawBoard(r, view, back, placeholder)); }
  function drawBoard(r, view, back, placeholder) {
    const b = r.board;
    document.title = `${b.title} | 서여 아너스`;
    frame(view, h('article', { class: 'story' }, h('a', { class: 'back', href: `#${view}` }, back),
      h('header', {}, h('h1', {}, b.title), h('p', { class: 'by' }, h('span', {}, b.date ? `활동한 날 ${A.day(b.date)}` : `${A.dayMs(b.at)} 올림`))),
      photosOf(b.photos, `${b.title} 사진`), h('div', { class: 'prose' }, b.body.split(/\n+/).map((t) => h('p', {}, t)))),
    talk(b.id, r.comments, placeholder, (list) => { r.comments = list; session.keepNote(`board:${b.id}`, r); }));
  }
  // 글쓴이, 연결된 보호자, 교직원에게만 보이는 부분
  function inside(p) {
    if (!p.answers.some(Boolean) && !p.marks.some(Boolean)) return null;
    return h('details', { class: 'inside' }, h('summary', {}, '처음 쓴 기록과 자기 점검', h('small', {}, '글쓴이, 보호자, 선생님만 볼 수 있어요')),
      h('dl', {}, QUESTIONS.map((q, i) => p.answers[i] && [h('dt', {}, q.label), h('dd', {}, p.answers[i])])),
      h('div', { class: 'marks-view' }, CASG.map((c, i) => h('div', {}, h('span', {}, `${c.ko} `, h('small', {}, c.en)), stars(p.marks[i])))));
  }
  const stars = (n) => h('span', { class: 'stars', role: 'img', 'aria-label': n ? `5점 중 ${n}점` : '점검하지 않음' }, [1, 2, 3, 4, 5].map((v) => star(v <= n ? 'star on' : 'star')));
  function zoom(id) {
    const d = A.dialog('', h('div', { class: 'zoom' }, A.photoImg(id, '활동 사진', true)), h('div', { class: 'actions' }, h('button', { type: 'button', class: 'btn', onclick: () => d.close() }, '닫기')));
    d.classList.add('viewer');
    d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  }

  // ---------- 성장 기록 ----------
  async function growth(id) {
    const me = data.me;
    if (me.role === 'staff' && !id) return pickStudent();
    try { await quick(`growth:${id || ''}`, 'growth', () => api('growth', { id }), drawGrowth); } catch (e) {
      if (e.status !== 404) throw e;
      frame('growth', h('h1', {}, w('growth')), h('p', { class: 'empty' }, e.message));
    }
  }
  function drawGrowth(r) {
    const me = data.me, s = r.student, rows = r.posts.map((p) => ({ p, e: eventOf(p.eventId) })).filter((x) => x.e).sort((a, b) => a.e.date.localeCompare(b.e.date));
    const years = [...new Set(rows.map((x) => A.schoolYear(x.e.date)))];
    const done = new Set(rows.map((x) => x.p.eventId)), held = data.events.filter((e) => e.date <= data.today && A.schoolYear(e.date) >= s.cohort && (years.includes(A.schoolYear(e.date)) || A.schoolYear(e.date) === data.year));
    frame('growth', me.role === 'staff' && h('a', { class: 'back', href: '#growth' }, '학생 목록'),
      h('header', { class: 'grow-head' }, h('div', {}, h('h1', {}, `${s.name}의 ${w('growth')}`), h('p', { class: 'hint' }, A.cohortName(s.cohort))),
        h('dl', { class: 'facts' }, [['기록한 행사', `${done.size}회`], ['받은 공감', r.likes], ['받은 댓글', r.comments]].map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v))))),
      rows.length ? [h('section', { class: 'panel' }, h('h2', {}, '스스로 돌아본 나'), h('p', { class: 'hint' }, '행사마다 별 다섯 개로 매긴 자기 점검입니다. 왼쪽이 처음, 오른쪽이 최근입니다.'), h('div', { class: 'charts' }, CASG.map((c, i) => chart(c, rows.map((x) => ({ v: x.p.marks?.[i] || 0, name: x.e.title }))))))] : h('p', { class: 'empty' }, '아직 올린 이야기가 없습니다.'),
      h('section', { class: 'path' }, h('h2', {}, '걸어온 길'), held.map((e) => {
        const got = rows.filter((x) => x.e.id === e.id);
        return h('article', { class: got.length ? 'stop done' : 'stop' }, star(), h('div', {}, h('small', {}, A.day(e.date)), h('h3', {}, e.title),
          got.length ? got.map(({ p }) => h('div', { class: 'learned' }, h('a', { href: `#post/${p.id}` }, p.title), p.answers?.[2] && h('p', {}, h('b', {}, '배운 것'), p.answers[2]), p.answers?.[3] && h('p', {}, h('b', {}, '다음 도전'), p.answers[3])))
            : h('p', { class: 'hint' }, me.role === 'student' ? h('a', { href: `#write/new/${e.id}` }, '이 행사의 이야기 쓰기') : '아직 쓴 이야기가 없습니다.')));
      })));
  }
  function chart(c, points) {
    const W = 260, H = 96, L = 14, step = points.length > 1 ? (W - 2 * L) / (points.length - 1) : 0, y = (v) => H - 14 - (v - 1) * 17, at = points.map((p, i) => ({ ...p, x: points.length > 1 ? L + i * step : W / 2 })).filter((p) => p.v);
    const g = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `${c.ko}: ${at.map((p) => `${p.name} ${p.v}점`).join(', ') || '기록 없음'}` });
    for (const v of [1, 3, 5]) g.append(svg('line', { x1: 0, x2: W, y1: y(v), y2: y(v), class: 'grid' }));
    if (at.length > 1) g.append(svg('polyline', { points: at.map((p) => `${p.x},${y(p.v)}`).join(' '), class: 'line' }));
    for (const p of at) { const t = svg('title', {}); t.textContent = `${p.name}: ${p.v}점`; g.append(svg('path', { d: 'M0-9 2-2 9 0 2 2 0 9-2 2-9 0-2-2Z', transform: `translate(${p.x} ${y(p.v)})`, class: 'dot' }, t)); }
    const last = at[at.length - 1];
    return h('figure', {}, h('figcaption', {}, h('i', { class: 'patch', 'aria-hidden': 'true' }, c.key), h('strong', {}, c.ko), h('small', {}, c.en), last && h('b', {}, `최근 ${last.v}점`)), g);
  }
  function pickStudent() {
    const box = h('div', {}), cohorts = [...new Set(data.students.map((s) => s.cohort))];
    const wrote = (id) => data.posts.filter((p) => p.userId === id && p.status === 'published').length;
    box.append(...cohorts.map((c) => h('section', {}, h('h2', {}, A.cohortName(c)), h('div', { class: 'students' }, data.students.filter((s) => s.cohort === c).map((s) => h('a', { href: `#growth/${s.id}` }, h('strong', {}, s.name), h('span', {}, `이야기 ${wrote(s.id)}편`)))))));
    frame('growth', h('h1', {}, w('growth')), h('p', { class: 'hint' }, '학생을 고르면 활동 이야기, 배운 것, 자기 점검의 변화를 볼 수 있습니다.'), data.students.length ? [box, written()] : h('p', { class: 'empty' }, '승인된 학생이 없습니다.'));
  }
  // 이번 학년도에 지난 행사마다 누가 이야기를 올렸는지 보여 줍니다(교직원).
  function written() {
    const held = data.events.filter((e) => e.date <= data.today && A.schoolYear(e.date) === data.year), short = (d) => `${+d.slice(5, 7)}/${+d.slice(8, 10)}`;
    if (!held.length) return null;
    const post = (s, e) => data.posts.find((p) => p.userId === s.id && p.eventId === e.id && p.status === 'published');
    const count = (s) => held.filter((e) => post(s, e)).length, total = data.students.reduce((n, s) => n + count(s), 0), all = held.length * data.students.length;
    return h('section', { class: 'written' }, h('h2', {}, '이야기 작성 현황'),
      h('p', { class: 'hint' }, `${data.year}학년도에 열린 행사 ${held.length}개를 기준으로 작성률은 ${Math.round((total / all) * 100)}%입니다. 별을 누르면 글이 열립니다.`),
      h('div', { class: 'scroll' }, h('table', {}, h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, '학생'), held.map((e) => h('th', { scope: 'col', title: e.title }, h('span', { class: 'sr' }, e.title), short(e.date))), h('th', { scope: 'col' }, '작성'))),
        h('tbody', {}, data.students.map((s) => h('tr', {}, h('th', { scope: 'row' }, s.name), held.map((e) => { const p = post(s, e); return h('td', {}, p ? h('a', { href: `#post/${p.id}`, 'aria-label': `${s.name}, ${e.title} 글 보기` }, star()) : h('span', { 'aria-label': '아직 없음' }, '·')); }), h('td', {}, `${count(s)}/${held.length}`)))))));
  }

  // ---------- 화면 옮기기 ----------
  let old = false;
  const stale = () => { old = true; }; // 공감, 댓글 수가 바뀌면 목록으로 돌아갈 때 새로 받습니다
  function take(v) { data = v; A.front.set(v.site); session.home = v; old = false; }
  async function refresh() { take(await api('home')); }
  let turn = 0;
  async function route() {
    if (!data) return;
    const mine = ++turn, [name, ...args] = decodeURIComponent(location.hash.slice(1)).split('/'), view = A.app.views[name] || stories;
    document.title = '서여 아너스';
    document.querySelectorAll('dialog[open]').forEach((d) => d.close());
    try {
      if (old && !name) await refresh();
      if (mine === turn) await view(...args);
    } catch (e) {
      if (e.status === 401) { out('로그인 기간이 지났습니다. 다시 로그인해 주세요.'); return; }
      if (mine === turn) frame(name, h('p', { class: 'empty', role: 'alert' }, e.message), h('p', { class: 'center' }, h('a', { class: 'btn', href: '#' }, '이야기 목록으로')));
    }
  }
  addEventListener('hashchange', () => { if (A.app.leaving?.()) route(); });
  A.app.leaving = () => true;
  A.app.route = route;
  // 화면을 10분 넘게 두었다가 돌아오면 새 내용을 받습니다. 글을 쓰거나 창을 열어 둔 때는 그대로 둡니다.
  let left = 0;
  document.addEventListener('visibilitychange', async () => {
    if (document.hidden) { left = Date.now(); return; }
    if (!data || !left || Date.now() - left < 600000 || location.hash || $('dialog[open]')) return;
    left = 0;
    try { const before = JSON.stringify(data); await refresh(); if (JSON.stringify(data) !== before && !location.hash) { staying = true; stories(); staying = false; } } catch (e) { if (e.status === 401) out('로그인 기간이 지났습니다. 다시 로그인해 주세요.'); }
  });

  A.app.start = async () => {
    if (!session.token) { gate(); return; }
    data = session.home; // 지난번 목록을 먼저 보여 주고 새로 받습니다
    const saved = !!data, place = location.hash;
    if (saved) route(); else root.replaceChildren(loading());
    try {
      const before = JSON.stringify(data); await refresh();
      if (!saved) await route(); else if (JSON.stringify(data) !== before && !place && !location.hash) { staying = true; stories(); staying = false; }
    } catch (e) {
      if (e.status === 401) out('로그인 기간이 지났습니다. 다시 로그인해 주세요.');
      else if (saved) toast('새 내용을 받지 못해 지난번 화면을 보여 드립니다.'); else root.replaceChildren(h('p', { class: 'empty', role: 'alert' }, e.message, ' ', h('button', { type: 'button', class: 'btn', onclick: () => location.reload() }, '다시 시도')));
    }
  };
})();
