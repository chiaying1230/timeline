/* The pictures, recordings and films of one event. Nothing here is made before someone opens it. */
const MediaBox = (() => {
  const pressed = (b, on) => b.setAttribute('aria-pressed', String(on));
  const push = (text, act, extra = '') => { const b = make('button', {type: 'button', className: 'btn ' + extra, textContent: text}); b.onclick = act; return b; };
  // Files in this site can tell their size without being loaded.
  async function weigh(src, show) {
    if (/^https?:/.test(src)) return;
    try { const r = await fetch(src, {method: 'HEAD'}), n = +r.headers.get('content-length'); if (r.ok && n) show(M.size(n)); } catch {}
  }
  function picture(src, alt, backup) {
    const img = make('img', {alt, loading: 'lazy', referrerPolicy: 'no-referrer'});
    img.onerror = () => { if (backup) { img.src = backup; backup = ''; } else img.hidden = true; };
    img.src = src; return img;
  }
  const notes = m => [m.caption, m.credit].filter(Boolean).map(s => make('p', {className: 'small', textContent: s}));

  function photo(m) {
    const open = make('button', {type: 'button', className: 'scan'}, picture(m.link.src, m.alt, m.link.backup));
    open.setAttribute('aria-label', '看大圖：' + m.alt);
    open.onclick = () => {
      $('bigImage').src = m.link.src; $('bigImage').alt = m.alt; $('bigNote').textContent = m.caption || m.title;
      $('big').onclose = () => open.focus();
      $('big').onclick = e => { if (e.target === $('big')) $('big').close(); };
      $('big').showModal();
    };
    return make('figure', {}, open, make('figcaption', {}, ...notes(m)));
  }
  function embed(m) {
    const f = make('iframe', {title: m.title, allowFullscreen: true, referrerPolicy: 'strict-origin-when-cross-origin', className: m.kind === 'audio' ? 'sound' : ''});
    f.src = m.link.embed; return f;
  }
  const paragraphs = m => m.segments.filter(s => s.time == null).map(s => make('p', {textContent: [s.text, s.translation].filter(Boolean).join('　')}));

  function player(m) {
    const film = m.kind === 'video', p = make(film ? 'video' : 'audio', {preload: 'metadata', playsInline: true});
    p.setAttribute('aria-label', m.title);
    const box = make('div', {className: 'player'}), stage = make('div', {className: 'stage'}, p), line = make('p', {className: 'subtitle', hidden: true});
    line.setAttribute('aria-hidden', 'true'); // the transcript below holds the same words
    const time = make('span', {className: 'time'}), info = make('p', {className: 'small', textContent: m.length ? '長度 ' + m.length : ''});
    const timed = m.segments.filter(s => s.time != null);
    let cues = [], sign = null, subtitles = film;
    const together = act => { act(p); if (sign) act(sign); };
    const start = () => { quiet(p); p.play().catch(() => {}); if (sign && !sign.hidden) sign.play().catch(() => {}); };
    const go = push('播放', () => p.paused ? start() : p.pause(), 'icon play');
    const slow = push('慢慢說', () => { const on = p.playbackRate === 1; together(x => { x.playbackRate = on ? .75 : 1; }); pressed(slow, on); }); pressed(slow, false);
    const controls = make('div', {className: 'controls'}, go, push('從頭', () => { together(x => { x.currentTime = 0; }); start(); }), slow);
    if (timed.length && film) { const b = push('字幕', () => { subtitles = !subtitles; pressed(b, subtitles); tick(); }); pressed(b, true); controls.append(b); }
    if (m.sign) {
      sign = make('video', {preload: 'metadata', playsInline: true, muted: true, className: 'sign', src: m.sign}); sign.setAttribute('aria-label', '手語');
      const b = push('手語', () => { sign.hidden = !sign.hidden; pressed(b, !sign.hidden); if (sign.hidden) sign.pause(); else { sign.currentTime = p.currentTime; if (!p.paused) sign.play().catch(() => {}); } });
      pressed(b, true); stage.append(sign); controls.append(b);
      sign.onerror = () => { sign.remove(); b.remove(); sign = null; };
    }
    controls.append(time);
    // Each sentence of the transcript starts the recording there.
    const sentences = timed.map(s => push(s.text, () => { together(x => { x.currentTime = s.time; }); start(); }, 'sentence'));
    const script = timed.length ? [make('h5', {textContent: '說的話（按一句，就從那一句開始）'}), make('ol', {className: 'script'}, ...sentences.map((b, i) => make('li', {}, b, timed[i].translation ? make('p', {className: 'small', textContent: timed[i].translation}) : '')))] : [];
    function tick() {
      const t = p.currentTime, cue = subtitles && cues.find(c => t >= c.from && t < c.to), on = p.paused && !t ? -1 : timed.findLastIndex(s => t >= s.time - .05);
      line.hidden = !cue; if (cue) line.replaceChildren(...cue.lines.map(x => make('span', {textContent: x})));
      time.textContent = M.clock(t) + (isFinite(p.duration) ? '／' + M.clock(p.duration) : '');
      sentences.forEach((b, i) => { b.classList.toggle('reading', i === on); if (i === on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
      if (sign && !p.paused && !sign.hidden && Math.abs(sign.currentTime - t) > .3) sign.currentTime = t;
    }
    p.onplay = p.onpause = () => { go.textContent = p.paused ? '播放' : '暫停'; go.classList.toggle('on', !p.paused); if (sign && p.paused) sign.pause(); tick(); };
    p.ontimeupdate = p.onseeked = p.onended = tick;
    p.onloadedmetadata = () => { cues = M.subtitles(m.segments, p.duration); if (!m.length) info.prepend('長度 ' + M.clock(p.duration)); tick(); };
    p.onerror = () => box.replaceWith(m.link.embed ? embed(m) : make('p', {textContent: '現在打不開這一段。請晚一點再試。'}));
    p.src = m.link.src; weigh(m.link.src, s => info.append('，檔案 ' + s));
    stage.append(line);
    box.append(film ? stage : p, controls, info, ...script, ...paragraphs(m));
    return box;
  }
  function item(m) {
    const box = make('div', {className: 'item'}, make('h4', {textContent: m.title}));
    if (m.kind === 'photo' || m.kind === 'clip') box.append(photo(m));
    else if (m.kind === 'text') box.append(...m.text.split('\n').filter(s => s.trim()).map(s => make('p', {textContent: s})), ...notes(m));
    else if (m.link.src) box.append(player(m), ...notes(m));
    else box.append(embed(m), ...m.segments.map(s => make('p', {textContent: [s.text, s.translation].filter(Boolean).join('　')})), ...notes(m));
    return box;
  }
  function fill(box, has) {
    const order = ['photo', 'clip', 'video', 'audio', 'text'];
    box.replaceChildren(
      ...(has.voices.length ? [make('h4', {className: 'voices', textContent: '聽親身經歷的人說'})] : []),
      ...has.voices.flatMap(g => [make('p', {className: 'speaker', textContent: g.name}), ...g.items.map(item)]),
      ...[...has.others].sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind)).map(item));
  }
  const pause = (root, but) => root.querySelectorAll('audio,video').forEach(x => { if (x !== but) x.pause(); });
  function empty(box) { pause(box); box.replaceChildren(); }
  document.addEventListener('quiet', e => {
    pause(document, e.detail);
    // Players of other sites cannot be asked to pause, only started again.
    document.querySelectorAll('.media iframe').forEach(f => { f.src = f.src; });
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(document); Voice.stop(); Cover.stop(); } });
  addEventListener('pagehide', () => pause(document));

  // The small picture beside the event.
  const near = window.IntersectionObserver && new IntersectionObserver(list => list.forEach(x => { if (x.isIntersecting) { near.unobserve(x.target); x.target.src = x.target.dataset.src; } }), {rootMargin: '300px'});
  const youtube = m => { const id = m.link && /youtube-nocookie\.com\/embed\/([\w-]+)/.exec(m.link.embed || ''); return id ? `https://i.ytimg.com/vi/${id[1]}/hqdefault.jpg` : ''; };
  function tile({item: m, note, name}, title) {
    const b = make('button', {type: 'button', className: 'tile ' + m.kind}), src = m.thumb || (m.kind === 'photo' || m.kind === 'clip' ? m.link.src : youtube(m));
    b.setAttribute('aria-expanded', 'false'); b.setAttribute('aria-label', name + '：' + title);
    if (src) b.append(picture(src, '', m.link && m.link.backup));
    else if (m.kind === 'video' && m.link.src && near) { const v = make('video', {muted: true, playsInline: true, preload: 'metadata', tabIndex: -1}); v.dataset.src = m.link.src + '#t=0.1'; v.setAttribute('aria-hidden', 'true'); near.observe(v); b.append(v); }
    else if (m.kind === 'audio') b.append(make('span', {className: 'wave'}));
    else if (m.kind === 'text') b.append(make('span', {className: 'words', textContent: [...m.text].slice(0, 24).join('') + '…'}));
    if (m.kind === 'video') b.append(make('span', {className: 'triangle'}));
    b.append(make('span', {className: 'pill', textContent: note}));
    return b;
  }
  return {fill, empty, tile};
})();
