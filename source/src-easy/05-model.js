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
  // Does the title, the text or the list of words used hold a word that hurts today? The lists are in site-config.json.
  const hurts = (e, words, notWords = []) => {
    const all = notWords.reduce((s, w) => s.split(w).join(' '), [e.title, e.plain, e.easy, e.happened, e.matters, e.summary].join('\n'));
    return words.some(w => all.includes(w));
  };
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
  return {year, decade, order, when, title, lines, hurts, caption, attachments, SPEAKERS};
})();
