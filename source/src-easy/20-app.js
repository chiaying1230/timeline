/* The timeline itself: every decade and event on one page, with finding and filtering. */
// The preview (see waiting.js) only draws.
const listen = (target, ...rest) => { if (!preview) target.addEventListener(...rest); };
const E = M.order(SHEET.events), DECADES = [...new Set(E.map(M.decade))];
// While the site is marked as a sample, drawings and a computer voice show what will be here.
const MEDIA = SITE_CONFIG.sample ? M.withSamples(E, SHEET.media, SheetData.toMedia(SAMPLE_MEDIA, E.map(e => e.id))) : SHEET.media;
const wanted = {words: [], kinds: [], decade: 0};
const asked = () => wanted.words.length || wanted.kinds.length || wanted.decade;
let detail = document.documentElement.dataset.detail;
const count = (list, test) => list.filter(test).length;

$('kicker').textContent = `臺灣・${M.year(E[0])}–${M.year(E[E.length - 1])}・${E.length} 件事`;
$('leadCount').textContent = `這裡有 ${E.length} 件事，從 ${M.year(E[0])} 年到 ${M.year(E[E.length - 1])} 年。`;
$('start').href = '#d' + DECADES[0];

/* ---- the rows ---- */
const rows = E.map(e => {
  const kind = M.kind(e), has = M.attachments(e, MEDIA), tile = M.tile(has), name = 'title-' + e.id;
  const year = make('p', {className: 'year'}), title = make('h3', {id: name}), text = make('div', {className: 'text'}), source = make('p', {className: 'small source'}), hint = make('p', {className: 'small', hidden: true, textContent: '找到的字在「完整」說明裡。'});
  year.setAttribute('aria-hidden', 'true');
  const say = Voice.button(() => [[title.textContent, title], ...[...text.children].map(p => [p.textContent, p])], name);
  const li = make('li', {className: 'event', id: 'event-' + e.id, tabIndex: -1}, year,
    make('div', {className: 'body'}, make('p', {className: 'kind'}, Object.assign(make('span', {className: 'stamp', textContent: kind.stamp}), {ariaHidden: 'true'}), kind.name), title, text, hint, say));
  if (tile) {
    const box = make('div', {className: 'media', id: 'media-' + e.id, hidden: true}), open = MediaBox.tile(tile, M.title(e));
    box.setAttribute('role', 'region'); box.setAttribute('aria-label', tile.name.slice(2) + '：' + M.title(e)); open.setAttribute('aria-controls', box.id);
    open.onclick = () => { const on = box.hidden; box.hidden = !on; open.setAttribute('aria-expanded', String(on)); if (on) MediaBox.fill(box, has); else MediaBox.empty(box); };
    li.append(open, source, box);
  } else li.append(source);
  // Texts are drawn again when the kind of explanation or the words looked for change.
  function draw() {
    const [, digits, rest] = /^(\d{4})\s*([\s\S]*)$/.exec(e.when || String(M.year(e)));
    const show = s => (OldWords.from(e) ? s.split(/(「[^「」]*」)/) : [s]).filter(Boolean).map(t => {
      const parts = M.marks(t, wanted.words).map(([x, on]) => on ? make('mark', {textContent: x}) : x);
      return OldWords.from(e) && t[0] === '「' ? make('span', {className: 'old'}, ...parts) : make('span', {}, ...parts);
    });
    const plain = s => M.marks(s, wanted.words).map(([x, on]) => on ? make('mark', {textContent: x}) : x);
    year.replaceChildren(...plain(digits), ...(rest ? [make('small', {textContent: rest})] : []));
    title.replaceChildren(make('span', {className: 'sr-only', textContent: M.when(e) + '，'}), ...plain(M.title(e)));
    text.replaceChildren(...(detail === 'full' ? M.full(e) : M.lines(e)).map(s => make('p', {}, ...show(s))));
    source.replaceChildren(...(e.source && e.source !== '未註明' ? ['資料來源：', ...plain(e.source)] : []));
    hint.hidden = !(wanted.words.length && detail !== 'full' && !li.querySelector('mark'));
  }
  return {e, li, title, text, draw};
});

/* ---- the decades ---- */
const decades = DECADES.map(d => {
  const mine = rows.filter(r => M.decade(r.e) === d), number = make('p', {className: 'number'}), id = 'name' + d;
  const say = Voice.button(() => mine.filter(r => !r.li.hidden).flatMap(r => [[r.title.textContent, r.title], ...[...r.text.children].map(p => [p.textContent, p])]), id);
  const section = make('section', {id: 'd' + d, className: 'decade'},
    make('div', {className: 'decade-head'}, make('h2', {id, tabIndex: -1}, make('b', {textContent: d}), '年代'), say, number), make('ol', {}, ...mine.map(r => r.li)));
  section.setAttribute('aria-labelledby', id);
  return {d, mine, number, section};
});
$('decades').append(...decades.map(x => x.section));

/* ---- finding ---- */
const kinds = M.KINDS.filter(([id]) => E.some(e => M.kind(e).id === id));
const chips = kinds.map(([id, , name]) => {
  const b = make('button', {type: 'button', textContent: `${name} ${count(E, e => M.kind(e).id === id)}`});
  b.onclick = () => { wanted.kinds = wanted.kinds.includes(id) ? wanted.kinds.filter(x => x !== id) : [...wanted.kinds, id]; apply(); };
  return b;
});
$('kinds').append(...chips);
$('decade').append(make('option', {value: '', textContent: '全部年代'}), ...DECADES.map(d => make('option', {value: d, textContent: d + ' 年代'})));

function apply(first) {
  Voice.stop();
  let found = 0;
  for (const r of rows) {
    r.li.hidden = !M.matches(r.e, wanted);
    if (r.li.hidden) { const open = r.li.querySelector('.tile[aria-expanded=true]'); if (open) open.click(); } else { found++; r.draw(); }
  }
  for (const x of decades) {
    const n = count(x.mine, r => !r.li.hidden);
    x.section.hidden = !n; x.number.textContent = asked() ? `符合 ${n} 件，共 ${x.mine.length} 件` : `${n} 件事`;
  }
  const left = decades.filter(x => !x.section.hidden);
  SiteMenu.fill(left.map(x => x.d), d => '#d' + d, d => count(rows, r => !r.li.hidden && M.decade(r.e) === d) + ' 件');
  chips.forEach((b, i) => b.setAttribute('aria-pressed', String(wanted.kinds.includes(kinds[i][0]))));
  $('found').textContent = asked() ? `找到 ${found} 件，共 ${E.length} 件` : `共 ${E.length} 件`;
  const said = [wanted.words.length && '詞：' + wanted.words.join('、'), wanted.kinds.length && '種類：' + kinds.filter(k => wanted.kinds.includes(k[0])).map(k => k[2]).join('、'), wanted.decade && `年代：${wanted.decade} 年代`].filter(Boolean);
  $('conditions').textContent = said.length ? '現在的條件　' + said.join('；') : '';
  $('clear').hidden = !asked(); $('findButton').textContent = asked() ? `找事件：${found} 件` : '找事件';
  $('none').hidden = found > 0; $('draft').hidden = !found || detail === 'full';
  const query = $('query').value.trim();
  $('noneTitle').textContent = query ? `找不到「${query}」` : '找不到符合的事件';
  if (!first) {
    // The list got shorter: bring its beginning back below the bar.
    const top = $('list').getBoundingClientRect().top, bar = $('bar').getBoundingClientRect().bottom;
    if (top < bar - 1) scrollBy({top: top - bar, behavior: 'instant'});
    decadeOnScreen();
  }
}
function clear() { Object.assign(wanted, {words: [], kinds: [], decade: 0}); $('query').value = ''; $('decade').value = ''; apply(); }
let typing = 0;
$('query').oninput = () => { clearTimeout(typing); typing = setTimeout(() => { wanted.words = M.words($('query').value); apply(); }, 250); };
$('decade').onchange = () => { wanted.decade = +$('decade').value; apply(); };
document.querySelectorAll('.clear').forEach(b => { b.onclick = () => { clear(); if ($('find').hidden) $('findButton').focus(); else $('query').focus(); }; });

function openFind(on) {
  $('find').hidden = !on; $('findButton').setAttribute('aria-expanded', String(on));
  // Bring the bar to the top, so that what is found shows below it.
  if (on) { scrollBy({top: Math.max(0, $('bar').getBoundingClientRect().top), behavior: 'instant'}); $('query').focus({preventScroll: true}); } else $('findButton').focus({preventScroll: true});
}
$('findButton').onclick = () => openFind($('find').hidden);
$('find').onkeydown = $('findButton').onkeydown = e => { if (e.key === 'Escape' && !$('find').hidden) { e.preventDefault(); openFind(false); } };
listen($('openFind'), 'click', () => openFind(true));
listen(document, 'detail', () => { detail = document.documentElement.dataset.detail; apply(); });

/* ---- moving around ---- */
function decadeOnScreen() {
  const line = $('bar').getBoundingClientRect().bottom + 48;
  let at = null;
  for (const x of decades) if (!x.section.hidden && x.section.getBoundingClientRect().top <= line) at = x.d;
  SiteMenu.mark(at);
}
listen(window, 'scroll', decadeOnScreen, {passive: true});
function go(target, focus) { target.scrollIntoView(); focus.focus({preventScroll: true}); decadeOnScreen(); }
function follow() {
  // Links shared from the earliest version now live on the detailed page.
  if (/^#(read|clippings|filters)\b/.test(location.hash)) return location.replace('more.html' + location.hash);
  rows.forEach(r => r.li.classList.remove('here'));
  const row = rows.find(r => '#' + r.li.id === location.hash), decade = decades.find(x => '#' + x.section.id === location.hash);
  if ((row && row.li.hidden) || (decade && decade.section.hidden)) clear();
  if (row) { row.li.classList.add('here'); go(row.li, row.li); } else if (decade) go(decade.section, $('name' + decade.d));
}
// Pressing the same year twice does not change the address, so the click is handled too.
listen($('decadeNav'), 'click', e => { const a = e.target.closest('a'); if (a && a.hash === location.hash && SiteMenu.plain(e)) { e.preventDefault(); follow(); } });
listen($('start'), 'click', e => { if ($('start').hash === location.hash && SiteMenu.plain(e)) { e.preventDefault(); follow(); } });
listen(window, 'hashchange', follow);
if (!preview) {
  // Anything scrolled to stops just below the bar, however tall it is.
  const measure = () => document.documentElement.style.setProperty('--bar', (getComputedStyle($('bar')).position === 'sticky' ? $('bar').offsetHeight : 0) + 'px');
  new ResizeObserver(measure).observe($('bar')); measure();
  history.scrollRestoration = location.hash ? 'manual' : 'auto';
}
apply(true);
follow();
decadeOnScreen();
