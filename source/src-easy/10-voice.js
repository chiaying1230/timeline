/* Reading aloud with the voice of the device. Only one thing makes sound at a time: whoever starts
   sends 'quiet' and everything else stops. */
const M = EasyModel, $ = id => document.getElementById(id);
const make = (tag, props = {}, ...children) => { const n = Object.assign(document.createElement(tag), props); n.append(...children); return n; };
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const quiet = who => document.dispatchEvent(new CustomEvent('quiet', {detail: who}));

const Voice = (() => {
  const speech = window.speechSynthesis;
  let run = 0;
  function stop() {
    run++; if (speech) speech.cancel();
    document.querySelectorAll('.say.on').forEach(b => { b.textContent = '唸給我聽'; b.classList.remove('on'); });
    document.querySelectorAll('.reading').forEach(x => x.classList.remove('reading'));
  }
  // parts: [words, element to mark while they are read]
  function speak(parts, done) {
    const id = run;
    (function next(k) {
      if (id !== run) return;
      document.querySelectorAll('.reading').forEach(x => x.classList.remove('reading'));
      if (k >= parts.length) return done();
      const [words, mark] = parts[k];
      if (mark) { mark.classList.add('reading'); mark.scrollIntoView({block: 'nearest'}); }
      const u = new SpeechSynthesisUtterance(words);
      u.lang = 'zh-TW'; u.rate = .8; u.onend = () => next(k + 1); u.onerror = () => { if (id === run) done(); };
      speech.speak(u);
    })(0);
  }
  // A button that reads and, pressed again, stops.
  function read(button, parts) {
    const again = button.classList.contains('on');
    stop(); if (again) return;
    quiet('voice');
    button.textContent = '停止朗讀'; button.classList.add('on');
    speak(parts, stop);
  }
  function button(parts, label) {
    const b = make('button', {type: 'button', className: 'btn icon say', textContent: '唸給我聽', hidden: !speech});
    if (label) b.setAttribute('aria-describedby', label);
    b.onclick = () => read(b, parts());
    return b;
  }
  document.addEventListener('quiet', e => { if (e.detail !== 'voice' && e.detail !== 'cover') stop(); });
  // Some browsers keep talking after the page is left.
  addEventListener('pagehide', stop);
  $('sayOpen').hidden = !speech;
  $('sayOpen').onclick = () => read($('sayOpen'), [[document.querySelector('h1').textContent], ...[...$('lead').children].map(p => [p.textContent, p])]);
  return {speech, stop, speak, button};
})();
// 說明：簡單｜完整. The timeline draws itself again when it hears 'detail'.
SiteMenu.choice($('details'), 'detail', 'simple', v => { document.documentElement.dataset.detail = v; document.dispatchEvent(new Event('detail')); });
