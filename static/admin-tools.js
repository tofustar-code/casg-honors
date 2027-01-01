// 관리자 도구 : 여러 명을 한꺼번에 처리하기, 표로 고치기, 핀번호 안내지, 명단과 백업 파일
// 서버에는 한 사람을 고치는 요청만 있어, 고른 사람을 차례로 처리하고 결과를 한 사람씩 알려 줍니다.
(() => {
  'use strict';
  const A = window.CASG, { $, h, api, toast } = A;
  const info = (m) => [A.ROLE[m.role], m.cohort && A.cohortName(m.cohort), m.child && `자녀 ${m.child}`].filter(Boolean).join(' · ');

  // 고른 것을 차례로 처리합니다. 하나가 안 되어도 나머지는 이어서 하고, 안 된 것과 까닭을 남깁니다.
  async function batch(title, list, nameOf, job) {
    const bar = h('progress', { max: list.length, value: 0, 'aria-label': '진행' }), now = h('p', { role: 'status' }, '준비하고 있습니다.'), foot = h('div', { class: 'actions' });
    let stop = false, finish;
    const done = [], failed = [], closed = new Promise((r) => { finish = r; });
    const d = A.dialog(title, bar, now, foot), halt = h('button', { type: 'button', class: 'btn', onclick: () => { stop = true; halt.disabled = true; halt.textContent = '멈추는 중'; } }, '여기서 멈추기');
    const lock = (e) => e.preventDefault();
    d.addEventListener('cancel', lock); addEventListener('beforeunload', lock);
    foot.append(halt);
    let lost = null;
    for (const [i, x] of list.entries()) {
      if (stop) break;
      now.textContent = `${i + 1} / ${list.length} · ${nameOf(x)}`;
      try { done.push({ x, r: await job(x) }); } catch (e) {
        failed.push({ x, why: e.message });
        if (e.status === 401) { lost = e; break; }
      }
      bar.value = i + 1;
    }
    removeEventListener('beforeunload', lock); d.removeEventListener('cancel', lock);
    const rest = list.length - done.length - failed.length;
    now.textContent = [`${done.length}건을 처리했습니다.`, failed.length && `${failed.length}건은 처리하지 못했습니다.`, rest && `${rest}건은 손대지 않았습니다.`].filter(Boolean).join(' ');
    if (failed.length) now.after(h('ul', { class: 'fails' }, failed.map((f) => h('li', {}, h('b', {}, nameOf(f.x)), ` ${f.why}`))));
    d.addEventListener('close', () => finish());
    foot.replaceChildren(h('button', { type: 'button', class: 'btn main', onclick: () => d.close() }, '확인'));
    if (!failed.length && !rest) { d.close(); toast(now.textContent); }
    await closed;
    if (lost) dispatchEvent(new CustomEvent('casg:out', { detail: lost.message }));
    return { done, failed, rest };
  }

  // 되돌릴 수 없는 일은 낱말을 직접 적어야 눌립니다.
  function askWord(title, message, word, yes) {
    return new Promise((done) => {
      let ok = false;
      const go = h('button', { type: 'button', class: 'btn danger', disabled: true, onclick: () => { ok = true; d.close(); } }, yes);
      const input = h('input', { autocomplete: 'off', oninput: () => { go.disabled = input.value.trim() !== word; } });
      const d = A.dialog(title, h('p', {}, message), h('label', { class: 'field' }, h('span', {}, `계속하려면 ‘${word}’라고 적어 주세요`), input), h('div', { class: 'actions' }, h('button', { type: 'button', class: 'btn', onclick: () => d.close() }, '취소'), go));
      d.addEventListener('close', () => done(ok));
    });
  }

  // ---------- 파일 ----------
  function saveFile(name, text, type) {
    const a = h('a', { href: URL.createObjectURL(new Blob([text], { type })), download: name.replace(/[\\/:*?"<>|]/g, '') });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  // 엑셀에서 수식으로 바뀌지 않게 앞에 작은따옴표를 붙입니다.
  const cell = (v) => { let s = String(v ?? ''); if (/^[=+\-@\t]/.test(s)) s = `'${s}`; return `"${s.replace(/"/g, '""')}"`; };
  const saveTable = (name, rows) => saveFile(`${name}.csv`, '\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\r\n'), 'text/csv');
  const stamp = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const STATUS = (m) => (m.status === 'wait' ? '승인 기다림' : m.status === 'off' ? '중지' : m.locked ? '잠김' : '이용 중');
  const saveMembers = (list) => saveTable(`서여아너스 회원 ${stamp()}`, [['이름', '구분', '입학연도', '자녀', '상태', '이야기', '마지막 접속'], ...list.map((m) => [m.name, A.ROLE[m.role], m.cohort || '', m.child, STATUS(m), m.role === 'student' ? m.posts : '', m.lastLogin ? A.dayMs(m.lastLogin) : ''])]);

  // ---------- 핀번호 안내지 ----------
  // got: [{ m, pin }]. 번호는 이 창에만 보이고 어디에도 저장하지 않습니다.
  function pinSheet(got) {
    const url = new URL('index.html', location.href).href.replace(/index\.html$/, '');
    const text = () => got.map(({ m, pin }) => `${m.name} (${info(m)}) ${pin}`).join('\n');
    const print = () => {
      const pages = h('div', { class: 'print-area' });
      for (let i = 0; i < got.length; i += 8) pages.append(h('section', { class: 'sheet' }, got.slice(i, i + 8).map(({ m, pin }) => h('div', { class: 'slip' }, h('div', {}, h('strong', {}, m.name), h('small', {}, info(m)), h('b', { class: 'pin-big' }, pin), h('p', {}, '첫 화면에서 구분과 이름, 이 번호로 들어갑니다. 들어간 뒤 오른쪽 위의 이름을 눌러 번호를 바꿔 주세요.')), h('div', { class: 'slip-code' }, A.qrSvg(url), h('small', {}, '서여 아너스'))))));
      document.body.append(pages); document.body.classList.add('printing');
      const end = () => { document.body.classList.remove('printing'); pages.remove(); removeEventListener('afterprint', end); };
      addEventListener('afterprint', end); window.print();
    };
    const d = A.dialog(`새 핀번호 ${got.length}명`, h('p', {}, '본인에게만 알려 주세요. 이 창을 닫으면 다시 볼 수 없습니다.'),
      h('div', { class: 'scroll tall' }, h('table', {}, h('tbody', {}, got.map(({ m, pin }) => h('tr', {}, h('td', {}, m.name), h('td', {}, info(m)), h('td', { class: 'pin-cell' }, pin)))))),
      h('div', { class: 'actions' }, h('button', { type: 'button', class: 'btn', onclick: async () => { try { await navigator.clipboard.writeText(text()); toast('복사했습니다.'); } catch { toast('복사하지 못했습니다. 안내지를 인쇄해 주세요.'); } } }, '모두 복사'),
        h('button', { type: 'button', class: 'btn', onclick: print }, '안내지 인쇄'), h('button', { type: 'button', class: 'btn main', onclick: () => d.close() }, '닫기')));
    d.classList.add('wide');
  }

  // ---------- 표로 한꺼번에 고치기 ----------
  // 엑셀에서 복사한 칸을 붙여 넣으면 누른 칸부터 아래와 오른쪽으로 채웁니다. 달라진 줄만 저장합니다.
  function editTable(list, save) {
    const KEYS = ['name', 'cohort', 'child'], start = new Map(list.map((m) => [m.id, KEYS.map((k) => String(m[k] || ''))]));
    const rows = list.map((m) => ({ m, inputs: KEYS.map((k, c) => h('input', { value: start.get(m.id)[c], maxlength: 20, inputmode: k === 'cohort' ? 'numeric' : null, disabled: (k === 'cohort' && m.role === 'staff') || (k === 'child' && m.role !== 'parent'), 'aria-label': `${m.name} ${['이름', '입학연도', '자녀 이름'][c]}`, oninput: mark })) }));
    const go = h('button', { type: 'button', class: 'btn main', disabled: true }, '저장'), error = A.errorLine();
    const changed = () => rows.filter((r) => r.inputs.some((x, c) => x.value.trim() !== start.get(r.m.id)[c]));
    function mark() {
      for (const r of rows) r.inputs.forEach((x, c) => x.classList.toggle('changed', x.value.trim() !== start.get(r.m.id)[c]));
      const n = changed().length; go.disabled = !n; go.textContent = n ? `${n}명 저장` : '저장';
    }
    const body = h('tbody', { onpaste: (e) => {
      const text = e.clipboardData.getData('text'); if (!/[\t\n]/.test(text.trim())) return;
      e.preventDefault();
      const r0 = rows.findIndex((r) => r.inputs.includes(e.target)), c0 = r0 < 0 ? 0 : rows[r0].inputs.indexOf(e.target);
      text.replace(/\r/g, '').replace(/\n$/, '').split('\n').forEach((line, i) => line.split('\t').forEach((v, j) => { const x = rows[r0 + i]?.inputs[c0 + j]; if (x && !x.disabled) x.value = v.trim().slice(0, 20); }));
      mark();
    } }, rows.map((r) => h('tr', {}, h('td', {}, h('small', {}, A.ROLE[r.m.role])), r.inputs.map((x) => h('td', {}, x)))));
    const year = h('input', { type: 'number', min: 2000, max: 2100, placeholder: '예: 2027', 'aria-label': '한꺼번에 넣을 입학연도' });
    let sure = false;
    const d = A.dialog(`${list.length}명 한꺼번에 고치기`, h('p', { class: 'hint' }, '칸을 바로 고치거나, 엑셀에서 복사한 칸을 붙여 넣으세요. 바뀐 칸에 색이 들어오고 바뀐 사람만 저장합니다.'),
      h('div', { class: 'fill' }, h('span', {}, '입학연도 모두 바꾸기'), year, h('button', { type: 'button', class: 'btn small', onclick: () => { if (!/^20\d\d$/.test(year.value)) { toast('입학연도를 네 자리로 적어 주세요.'); return; } rows.forEach((r) => { if (!r.inputs[1].disabled) r.inputs[1].value = year.value; }); mark(); } }, '채우기')),
      h('div', { class: 'scroll tall grid-edit' }, h('table', {}, h('thead', {}, h('tr', {}, ['구분', '이름', '입학연도', '자녀 이름'].map((t) => h('th', {}, t)))), body)), error,
      h('div', { class: 'actions' }, h('button', { type: 'button', class: 'btn', onclick: () => { if (!changed().length || sure) { d.close(); return; } sure = true; toast('저장하지 않은 칸이 있습니다. 그래도 닫으려면 한 번 더 누르세요.'); } }, '닫기'), go));
    d.classList.add('wide');
    go.onclick = () => {
      const list = changed().map((r) => ({ m: r.m, next: { name: r.inputs[0].value.trim(), cohort: +r.inputs[1].value || 0, child: r.inputs[2].value.trim() } }));
      const bad = list.find(({ m, next }) => !next.name || (m.role !== 'staff' && !(next.cohort >= 2000 && next.cohort <= 2100)) || (m.role === 'parent' && !next.child));
      if (bad) { error.textContent = `${bad.m.name} 님의 칸을 확인해 주세요. 이름과 네 자리 입학연도가 있어야 하고, 보호자는 자녀 이름도 있어야 합니다.`; error.hidden = false; return; }
      d.close(); save(list);
    };
  }

  // ---------- 백업 ----------
  // 관리자 화면에서 볼 수 있는 모든 자료를 한 파일로 모읍니다.
  async function backup(state, withPhotos, say) {
    const years = [...new Set([state.year, ...state.events.map((e) => A.schoolYear(e.date))])].filter((y) => y && y <= state.year).sort();
    const out = { kind: 'casg-honors-backup', at: new Date().toISOString(), members: state.members, events: state.events, boards: state.boards, notice: state.notice, joinOpen: state.joinOpen, comments: [], posts: {}, photos: {} };
    say('댓글을 모으고 있습니다.'); out.comments = (await api('admin/comments')).comments;
    for (const y of years) { say(`${y}학년도 글을 모으고 있습니다.`); out.posts[y] = (await api('admin/book', { year: y })).posts; }
    const posts = Object.values(out.posts).flat(); let lost = 0;
    if (withPhotos) {
      const ids = [...new Set([...posts.flatMap((p) => p.photos || []), ...state.boards.flatMap((b) => b.photos || [])])];
      for (const [i, id] of ids.entries()) { say(`사진 ${i + 1} / ${ids.length}`); try { out.photos[id] = await A.photo(id, true); } catch { lost++; } }
    }
    saveFile(`서여아너스 백업 ${stamp()}${withPhotos ? ' (사진 포함)' : ''}.json`, JSON.stringify(out), 'application/json');
    return { posts: posts.length, photos: Object.keys(out.photos).length, lost };
  }

  A.tools = { info, batch, askWord, saveMembers, pinSheet, editTable, backup, STATUS };
})();
