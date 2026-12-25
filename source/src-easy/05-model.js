/* Pure helpers for the easy timeline; shared with the tests. */
const EasyModel = (() => {
  const year = e => +e.date.slice(0, 4);
  const decade = e => Math.floor(year(e) / 10) * 10;
  // Known dates first; events with only a year go last within that year.
  const key = e => e.date.slice(0, 4) + (e.date.length > 4 ? e.date.slice(4) : '~');
  const order = events => events.map((e, i) => [e, i]).sort((a, b) => key(a[0]) < key(b[0]) ? -1 : key(a[0]) > key(b[0]) ? 1 : a[1] - b[1]).map(x => x[0]);
  const when = e => e.when || year(e) + ' 年';
  const title = e => e.plain || e.title;
  // What happened, line by line: the new column first, then the easy text; without it, the first part of the summary, one sentence per line.
  function lines(e) {
    if (e.happened) return e.happened.split('\n').map(s => s.trim()).filter(Boolean);
    if (e.easy) return e.easy.split('\n').map(s => s.trim()).filter(Boolean);
    const plain = e.summary.replace(/用詞：[\s\S]*$/, '').trim() || e.summary;
    return (plain.match(/[^。！？\n]+[。！？]?/g) || [plain]).map(s => s.trim()).filter(Boolean);
  }
  // Under a picture: the newspaper and the date in words; for anything else, what the sheet gives as its source.
  function caption(e) {
    const m = e.track === 'news' && /^(.+?)[，,]\s*(\d{4})-(\d\d)-(\d\d)$/.exec(e.source);
    return m ? `${m[1]}，${m[2]} 年 ${+m[3]} 月 ${+m[4]} 日` : e.source === '未註明' ? '' : e.source;
  }
  const SPEAKERS = [['self', '智能障礙者'], ['teacher', '教育工作者']];
  function attachments(event, media) {
    const mine = media.filter(m => m.events.includes(event.id));
    return {
      voices: SPEAKERS.map(([id, name]) => ({id, name, items: mine.filter(m => m.speaker === id)})).filter(g => g.items.length),
      others: mine.filter(m => !m.speaker && ['audio', 'video', 'text'].includes(m.kind))
    };
  }
  // Every text the event's page shows, including recordings and words that open with a button. Codes that are not shown do not count.
  const shown = (e, {voices, others}) => [title(e), ...lines(e), e.matters, e.source, ...(e.image ? [e.imageAlt] : []),
    ...[...voices.flatMap(g => g.items), ...others].flatMap(m => [m.title, m.text, m.caption, m.credit, ...m.segments.flatMap(s => [s.text, s.translation])])].filter(Boolean);
  // Do they hold a word that hurts today? The lists are in site-config.json.
  const hurts = (texts, words, notWords = []) => {
    const all = notWords.reduce((s, w) => s.split(w).join(' '), texts.join('\n'));
    return words.some(w => all.includes(w));
  };
  return {year, decade, order, when, title, lines, caption, attachments, shown, hurts, SPEAKERS};
})();
