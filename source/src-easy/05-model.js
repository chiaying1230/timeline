/* Pure helpers for the timeline on the front page; shared with the tests. */
const EasyModel = (() => {
  const year = e => +e.date.slice(0, 4);
  const decade = e => Math.floor(year(e) / 10) * 10;
  // Known dates first; events with only a year go last within that year.
  const key = e => e.date.slice(0, 4) + (e.date.length > 4 ? e.date.slice(4) : '~');
  const order = events => events.map((e, i) => [e, i]).sort((a, b) => key(a[0]) < key(b[0]) ? -1 : key(a[0]) > key(b[0]) ? 1 : a[1] - b[1]).map(x => x[0]);
  const when = e => e.when || year(e) + ' 年';
  const title = e => e.plain || e.title;
  // [id, stamp, name, tracks of the sheet]
  const KINDS = [['law', '法', '法律', ['law']], ['news', '報', '報紙', ['news']], ['lit', '研', '研究', ['lit']], ['test', '評', '評量', ['iq', 'ab']], ['people', '數', '人數', ['people']], ['voice', '話', '當事人故事', ['voice']]];
  const kind = e => { const k = KINDS.find(k => k[3].includes(e.track)); return {id: k[0], stamp: k[1], name: k[2]}; };

  /* ---- what is shown ---- */
  const split = s => s.split('\n').map(x => x.trim()).filter(Boolean);
  // Simple: the new column first, then the easy text; without it, the first part of the summary, one sentence per line.
  function lines(e) {
    if (e.happened) return split(e.happened);
    if (e.easy) return split(e.easy);
    const plain = e.summary.replace(/用詞：[\s\S]*$/, '').trim() || e.summary;
    return (plain.match(/[^。！？\n]+[。！？]?/g) || [plain]).map(s => s.trim()).filter(Boolean);
  }
  // Complete: the whole summary. Words of the time get their quotation marks here; the sheet stays as it is.
  function full(e) {
    const text = e.track === 'news' ? e.summary.replace(/用詞：([^；。]+)/, (_, w) => '用詞：' + OldWords.list(w.split('、'))) : e.summary;
    return [...split(text), ...(e.matters ? ['為什麼重要：' + e.matters] : [])];
  }

  /* ---- finding ---- */
  // Same length in, same length out, so that a place found here is the place in the text shown.
  const fold = s => String(s).toLowerCase().replace(/台/g, '臺').replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 65248));
  const words = query => fold(query.normalize('NFKC')).split(/[\s、，,]+/).filter(Boolean);
  const hay = e => fold([year(e), e.title, e.plain, e.easy, e.happened, e.matters, e.summary, e.source].filter(Boolean).join('\n'));
  // wanted: {words, kinds, decade}; an empty part asks for nothing.
  const matches = (e, wanted) => (!wanted.kinds.length || wanted.kinds.includes(kind(e).id)) && (!wanted.decade || decade(e) === wanted.decade) && wanted.words.every(w => hay(e).includes(w));
  // "1990 年" with ["90"] → [["19", false], ["90", true], [" 年", false]]
  function marks(text, found) {
    const low = fold(text), on = Array(text.length).fill(false);
    for (const w of found) for (let i = low.indexOf(w); i >= 0; i = low.indexOf(w, i + 1)) on.fill(true, i, i + w.length);
    const out = [];
    for (let i = 0; i < text.length; i++) if (out.length && out[out.length - 1][1] === on[i]) out[out.length - 1][0] += text[i]; else out.push([text[i], on[i]]);
    return out;
  }

  /* ---- pictures, sound and words ---- */
  // Under a picture: the newspaper and the date in words; for anything else, what the sheet gives as its source.
  function caption(e) {
    const m = e.track === 'news' && /^(.+?)[，,]\s*(\d{4})-(\d\d)-(\d\d)$/.exec(e.source);
    return m ? `${m[1]}，${m[2]} 年 ${+m[3]} 月 ${+m[4]} 日` : e.source === '未註明' ? '' : e.source;
  }
  const SPEAKERS = [['self', '智能障礙者'], ['teacher', '教育工作者']];
  function attachments(event, media) {
    const mine = media.filter(m => m.events.includes(event.id));
    // The picture named in the row of the event itself.
    if (event.image) mine.unshift({kind: event.track === 'news' ? 'clip' : 'photo', title: title(event), alt: event.imageAlt, caption: caption(event), credit: '', text: '', speaker: '', length: '', thumb: '', sign: '', segments: [], link: event.image});
    return {
      voices: SPEAKERS.map(([id, name]) => ({id, name, items: mine.filter(m => m.speaker === id)})).filter(g => g.items.length),
      others: mine.filter(m => !m.speaker)
    };
  }
  // Samples stand in only for events that have nothing of their own yet.
  const withSamples = (events, media, samples) => [...media, ...samples.filter(s => {
    const e = events.find(e => s.events.includes(e.id));
    return e && !e.image && !media.some(m => m.events.includes(e.id));
  }).map(s => ({...s, sample: true}))];
  const SAMPLE_NAMES = {photo: '示意圖', video: '示範影片', audio: '示範錄音'};
  const MEDIA_NAMES = [['photo', '照片'], ['clip', '剪報'], ['video', '影片'], ['audio', '錄音'], ['text', '文字']];
  // The one item that stands for all of them beside the event, and the words that go with it.
  function tile(has) {
    const all = [...has.voices.flatMap(g => g.items), ...has.others], kinds = MEDIA_NAMES.filter(([id]) => all.some(m => m.kind === id)).map(([id, name]) => [id, all.find(m => m.kind === id).sample ? SAMPLE_NAMES[id] : name]);
    if (!all.length) return null;
    const [id, name] = kinds[0], item = all.find(m => m.kind === id), names = kinds.map(k => k[1]);
    return {item, note: [name, item.length].filter(Boolean).join(' ') + (all.length > 1 ? `，共 ${all.length} 件` : ''),
      name: '打開' + (names.length > 1 ? names.slice(0, -1).join('、') + '和' + names[names.length - 1] : names[0])};
  }
  // Lines of at most 16 characters, broken after punctuation where possible and never before it.
  function wrap(text, size = 16) {
    const out = [];
    for (let rest = [...text.trim()]; rest.length;) {
      let n = Math.min(size, rest.length);
      if (rest.length > size) {
        const stop = rest.slice(0, size).findLastIndex(c => /[，。！？、；：,.!?]/.test(c));
        if (stop >= 5) n = stop + 1; else while (n > 1 && /[，。！？、；：」』）,.!?]/.test(rest[n])) n--;
      }
      out.push(rest.slice(0, n).join('').trim()); rest = rest.slice(n);
    }
    return out.filter(Boolean);
  }
  // Subtitles come from the transcript: two lines at a time, each for its share of the sentence.
  function subtitles(segments, duration) {
    const timed = segments.filter(s => s.time != null && s.text), out = [];
    timed.forEach((s, i) => {
      const long = [...s.text].length, end = timed[i + 1] ? timed[i + 1].time : Math.max(s.time + 1, Math.min(duration || Infinity, s.time + long * .4 + 1)), rows = wrap(s.text);
      let from = s.time;
      for (let k = 0; k < rows.length; k += 2) {
        const pair = rows.slice(k, k + 2), last = k + 2 >= rows.length, to = last ? end : from + (end - s.time) * pair.join('').length / rows.join('').length;
        out.push({from, to, lines: pair}); from = to;
      }
    });
    return out;
  }
  const clock = t => { t = Math.max(0, Math.floor(t || 0)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
  const size = bytes => bytes >= 1048576 ? (bytes / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(bytes / 1024)) + ' KB';
  return {year, decade, order, when, title, KINDS, kind, lines, full, words, matches, marks, caption, attachments, withSamples, tile, wrap, subtitles, clock, size, SPEAKERS};
})();
