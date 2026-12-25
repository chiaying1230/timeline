/* Pure reading/filtering rules. Shared with the dependency-free model tests. */
const ReaderData = (() => {
  // First-person stories are offered as a type once the sheet has one.
  const types = Object.keys(TRACKS).filter(t => t !== 'voice' || EV.some(e => e.track === t));
  const decades = [...new Set(EV.map(e => e.dec))].sort((a,b) => a-b);
  const terms = [...new Set(NEWS.flatMap(n => n.wg))].sort((a,b) => a.localeCompare(b,'zh-Hant'));
  // Five periods. Each line restates dated events or figures already in the timeline.
  const chapterList = [
    {from:1962, intro:'1967 年，報紙報導特殊教育法草案。'},
    {from:1981, intro:'1981 年，法規寫明用智力測驗或適應行為量表來鑑定。1987 年，特殊教育法施行細則把智能障礙分成三類。'},
    {from:1990, intro:'1990 年，殘障福利法把「智能不足」改稱「智能障礙者」。1997 年，特殊教育法改稱「智能障礙」。'},
    {from:2002, intro:'2002 年，訂立學生的鑑定標準。2010 年，智能障礙學生有 26,059 人，是最多的一年。'},
    {from:2011, intro:'2014 年底，全臺灣的智能障礙者有 100,588 人。2024 年，智能障礙學生有 16,800 人。'}
  ];
  const chapterAt = year => Math.max(0, chapterList.findLastIndex(c => c.from <= year));
  // How newspapers named and saw the group in each period: top three by share of clippings.
  const topShares = (keys,count,total) => keys.map(key => ({key, share: total ? Math.round(100*count(key)/total) : 0}))
    .sort((a,b) => b.share-a.share).slice(0,3).filter(x => x.share >= 5);
  const chapters = chapterList.map((c,i) => {
    const clips = NEWS.filter(n => chapterAt(n.y) === i), next = chapterList[i+1];
    const words = topShares(terms.filter(w => w !== '其他用詞'), w => clips.filter(n => n.wg.includes(w)).length, clips.length).map(x => ({word:x.key, share:x.share}));
    const judged = clips.filter(n => n.v && n.v !== '無');
    const views = topShares([...new Set(judged.map(n => n.v))], v => judged.filter(n => n.v === v).length, judged.length).map(x => ({word:x.key, share:x.share}));
    return {...c, index:i, years:`${c.from}–${next ? next.from-1 : '今天'}`, clips:clips.length, words, views, events:EV.filter(e => chapterAt(e.y) === i).length};
  });
  // Plain words for the research categories, written from the clippings filed under each one.
  const glosses = {
    '沈重負擔/同情憐憫':'把照顧智能障礙者寫成很重的負擔，或把他們寫得很可憐。',
    '肯定障礙者(學習能力、成就)':'寫出智能障礙者學得會、做得到。',
    '倡議':'替智能障礙者和家人爭取權利或服務。',
    '家人/專業人員犧牲奉獻':'稱讚家人、老師或照顧的人付出很多。',
    '期待正常化/健全主義':'把「沒有障礙」當成標準，希望智能障礙者變得和一般人一樣。',
    '排斥障礙者':'有人不接受、嘲笑或看不起智能障礙者。',
    '慈善':'大家捐錢、捐東西或做善事來幫忙。',
    '優生保健':'談怎麼預防生下有障礙的孩子。',
    '家長拒絕標籤':'家長不希望孩子被叫做「智能不足」，怕別人看不起。',
    '勵志激勵':'用智能障礙者的故事鼓勵大家。',
    '從抗拒到接受':'家人或別人一開始不接受，後來接受了。',
    '無':'這篇沒有明顯的看法。',
    '社會事件':'犯罪、意外、走失這一類的新聞。',
    '政策公告及回應':'政府或學校公布的做法，和大家的反應。',
    '活動集錦':'比賽、表演、課程、募款這一類的活動。',
    '障礙者/家庭故事':'智能障礙者和家人的故事。',
    '專家學者':'醫生、老師或研究者說的話。',
    '表揚':'稱讚老師、照顧的人或善心人士。',
    '誤判':'有人被當成智能障礙，其實不是。',
    '善心人士/志工經驗分享':'來幫忙的人說自己的經驗。',
    '藝術創作':'畫畫、戲劇、書這一類的作品。',
    '用診斷罵人':'用「智能不足」這類的詞罵人或開玩笑。'
  };
  const gloss = term => glosses[term] || '';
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
  // Both pages show the title written in the sheet, or its plain version once there is one.
  const title=e=>e.plain||e.title;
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
      open:Array.isArray(value.open)?[...new Set(value.open)].filter(id=>list.some(e=>e.id===id)):[],view:value.view==='timeline'?'timeline':'list'};
  }
  function encodeReading(value) {
    const s=readingState(value),p=new URLSearchParams();
    p.set('d',s.filters.decades.join(','));p.set('t',s.filters.types.join(','));
    if(s.filters.terms.length)p.set('w',JSON.stringify(s.filters.terms));
    if(s.anchor)p.set('at',s.anchor);if(s.open.length)p.set('open',s.open.join(','));
    p.set('view',s.view);return p.toString();
  }
  function decodeReading(query) {
    const p=new URLSearchParams(query);let terms=[];
    try{terms=JSON.parse(p.get('w')||'[]');}catch{}
    return readingState({filters:{decades:(p.get('d')||'').split(',').filter(Boolean),types:p.has('t')?p.get('t').split(','):types,terms},anchor:p.get('at'),open:(p.get('open')||'').split(','),view:p.get('view')});
  }
  return {types,chapters,chapterOf,gloss,decades,terms,defaults,clone,onlyNews,normalize,order,ordered,acceptsNews,filterEvents,filterNews,nearest,title,easy,lead,date,summary,searchEvents,readingState,encodeReading,decodeReading};
})();
