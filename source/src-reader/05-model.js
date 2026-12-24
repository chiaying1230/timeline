/* Pure reading/filtering rules. Shared with the dependency-free model tests. */
const ReaderData = (() => {
  // First-person stories are offered as a type once the sheet has one.
  const types = Object.keys(TRACKS).filter(t => t !== 'voice' || EV.some(e => e.track === t));
  const decades = [...new Set(EV.map(e => e.dec))].sort((a,b) => a-b);
  const terms = [...new Set(NEWS.flatMap(n => n.wg))].sort((a,b) => a.localeCompare(b,'zh-Hant'));
  // The history of the group, told in five periods. Edit titles and introductions here.
  const chapterList = [
    {from:1962, name:'開始設班', intro:'政府開始為智能障礙的孩子設立班級，也有人呼籲讓更多孩子上學。'},
    {from:1981, name:'寫進法律', intro:'法律開始規定怎麼判斷智能障礙，後來又分成輕度、中度、重度。家長也站出來陳情。'},
    {from:1990, name:'換了名字', intro:'法律把「智能不足」改成「智能障礙」。可是報紙改得比較慢，這段時間還是常用舊的名字。'},
    {from:2002, name:'開始談自己作主', intro:'有研究開始談「自我倡議」：智能障礙者自己說出想要什麼，自己做決定。'},
    {from:2011, name:'學生變少，人沒有變少', intro:'學校裡的智能障礙學生越來越少，但全臺灣還是有十萬人左右。'}
  ];
  const chapterAt = year => Math.max(0, chapterList.findLastIndex(c => c.from <= year));
  // Plain wording for the viewpoint codes in the clipping data.
  const viewNames = {'沈重負擔/同情憐憫':'可憐、是負擔','肯定障礙者(學習能力、成就)':'肯定他們的能力','倡議':'爭取權利','家人/專業人員犧牲奉獻':'讚揚照顧者的付出',
    '期待正常化/健全主義':'希望他們變得「正常」','排斥障礙者':'排斥他們','慈善':'慈善、做善事','優生保健':'優生保健','家長拒絕標籤':'家長拒絕標籤','勵志激勵':'勵志故事','從抗拒到接受':'從抗拒到接受'};
  // How newspapers named and saw the group in each period: top three by share of clippings.
  const topShares = (keys,count,total) => keys.map(key => ({key, share: total ? Math.round(100*count(key)/total) : 0}))
    .sort((a,b) => b.share-a.share).slice(0,3).filter(x => x.share >= 5);
  const chapters = chapterList.map((c,i) => {
    const clips = NEWS.filter(n => chapterAt(n.y) === i), next = chapterList[i+1];
    const words = topShares(terms.filter(w => w !== '其他用詞'), w => clips.filter(n => n.wg.includes(w)).length, clips.length).map(x => ({word:x.key, share:x.share}));
    const judged = clips.filter(n => n.v && n.v !== '無');
    const views = topShares([...new Set(judged.map(n => n.v))], v => judged.filter(n => n.v === v).length, judged.length).map(x => ({word:viewNames[x.key]||x.key, share:x.share}));
    return {...c, index:i, label:`第${'一二三四五六七八九'[i]}章`, years:`${c.from}–${next ? next.from-1 : '今天'}`, clips:clips.length, words, views, events:EV.filter(e => chapterAt(e.y) === i).length};
  });
  const chapterOf = e => chapters[chapterAt(e.y)];
  const defaults = () => ({decades:[], types:[...types], terms:[]});
  const clone = f => ({decades:[...f.decades],types:[...f.types],terms:[...f.terms]});
  const onlyNews = f => f.types.length===1 && f.types[0]==='news';
  function normalize(value={}) {
    const result={decades:[...new Set(value.decades||[])].map(Number).filter(d=>decades.includes(d)),
      types:[...new Set(value.types||[])].filter(t=>types.includes(t)),terms:[...new Set(value.terms||[])].filter(t=>terms.includes(t))};
    result.decades.sort((a,b)=>a-b);result.types.sort((a,b)=>types.indexOf(a)-types.indexOf(b));
    if(!onlyNews(result)) result.terms=[];
    return result;
  }
  function order(e) {
    if(e.precision==='year'||e.precision==='decade') return e.y+0.999;
    return e.y+((e.mo-1)*32+(e.precision==='month'?32:(e.dd||1)))/400;
  }
  const ordered = [...EV].sort((a,b)=>a.y-b.y||order(a)-order(b)||a.id.localeCompare(b.id));
  function acceptsNews(n,f) {return (!f.decades.length||f.decades.includes(n.dec))&&(!f.terms.length||n.wg.some(w=>f.terms.includes(w)));}
  function filterEvents(f) {return ordered.filter(e=>(!f.decades.length||f.decades.includes(e.dec))&&f.types.includes(e.track)&&(!onlyNews(f)||e.news!=null&&acceptsNews(NEWS[e.news],f)));}
  function filterNews(f,q='') {const query=q.trim().toLocaleLowerCase();return NEWS.filter(n=>acceptsNews(n,f)&&(!query||[n.t,n.o,...n.w,...n.wg,...n.p,n.v,n.v2].filter(Boolean).join(' ').toLocaleLowerCase().includes(query)));}
  function nearest(list,id) {if(!list.length)return null;const exact=list.find(e=>e.id===id);if(exact)return exact;const old=byId[id];if(!old)return list[0];return list.reduce((best,e)=>Math.abs(order(e)-order(old))<Math.abs(order(best)-order(old))?e:best,list[0]);}
  const names={n0:'本站最早收錄的剪報',n2:'教育局設班告家長書的報導',n60:'家長陳情的相關報導',n87:'使用「智障」用語的剪報',n737:'本站最後收錄的剪報（2022）'};
  function title(e) {if(names[e.id])return names[e.id];if(e.type==='lit'&&e.title.startsWith('第一篇'))return '本站收錄的'+e.title.replace('第一篇','首篇');return e.title;}
  function easy(e) {
    if(!e.easy&&e.news!=null){const n=NEWS[e.news];return [`${date(e)}，${n.o}刊出一篇報導。`,`整理的標題是「${n.t}」。`,...(n.wg.length?[`報紙當時的用詞：${n.wg.join('、')}。`]:[])];}
    const lines=(e.easy||e.summary).split('\n').filter(Boolean);
    if(e.type==='lit') return ['以下描述以本站收錄的研究資料為範圍。',...lines];
    return lines;
  }
  // One plain sentence for the closed card, so readers can tell what an event is before opening it.
  function lead(e,plain=true) {
    if(!e.easy&&e.news!=null){const n=NEWS[e.news];return `${n.o}的報導。`+(n.wg.length?`當時的用詞：${n.wg.join('、')}。`:'');}
    const lines=((plain&&e.easy)||e.summary).split('\n').filter(Boolean);let text='';
    for(const line of lines){text+=line;if(/[。！？]$/.test(line))break;}
    return text;
  }
  function date(e) {if(e.precision==='decade')return '約 '+(e.when||e.y+' 年代');if(e.precision==='year')return e.y+' 年（月日未詳）';if(e.precision==='month')return e.y+' 年 '+e.mo+' 月（日未詳）';return `${e.y} 年 ${e.mo} 月 ${e.dd} 日`;}
  function summary(f) {
    const allDecades = !f.decades.length || decades.every(decade => f.decades.includes(decade));
    const d = allDecades ? '全部年代' : f.decades.join('、') + ' 年代';
    const t=f.types.length===types.length?'全部類型':f.types.map(t=>TRACKS[t].name).join('、');
    return [d,t,f.terms.length?f.terms.join('、'):''].filter(Boolean).join('｜');
  }
  function searchEvents(list,query='') {
    const terms=query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
    return list.filter(e=>{const text=[e.y,title(e),e.title,e.summary,e.source,TRACKS[e.track].name].join(' ').toLocaleLowerCase();return terms.every(t=>text.includes(t));});
  }
  function readingState(value={}) {
    if(!value||typeof value!=='object')value={};
    const f=value.filters&&typeof value.filters==='object'?value.filters:defaults();
    const safe={decades:Array.isArray(f.decades)?f.decades:[],types:Array.isArray(f.types)?f.types:types,terms:Array.isArray(f.terms)?f.terms:[]};
    const filters=normalize(safe),list=filterEvents(filters);
    return {filters,anchor:nearest(list,typeof value.anchor==='string'?value.anchor:null)?.id||null,
      open:Array.isArray(value.open)?[...new Set(value.open)].filter(id=>list.some(e=>e.id===id)):[],view:value.view==='list'?'list':'timeline'};
  }
  function encodeReading(value) {
    const s=readingState(value),p=new URLSearchParams();
    p.set('d',s.filters.decades.join(','));p.set('t',s.filters.types.join(','));
    if(s.filters.terms.length)p.set('w',JSON.stringify(s.filters.terms));
    if(s.anchor)p.set('at',s.anchor);if(s.open.length)p.set('open',s.open.join(','));
    if(s.view==='list')p.set('view','list');return p.toString();
  }
  function decodeReading(query) {
    const p=new URLSearchParams(query);let terms=[];
    try{terms=JSON.parse(p.get('w')||'[]');}catch{}
    return readingState({filters:{decades:(p.get('d')||'').split(',').filter(Boolean),types:p.has('t')?p.get('t').split(','):types,terms},anchor:p.get('at'),open:(p.get('open')||'').split(','),view:p.get('view')});
  }
  return {types,chapters,chapterOf,decades,terms,defaults,clone,onlyNews,normalize,order,ordered,acceptsNews,filterEvents,filterNews,nearest,title,easy,lead,date,summary,searchEvents,readingState,encodeReading,decodeReading};
})();
