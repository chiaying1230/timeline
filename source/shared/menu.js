/* Shared by both pages: the sample notice, the skip link, the size of the text and the strip of decades. */
const SiteMenu = (() => {
  let strip, nav, shown = null, watched = null;
  document.getElementById('sample').hidden = !SITE_CONFIG.sample;
  // Plain clicks may be handled in the page; Ctrl, Shift and middle clicks keep opening new tabs.
  const plain = e => !(e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey);
  const onLink = (link, act) => link.addEventListener('click', e => { if (plain(e)) { e.preventDefault(); act(e); } });
  // Keep the address: it says which event or which list is open.
  const skip = document.querySelector('.skip');
  onLink(skip, () => { const to = document.querySelector(skip.hash); to.focus({preventScroll: true}); to.scrollIntoView(); });
  // Two or three buttons of which one is pressed; the choice is kept in this browser.
  function choice(box, key, fallback, use) {
    const buttons = [...box.querySelectorAll('button')], value = b => Object.values(b.dataset)[0], name = 'history-timeline.' + key;
    const set = v => { buttons.forEach(b => b.setAttribute('aria-pressed', String(value(b) === v))); use(v); };
    box.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; set(value(b)); try { localStorage.setItem(name, value(b)); } catch {} });
    let saved = null; try { saved = localStorage.getItem(name); } catch {}
    set(buttons.some(b => value(b) === saved) ? saved : fallback);
  }
  choice(document.getElementById('sizes'), 'size', '1', v => document.documentElement.style.setProperty('--size', v));
  // Fade the edge that hides more decades.
  function edges() {
    strip.classList.toggle('more-left', nav.scrollLeft > 2);
    strip.classList.toggle('more-right', nav.scrollLeft < nav.scrollWidth - nav.clientWidth - 2);
  }
  function reveal() {
    const a = nav.querySelector('[aria-current]');
    if (a) nav.scrollLeft = a.offsetLeft - (nav.clientWidth - a.offsetWidth) / 2;
    edges();
  }
  const resized = new ResizeObserver(() => reveal());
  // The year digits get wider when their font arrives.
  document.fonts.addEventListener('loadingdone', () => { if (nav) reveal(); });
  // note(decade): a few words after the year, such as the number of events.
  function fill(decades, href, note) {
    // The page may have been replaced since the last time (see waiting.js).
    strip = document.getElementById('strip'); nav = document.getElementById('decadeNav');
    if (watched !== nav) { resized.disconnect(); resized.observe(nav); nav.addEventListener('scroll', edges, {passive: true}); watched = nav; }
    nav.replaceChildren(...decades.map(d => {
      const a = document.createElement('a'), box = document.createElement('span'), words = note ? note(d) : '';
      a.href = href(d); a.dataset.decade = d; box.append(d);
      if (words) { const small = document.createElement('small'); small.textContent = words; box.append(small); }
      a.append(box); a.setAttribute('aria-label', d + ' 年代' + (words ? '，' + words : ''));
      return a;
    }));
    const now = shown; shown = null; edges();
    if (now !== null) mark(now);
  }
  function mark(decade) {
    if (decade === shown) return;
    shown = decade;
    for (const a of nav.children) if (+a.dataset.decade === decade) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
    reveal();
  }
  return {fill, mark, plain, onLink, choice};
})();
