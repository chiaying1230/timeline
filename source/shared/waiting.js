/* While the sheet loads: pale boxes of the same size as the page, laid out from the last known data.
   They appear only when loading takes a moment, and then stay long enough to be seen. Nothing moves. */
const Waiting = (() => {
  const DELAY = 300, SHOWN = 400;
  const root = document.documentElement, status = document.getElementById('waiting'), strip = document.getElementById('strip');
  const page = document.getElementById('page'), blank = page.cloneNode(true), title = document.title;
  let timer = 0, since = 0;
  // preview(): draws the page without listening or saving anything.
  function begin(preview) {
    timer = setTimeout(() => {
      status.textContent = '年表正在打開，請等一下';
      page.inert = strip.inert = true;
      try { preview(); root.classList.add('sheet-slow'); } catch {}
      since = performance.now();
    }, DELAY);
  }
  // Puts back the untouched page, so the real one starts clean. Returns where the reader had scrolled to.
  async function end() {
    clearTimeout(timer);
    if (!since) return 0;
    await new Promise(done => setTimeout(done, Math.max(0, SHOWN - (performance.now() - since))));
    const y = scrollY;
    page.replaceWith(blank); strip.inert = false; document.title = title; status.textContent = '';
    root.classList.remove('sheet-slow');
    return y;
  }
  return {begin, end};
})();
