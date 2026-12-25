/* Shared by both pages: the sample notice, the skip link and the strip of decades. */
const SiteMenu = (() => {
  const strip = document.getElementById('strip'), nav = document.getElementById('decadeNav');
  let shown = null;
  document.getElementById('sample').hidden = !SITE_CONFIG.sample;
  // Plain clicks may be handled in the page; Ctrl, Shift and middle clicks keep opening new tabs.
  const plain = e => !(e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey);
  const onLink = (link, act) => link.addEventListener('click', e => { if (plain(e)) { e.preventDefault(); act(e); } });
  // Keep the address: it says which event or which list is open.
  onLink(document.querySelector('.skip'), () => { const content = document.getElementById('content'); content.focus({preventScroll: true}); content.scrollIntoView(); });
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
  nav.addEventListener('scroll', edges, {passive: true});
  new ResizeObserver(reveal).observe(nav);
  // The year digits get wider when their font arrives.
  document.fonts.addEventListener('loadingdone', reveal);
  function fill(decades, href) {
    nav.replaceChildren(...decades.map(d => {
      const a = document.createElement('a');
      a.href = href(d); a.dataset.decade = d; a.append(document.createElement('span')); a.firstChild.textContent = d; a.setAttribute('aria-label', d + ' 年代');
      return a;
    }));
    shown = null; edges();
  }
  function mark(decade) {
    if (decade === shown) return;
    shown = decade;
    for (const a of nav.children) if (+a.dataset.decade === decade) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    reveal();
  }
  return {fill, mark, plain, onLink};
})();
