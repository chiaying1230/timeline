/* The cover: what the clippings of each decade called people with intellectual disability.
   COVER comes from the 738 clippings when the site is built: {decade: {total, counts: [n, n, n, n]}}. */
const Cover = (() => {
  const WORDS = ['白痴／低能', '智能不足', '智障', '智能障礙'];
  const SAY = {
    1960: '1960 年代，「白痴」「低能」最多，「智能不足」也很多。',
    1970: '1970 年代，大多寫「智能不足」。',
    1980: '1980 年代，幾乎都寫「智能不足」。',
    1990: '1990 年代，「智能不足」還是最多，「智障」也變多了。',
    2000: '2000 年代，「智能障礙」變成最多。',
    2010: '2010 年代，大多寫「智能障礙」，「智障」變少了。',
    2020: '2020 年代，還是大多寫「智能障礙」。'
  };
  const HOLD = 3500, decades = Object.keys(COVER).map(Number), last = decades.length - 1;
  const share = (d, k) => COVER[d].counts[k] / COVER[d].total, percent = x => Math.round(x * 100) + '%';
  let now = 0, timer = 0, playing = false, turn = 0;

  const rows = WORDS.map(w => {
    const word = make('span', {className: 'word', textContent: w.split('／').map(x => `「${x}」`).join('')}), number = make('b');
    $('coverWords').append(make('li', {}, word, number));
    return {word, number};
  });
  const buttons = decades.map((d, i) => {
    const b = make('button', {type: 'button', textContent: String(d).slice(2)});
    b.setAttribute('aria-label', d + ' 年代');
    b.onclick = () => { stop(); $('coverSay').setAttribute('aria-live', 'polite'); show(i); };
    return b;
  });
  $('coverYears').append(...buttons);
  const cell = (tag, text, scope) => { const c = make(tag, {textContent: text}); if (scope) c.scope = scope; return c; };
  $('coverTable').append(make('caption', {className: 'sr-only', textContent: '每個年代用到這個稱呼的剪報，占那個年代全部剪報的比例'}),
    make('thead', {}, make('tr', {}, cell('th', '年代（剪報篇數）', 'col'), ...WORDS.map(w => make('th', {scope: 'col'}, ...OldWords.nodes(OldWords.quote(w)))))),
    make('tbody', {}, ...decades.map(d => make('tr', {}, cell('th', `${d}（${COVER[d].total} 篇）`, 'row'), ...WORDS.map((w, k) => cell('td', percent(share(d, k))))))));
  const few = decades.filter(d => COVER[d].total < 30);
  $('coverNote').textContent = `數字來自 ${decades.reduce((n, d) => n + COVER[d].total, 0)} 篇剪報，不是當時全部的報紙。一篇剪報可能用到不只一個詞，所以加起來會超過 100%。`
    + (few.length ? `${few.join('、')} 年代只有 ${Math.min(...few.map(d => COVER[d].total))} 到 ${Math.max(...few.map(d => COVER[d].total))} 篇，只能參考。` : '');

  function show(i) {
    now = i; const d = decades[i], top = Math.max(...COVER[d].counts);
    $('coverYear').textContent = d;
    rows.forEach((r, k) => {
      r.word.style.transform = `scale(${(1 + .6 * share(d, k)).toFixed(3)})`; r.number.textContent = percent(share(d, k));
      r.word.parentNode.className = COVER[d].counts[k] === top ? (k === 3 ? 'top ours' : 'top') : '';
    });
    $('coverSay').replaceChildren(...OldWords.nodes(SAY[d]));
    buttons.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
  }
  function face() { $('coverPlay').textContent = playing ? '暫停' : '播放'; $('coverPlay').classList.toggle('on', playing); }
  function stop() { turn++; clearTimeout(timer); if (playing && Voice.speech) Voice.speech.cancel(); playing = false; face(); }
  // aloud: only after someone pressed 播放. The next decade waits until the sentence is finished.
  function play(aloud) {
    const mine = ++turn; playing = true; face();
    $('coverSay').setAttribute('aria-live', aloud && Voice.speech ? 'off' : aloud ? 'polite' : 'off');
    (function step() {
      let waiting = aloud && Voice.speech ? 2 : 1;
      const next = () => { if (mine !== turn || --waiting) return; if (now === last) return stop(); show(now + 1); step(); };
      timer = setTimeout(next, HOLD);
      if (waiting === 2) Voice.speak([[SAY[decades[now]]]], next);
    })();
  }
  $('coverPlay').onclick = () => {
    if (playing) return stop();
    Voice.stop(); quiet('cover'); if (now === last) show(0); play(true);
  };
  document.addEventListener('quiet', e => { if (e.detail !== 'cover' && playing) stop(); });
  addEventListener('pagehide', stop);
  // Once, without sound, unless the device asks for less movement.
  if (calm()) show(last);
  else { show(0); timer = setTimeout(() => play(false), 1000); }
  face();
  return {SAY, stop};
})();
