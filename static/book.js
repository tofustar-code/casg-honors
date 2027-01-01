// 성장책(학생, 보호자)과 연말 책 만들기(이야기 담당 선생님): 글을 모아 쪽을 나누고, 인쇄 화면에서 PDF로 저장합니다.
import { api, byline, canUse, cohortName as inYear, day, errorLine, h, photo, pic, run, saveFile, star, toast } from './core.js?v=20270101c';

const SIZES = { a5: ['A5 (148×210mm)', 148, 210], b5: ['46배판 (188×257mm)', 188, 257], a4: ['A4 (210×297mm)', 210, 297] };
const SAVED = 'casg-book';
const load = () => { try { return JSON.parse(localStorage.getItem(SAVED)) || {}; } catch { return {}; } };
const keep = (v) => { try { localStorage.setItem(SAVED, JSON.stringify(v)); } catch { /* 저장 공간 없음 */ } };

const schoolYear = (d) => (+d.slice(5, 7) >= 3 ? +d.slice(0, 4) : +d.slice(0, 4) - 1);
// 책 모양(book.css)은 이 화면을 열 때만 받습니다
const sheet = () => new Promise((done) => { if (document.querySelector('link[href*="book.css"]')) { done(); return; } const l = h('link', { rel: 'stylesheet', href: 'static/book.css?v=20270101c', onload: done, onerror: done }); document.head.append(l); });

export async function bookPage(app) {
  const d = app.data, me = d.me, st = d.menus.find((m) => m.type === 'story'), staff = !!st?.manage, owner = me.role === 'student' ? me.name : me.child, mark = location.hash;
  if (!staff && !canUse(d, 'book')) { app.frame('성장책', app.empty('지금은 성장책을 만들 수 없습니다.')); return; }
  if (me.role === 'staff' && !staff) { app.frame('책 만들기', app.empty('이야기를 맡은 선생님만 책을 만들 수 있습니다.')); return; }
  if (me.role === 'parent' && !me.childId) { app.frame('성장책', app.empty('자녀가 가입하고 승인되면 자녀의 글로 책을 만들 수 있습니다.')); return; }
  await sheet();
  const years = [...new Set([d.year, ...d.events.map((e) => schoolYear(e.date)), ...(me.cohort ? [0, 1, 2].map((n) => me.cohort + n) : d.stories.map((p) => schoolYear(p.date)))])].filter((y) => y <= d.year && (!me.cohort || (y >= me.cohort && y <= me.cohort + 2))).sort((a, b) => b - a), old = staff ? load() : {};
  const opt = { year: years.includes(+old.year) ? +old.year : years[0] ?? d.year, cohort: '', size: SIZES[old.size] ? old.size : 'a5', order: old.order === 'event' ? 'event' : 'student', talk: !!old.talk };
  let posts = [], skip = new Set(), made = 0;
  const f = {
    title: h('input', { maxlength: 40, value: staff ? old.title || `우리가 자란 시간` : `${owner}의 성장책` }),
    preface: h('textarea', { rows: 5, maxlength: 1500, value: staff ? old.preface || '' : '', placeholder: '책을 여는 글입니다. 비워 두면 이 쪽을 넣지 않습니다.' }),
    editor: h('input', { maxlength: 60, value: staff ? old.editor || '서여 아너스' : owner }),
  };
  const pick = (key, options, after) => h('select', { onchange: (e) => { opt[key] = e.target.value; after?.(); } }, options.map(([v, n]) => h('option', { value: v, selected: String(opt[key]) === String(v) }, n)));
  const list = h('div', { class: 'book-list' }), sum = h('p', { class: 'hint' }), pages = h('div', { class: 'pages' }), error = errorLine();
  const chosen = () => posts.filter((p) => !skip.has(p.id) && (!opt.cohort || p.author.cohort === +opt.cohort));
  const cohortBox = h('span', {});
  function drawList() {
    const shown = posts.filter((p) => !opt.cohort || p.author.cohort === +opt.cohort);
    list.replaceChildren(...sorted(shown).map((p) => h('label', {}, h('input', { type: 'checkbox', checked: !skip.has(p.id), onchange: (e) => { if (e.target.checked) skip.delete(p.id); else skip.add(p.id); drawSum(); } }), h('span', {}, h('strong', {}, p.title), h('small', {}, `${p.author.name} · ${p.event || ''}`)))));
    drawSum();
  }
  const drawSum = () => { const c = chosen(); sum.textContent = posts.length ? `${new Set(c.map((p) => p.userId)).size}명의 글 ${c.length}편을 싣습니다.` : '이 학년도에 책에 싣기로 한 글이 없습니다.'; };
  function sorted(items) {
    const date = (p) => p.date, by = (a, b) => b.author.cohort - a.author.cohort || a.author.name.localeCompare(b.author.name);
    return [...items].sort((a, b) => (opt.order === 'student' ? by(a, b) || date(a).localeCompare(date(b)) : date(a).localeCompare(date(b)) || by(a, b)));
  }
  async function fetchPosts() {
    posts = (await api('book', { year: +opt.year })).posts; skip = new Set(); opt.cohort = ''; pages.replaceChildren();
    const cohorts = [...new Set(posts.map((p) => p.author.cohort))].sort((a, b) => b - a);
    cohortBox.replaceChildren(pick('cohort', [['', '모든 입학연도'], ...cohorts.map((c) => [c, inYear(c)])], drawList));
    drawList();
  }
  const make = h('button', { type: 'button', class: 'btn main', onclick: (e) => run(e.currentTarget, async () => {
    const items = sorted(chosen());
    if (!items.length) throw new Error('실을 글을 한 편 이상 골라 주세요.');
    const v = { ...opt, title: f.title.value.trim() || '서여 아너스', preface: f.preface.value.trim(), editor: f.editor.value.trim() };
    if (staff) keep(v);
    made = await layout(app, pages, items, v, make);
    print.hidden = false; info.textContent = `모두 ${made}쪽입니다.${made % 4 ? ` 제본은 보통 4쪽 단위라 빈 쪽 ${4 - (made % 4)}쪽이 더해질 수 있습니다.` : ''}`;
    pages.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, error) }, '책 미리 보기');
  const info = h('p', { class: 'hint', role: 'status' });
  const print = h('button', { type: 'button', class: 'btn sun', hidden: true, onclick: () => { pageRule(opt.size); const t = document.title; document.title = `${f.title.value || '서여 아너스'} ${opt.year}`; window.print(); document.title = t; } }, '인쇄하거나 PDF로 저장');
  app.frame('성장책', h('p', { class: 'empty', role: 'status' }, '불러오는 중입니다.'));
  try { await fetchPosts(); } catch (e) { if (e.status === 401) dispatchEvent(new CustomEvent('casg:out', { detail: e.message })); else if (location.hash === mark) app.frame('성장책', app.empty(e.message)); return; }
  if (location.hash !== mark) return;
  const text = h('button', { type: 'button', class: 'btn', onclick: () => saveText(sorted(chosen()), f.title.value, opt.year) }, '원고만 텍스트로 저장');
  app.frame(staff ? '책 만들기' : '성장책', h('div', { class: 'book-form' }, h('h1', {}, staff ? '책 만들기' : '성장책'), h('p', { class: 'hint' }, staff ? '학생이 ‘연말 책에 이 글과 사진을 실어도 좋아요’에 표시한 글만 모읍니다.' : `${owner} 학생이 쓴 글을 한 권의 책으로 모읍니다.`),
    h('div', { class: 'step grid' },
      h('label', { class: 'field' }, h('span', {}, '학년도'), pick('year', years.map((y) => [y, `${y}학년도`]), () => fetchPosts().catch((e) => toast(e.message)))),
      staff && h('label', { class: 'field' }, h('span', {}, '입학연도'), cohortBox),
      staff && h('label', { class: 'field' }, h('span', {}, '싣는 순서'), pick('order', [['student', '학생별'], ['event', '행사별']], drawList)),
      h('label', { class: 'field' }, h('span', {}, '책 크기'), pick('size', Object.entries(SIZES).map(([k, v]) => [k, v[0]]))),
      h('label', { class: 'field full' }, h('span', {}, '책 제목'), f.title), h('label', { class: 'field full' }, h('span', {}, '여는 글'), f.preface), h('label', { class: 'field full' }, h('span', {}, '엮은이'), f.editor),
      h('label', { class: 'tick full' }, h('input', { type: 'checkbox', checked: opt.talk, onchange: (e) => { opt.talk = e.target.checked; } }), h('span', {}, '응원 댓글도 함께 싣기', h('small', {}, '쪽에 자리가 남으면 글마다 3개까지 싣습니다. 댓글을 쓴 사람의 이름도 나옵니다.')))),
    h('details', { class: 'step', open: posts.length <= 12 }, h('summary', {}, '실을 글 고르기'), list), sum, error,
    h('div', { class: 'row' }, make, print, text), info), pages);
}
function saveText(items, title, year) {
  if (!items.length) { toast('실을 글이 없습니다.'); return; }
  const out = [`${title} (${year}학년도)`, ''];
  for (const p of items) out.push('='.repeat(40), p.title, `${p.author.name} (${inYear(p.author.cohort)}) / ${p.event || ''}`, '', p.body, '');
  saveFile(`${title} ${year} 원고.txt`, '\ufeff' + out.join('\r\n').replace(/\r?\n/g, '\r\n'), 'text/plain');
}
// 인쇄 용지 크기를 책 크기에 맞춥니다.
function pageRule(size) {
  const s = [...document.styleSheets].find((x) => x.href && x.href.includes('book.css'));
  if (!s) return;
  try {
    while (s.cssRules[0] && s.cssRules[0].type === CSSRule.PAGE_RULE) s.deleteRule(0);
    s.insertRule(`@page book { size: ${SIZES[size][1]}mm ${SIZES[size][2]}mm; margin: 0; }`, 0);
  } catch { toast('인쇄 창에서 용지 크기를 책 크기와 같게 골라 주세요.'); }
}

// ---------- 쪽 나누기 ----------
async function layout(app, box, items, v, button) {
  const label = button.textContent, year = `${v.year}학년도`;
  // 사진을 먼저 모두 받아야 쪽을 정확하게 나눌 수 있습니다.
  const pics = new Map(), ids = items.flatMap((p) => p.photos); let got = 0, lost = 0;
  await Promise.all(ids.map(async (id) => {
    const img = new Image();
    try { const src = await photo(id, true); await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = src; }); pics.set(id, img); } catch { lost++; }
    button.textContent = `사진 받는 중 ${++got} / ${ids.length}`;
  }));
  button.textContent = label;
  if (document.fonts) await document.fonts.ready;
  box.className = `pages ${v.size}`;
  box.replaceChildren();
  let n = 0;
  const page = (cls, ...content) => { const p = h('section', { class: `pg ${cls}` }, content); box.append(p); n++; return p; };
  const flowPage = (head) => { const body = h('div', { class: 'flow' }); page('body', h('div', { class: 'run' }, h('span', {}, v.title), h('span', {}, head)), body, h('div', { class: 'no' }, n + 1)); return body; };
  const over = (body) => body.scrollHeight > body.clientHeight + 1;

  page('cover', h('div', { class: 'ribs' }), h('img', { src: pic('logo.png'), alt: 'CASG HONORS', class: 'cover-logo' }), h('div', { class: 'cover-title' }, h('p', {}, year), h('h1', {}, v.title)), h('div', { class: 'cover-foot' }, h('p', {}, 'Dream Bigger, Together'), h('strong', {}, '천안서여자중학교 서여 아너스')), h('div', { class: 'ribs' }));
  page('blank');
  // 글 하나가 넘치면 낱말 사이에서 끊어 다음 쪽으로 넘깁니다.
  let body, head;
  const put = (node) => { body.append(node); if (!over(body)) return; if (body.children.length > 1) { node.remove(); body = flowPage(head); body.append(node); } };
  const putText = (text, cls) => {
    let rest = text, first = true;
    while (rest) {
      const p = h('p', { class: first ? cls : `${cls} cont` }, rest);
      body.append(p);
      if (!over(body)) return;
      const words = rest.split(/(?<=\s)/); let lo = 0, hi = words.length;
      while (lo < hi) { const mid = (lo + hi + 1) >> 1; p.textContent = words.slice(0, mid).join(''); if (over(body)) hi = mid - 1; else lo = mid; }
      // 쪽 끝에 한두 낱말만 남지 않게 합니다.
      if (lo < 4 && body.children.length > 1) { p.remove(); } else if (lo === 0) { p.textContent = rest; return; } else { p.textContent = words.slice(0, lo).join('').trimEnd(); rest = words.slice(lo).join(''); first = false; }
      if (!rest) return;
      body = flowPage(head);
    }
  };
  if (v.preface) { head = '여는 글'; body = flowPage(head); put(h('h2', { class: 'sheet-title' }, '여는 글')); v.preface.split(/\n+/).filter(Boolean).forEach((t) => putText(t, 'text')); }

  // 차례는 줄 수로 쪽 수를 미리 정하고, 쪽 번호는 본문을 만든 뒤에 적습니다.
  const group = (p) => (v.order === 'event' ? p.eventId || '-' : p.userId), entries = []; let last = null;
  for (const p of items) { if (group(p) !== last) { last = group(p); entries.push({ group: v.order === 'event' ? p.event || '스스로 한 활동' : p.author.name, sub: v.order === 'event' ? '' : inYear(p.author.cohort) }); } entries.push({ p }); }
  head = '차례'; body = flowPage(head); put(h('h2', { class: 'sheet-title' }, '차례'));
  for (const e of entries) { e.no = h('b', {}, '000'); e.row = e.p ? h('div', { class: 'toc' }, h('span', {}, e.p.title), h('small', {}, v.order === 'event' ? e.p.author.name : ''), e.no) : h('div', { class: 'toc group' }, h('span', {}, e.group), h('small', {}, e.sub), e.no); put(e.row); }

  for (const e of entries) {
    if (!e.p) { page('part', star(), h('h2', {}, e.group), e.sub && h('p', {}, e.sub)); e.no.textContent = n; continue; }
    const p = e.p;
    head = p.author.name; body = flowPage(head); e.no.textContent = n;
    put(h('header', { class: 'entry' }, h('small', {}, [p.event, day(p.date)].filter(Boolean).join(' · ')), h('h3', {}, p.title), h('p', {}, p.author.name)));
    const imgs = p.photos.map((id) => pics.get(id)).filter(Boolean);
    if (imgs.length) put(photosOf(imgs.slice(0, 2)));
    p.body.split(/\n+/).filter(Boolean).forEach((t) => putText(t, 'text'));
    if (imgs.length > 2) put(photosOf(imgs.slice(2)));
    // 댓글 때문에 새 쪽이 생기지 않도록 남은 자리에만 싣습니다.
    if (v.talk) for (const c of p.comments.slice(0, 3)) { const line = h('p', { class: 'cheer' }, h('b', {}, byline(c.by)), c.body); body.append(line); if (over(body)) { line.remove(); break; } }
  }
  page('imprint', h('div', {}, h('img', { src: pic('emblem.png'), alt: '' }), h('h2', {}, v.title), h('dl', {}, [['학년도', year], ['펴낸 날', day(app.data.today)], ['펴낸 곳', '천안서여자중학교'], v.editor && ['엮은이', v.editor], ['글과 사진', [...new Set(items.map((p) => p.author.name))].join(', ')]].filter(Boolean).map(([k, t]) => h('div', {}, h('dt', {}, k), h('dd', {}, t)))),
    h('p', {}, '이 책의 글과 사진은 학생의 동의를 받아 실었습니다.', items.some((p) => p.ai) ? ' 일부 글은 학생의 활동 기록을 바탕으로 제미나이의 도움을 받아 다듬었습니다.' : '')));
  await Promise.all([...box.querySelectorAll('img')].map((i) => i.complete || new Promise((ok) => { i.onload = i.onerror = ok; })));
  if (lost) toast(`사진 ${lost}장을 받지 못해 빼고 만들었습니다. 다시 미리 보기를 눌러 주세요.`);
  return n;
}
// 사진은 자르지 않고, 두 장이면 높이를 맞춰 나란히 놓습니다.
function photosOf(imgs) {
  const ratio = imgs.map((i) => i.naturalWidth / i.naturalHeight), sum = ratio.reduce((a, b) => a + b, 0);
  const fig = h('figure', { class: 'shots' }, imgs.map((i, k) => { const c = h('img', { src: i.src, alt: '' }); c.style.width = `${(ratio[k] / sum) * 98}%`; c.style.aspectRatio = String(ratio[k]); return c; }));
  // 세로 사진이 쪽을 다 차지하지 않도록 전체 너비를 줄입니다.
  fig.style.width = `${Math.min(100, sum * 62)}%`;
  return fig;
}
