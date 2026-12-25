/* Easy timeline: the whole line of years first, then one event per page. */
const M = EasyModel, $ = id => document.getElementById(id);
const E = M.order(SHEET.events), MEDIA = SHEET.media, DECADES = [...new Set(E.map(M.decade))];
const speech = window.speechSynthesis, HOME_TITLE = document.title;
let current = -1, last = -1, run = 0, pushed = false, chosen = false;
const address = k => '#event-' + E[k].id;
const make = (tag, props = {}, ...children) => { const n = Object.assign(document.createElement(tag), props); n.append(...children); return n; };

// "1970年代" → big "1970", small "年代".
function years(text) {
  const m = /^(\d{4})\s*([\s\S]*)$/.exec(text);
  return m ? [make('b', {textContent: m[1]}), ...(m[2] ? [make('small', {textContent: m[2]})] : [])] : [text];
}

/* ---- the timeline ---- */
const rows = [];
SiteMenu.fill(DECADES, d => '#d' + d);
$('list').append(...DECADES.map(d => {
  const list = make('ol');
  E.forEach((e, k) => {
    if (M.decade(e) !== d) return;
    const has = M.attachments(e, MEDIA), b = make('a', {href: address(k)});
    b.dataset.event = k;
    b.append(make('span', {className: 'when'}, ...years(e.when || String(M.year(e)))), make('span', {className: 'what', textContent: e.title}));
    if (has.photos.length) b.append(picture(has.photos[0], '', true));
    if (has.voices.length) b.append(make('em', {className: 'voice', textContent: '聽他們說'}));
    rows[k] = make('li', {}, b); list.append(rows[k]);
  });
  const say = make('button', {type: 'button', className: 'btn icon say', textContent: '唸給我聽', hidden: !speech});
  say.setAttribute('aria-describedby', 'name' + d);
  say.onclick = () => readAloud(say, E.flatMap((e, k) => M.decade(e) === d ? [[M.when(e) + '，' + e.title, rows[k]]] : []));
  return make('section', {id: 'd' + d}, make('div', {className: 'side'}, make('h2', {id: 'name' + d, tabIndex: -1}, make('b', {textContent: d}), '年代'), say), list);
}));
$('bar').append(...E.map(() => make('i')));

function decadeOnScreen() {
  if (current >= 0) return;
  const line = $('strip').getBoundingClientRect().bottom + 40;
  let d = DECADES[0];
  for (const x of DECADES) if ($('d' + x).getBoundingClientRect().top <= line) d = x;
  if (innerHeight + scrollY >= document.documentElement.scrollHeight - 2) d = DECADES[DECADES.length - 1];
  SiteMenu.mark(d);
}
addEventListener('scroll', decadeOnScreen, {passive: true});

/* ---- pictures, sound and words ---- */
function picture(m, alt, lazy) {
  const img = make('img', {alt, loading: lazy ? 'lazy' : 'eager', referrerPolicy: 'no-referrer'});
  let tried = false;
  img.onerror = () => { if (m.link.backup && !tried) { tried = true; img.src = m.link.backup; } else (img.closest('figure') || img).hidden = true; };
  img.src = m.link.src;
  return img;
}
function frame(m, sound) {
  const f = make('iframe', {title: m.title, allowFullscreen: true, referrerPolicy: 'strict-origin-when-cross-origin', className: sound ? 'sound' : ''});
  f.src = m.link.embed; return f;
}
function player(m) {
  if (m.kind === 'text') return null;
  if (!m.link.src) return frame(m, false);
  const p = make(m.kind === 'audio' ? 'audio' : 'video', {controls: true, preload: 'metadata'});
  p.setAttribute('aria-label', m.title);
  p.onplay = () => { stopReading(); document.querySelectorAll('audio,video').forEach(x => { if (x !== p) x.pause(); }); };
  p.onerror = () => p.replaceWith(m.link.embed ? frame(m, true) : make('p', {textContent: '現在聽不到這一段。請晚一點再試。'}));
  p.src = m.link.src;
  return p;
}
function card(m) {
  const box = make('div', {className: 'clip'}, make('h3', {textContent: m.title})), p = player(m);
  if (p) box.append(p);
  const said = m.kind === 'text' ? m.text.split('\n').filter(s => s.trim()) : m.segments.flatMap(s => [s.text, s.translation].filter(Boolean));
  box.append(...said.map(s => make('p', {textContent: s})));
  for (const s of [m.caption, m.credit]) if (s) box.append(make('p', {className: 'small', textContent: s}));
  return box;
}
function showPhotos(photos) {
  const box = $('photos'); box.hidden = !photos.length; box.replaceChildren();
  box.parentNode.classList.toggle('with-photo', !!photos.length);
  if (!photos.length) return;
  let n = 0; const holder = make('div'); holder.setAttribute('aria-live', 'polite');
  const draw = () => {
    const m = photos[n], fig = make('figure', {}, picture(m, m.alt, false));
    if (m.caption || m.credit) fig.append(make('figcaption', {textContent: [m.caption, m.credit].filter(Boolean).join('　')}));
    holder.replaceChildren(fig);
  };
  draw(); box.append(holder);
  if (photos.length > 1) {
    const label = () => `看下一張（${n + 1}／${photos.length}）`, b = make('button', {type: 'button', className: 'btn', textContent: label()});
    b.onclick = () => { n = (n + 1) % photos.length; draw(); b.textContent = label(); };
    box.append(b);
  }
}
function showVoices(groups) {
  $('voices').hidden = !groups.length; $('clip').hidden = true; $('clip').replaceChildren();
  const buttons = groups.map(g => {
    const b = make('button', {type: 'button', className: 'btn icon', textContent: g.name});
    b.setAttribute('aria-expanded', 'false'); b.setAttribute('aria-controls', 'clip');
    b.onclick = () => {
      stopReading();
      const open = b.getAttribute('aria-expanded') !== 'true';
      buttons.forEach(x => x.setAttribute('aria-expanded', String(open && x === b)));
      $('clip').hidden = !open; $('clip').replaceChildren();
      if (open) draw(0);
    };
    const draw = n => {
      const box = card(g.items[n]);
      if (g.items.length > 1) {
        const more = make('button', {type: 'button', className: 'btn', textContent: `聽下一段（${n + 1}／${g.items.length}）`});
        more.onclick = () => { draw((n + 1) % g.items.length); $('clip').querySelector('button').focus(); };
        box.append(more);
      }
      $('clip').replaceChildren(box);
    };
    return b;
  });
  $('speakers').replaceChildren(...buttons);
}

/* ---- read aloud ---- */
function stopReading() {
  run++; if (speech) speech.cancel();
  document.querySelectorAll('.say.on').forEach(b => { b.textContent = '唸給我聽'; b.classList.remove('on'); });
  document.querySelectorAll('.reading').forEach(x => x.classList.remove('reading'));
}
// parts: [words, element to mark while they are read]
function readAloud(button, parts) {
  const again = button.classList.contains('on');
  stopReading(); if (again) return;
  document.querySelectorAll('audio,video').forEach(x => x.pause());
  const id = run;
  button.textContent = '停止朗讀'; button.classList.add('on');
  (function read(k) {
    if (id !== run) return;
    document.querySelectorAll('.reading').forEach(x => x.classList.remove('reading'));
    if (k >= parts.length) return stopReading();
    const [words, mark] = parts[k];
    if (mark) { mark.classList.add('reading'); mark.scrollIntoView({block: 'nearest'}); }
    const u = new SpeechSynthesisUtterance(words);
    u.lang = 'zh-TW'; u.rate = .8; u.onend = () => read(k + 1); u.onerror = () => { if (id === run) stopReading(); };
    speech.speak(u);
  })(0);
}
$('say').hidden = !speech;
$('say').onclick = () => readAloud($('say'), [[$('year').textContent], [$('title').textContent], ...[...$('text').children].map(p => [p.textContent, p])]);

/* ---- moving around ---- */
function showEvent(k) {
  stopReading(); current = last = k;
  const e = E[k], has = M.attachments(e, MEDIA);
  $('home').hidden = true; $('one').hidden = false; document.body.classList.remove('at-home');
  $('count').textContent = `第 ${k + 1} 件，共 ${E.length} 件` + (k === 0 ? '（第一件）' : k === E.length - 1 ? '（最後一件）' : '');
  $('year').replaceChildren(...years(M.when(e))); $('title').textContent = e.title;
  $('text').replaceChildren(...M.lines(e).map(s => make('p', {className: 't', textContent: s})));
  $('source').textContent = e.source && e.source !== '未註明' ? '資料來源：' + e.source : '';
  showPhotos(has.photos); showVoices(has.voices);
  $('others').hidden = !has.others.length; $('others').replaceChildren(...has.others.map(card));
  [...$('bar').children].forEach((x, n) => x.classList.toggle('on', n <= k));
  for (const [id, to] of [['prev', k - 1], ['next', k + 1]]) { $(id).hidden = !E[to]; if (E[to]) $(id).href = address(to); }
  SiteMenu.mark(M.decade(e)); document.title = `${M.when(e)} ${e.title}｜${HOME_TITLE}`;
  scrollTo(0, 0); $('head').focus({preventScroll: true});
}
function showHome() {
  const from = current; stopReading(); current = -1;
  $('one').hidden = true; $('home').hidden = false; document.body.classList.add('at-home'); document.title = HOME_TITLE;
  for (const id of ['photos', 'clip', 'others']) $(id).replaceChildren();
  rows.forEach((r, n) => r.classList.toggle('last', n === last));
  if (from >= 0) { rows[from].scrollIntoView({block: 'center'}); rows[from].firstChild.focus({preventScroll: true}); }
  decadeOnScreen();
}
function follow() {
  // Links shared from the earlier version now live on the detailed page.
  if (/^#(read|clippings|filters)\b/.test(location.hash)) return location.replace('more.html' + location.hash);
  const k = E.findIndex((e, n) => address(n) === location.hash), decade = (/^#d(\d{4})$/.exec(location.hash) || [])[1];
  if (k >= 0) return showEvent(k);
  // Going back from an event returns to its row; choosing a decade in the menu goes to that decade.
  const toDecade = chosen || current < 0; chosen = pushed = false;
  showHome();
  if (decade && toDecade && $('d' + decade)) { $('d' + decade).scrollIntoView(); $('name' + decade).focus({preventScroll: true}); decadeOnScreen(); }
}
// The phone's own back button returns to the timeline, not to every page read before.
function open(k) {
  if (current < 0) { history.pushState(null, '', address(k)); pushed = true; } else history.replaceState(null, '', address(k));
  showEvent(k);
}
function home() {
  if (current < 0) scrollTo(0, 0);
  else if (pushed) history.back();
  else { history.replaceState(null, '', location.pathname + location.search); showHome(); }
}
$('list').onclick = e => { const a = e.target.closest('li a'); if (a && SiteMenu.plain(e)) { e.preventDefault(); open(+a.dataset.event); } };
SiteMenu.onLink($('prev'), () => open(current - 1));
SiteMenu.onLink($('next'), () => open(current + 1));
document.querySelectorAll('#back,.site-header a[href="index.html"]').forEach(a => SiteMenu.onLink(a, home));
$('decadeNav').addEventListener('click', e => { if (e.target.closest('a') && SiteMenu.plain(e)) { stopReading(); chosen = true; } });
// Not popstate: the browser clears the focus between popstate and hashchange.
addEventListener('hashchange', follow);
history.scrollRestoration = 'manual';
// Some browsers keep talking after the page is left.
addEventListener('pagehide', stopReading);
follow();
