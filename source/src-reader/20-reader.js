/* Production reader: batch filters, stable horizontal event positions, inline media. */
(() => {
  // The preview (see waiting.js) only draws.
  const listen=(target,...rest)=>{if(!preview)target.addEventListener(...rest);};
  const D=ReaderData, el=id=>document.getElementById(id), all=(s,r=document)=>Array.from(r.querySelectorAll(s));
  const prefs=(()=>{try{return JSON.parse(localStorage.getItem('history-timeline.preferences.v1')||'{}');}catch{return {};}})();
  const state={applied:D.defaults(),draft:D.defaults(),hasRead:false,mode:'select',open:new Set(),anchor:null,scroll:0,pageScroll:0,query:'',limit:40,easy:prefs.easy!==false,large:!!prefs.large};
  let lastList=[], scrollFrame=0, saveTimer=0, restoring=false;
  // Everyone reads downwards by default; the side-scrolling layout stays available in the settings.
  const defaultView=()=>'list';
  state.view='timeline';state.newsAll=false;
  const progressKey='history-timeline.progress.v1';
  if('scrollRestoration' in history)history.scrollRestoration='manual';
  const modes={select:'selection',read:'reader',news:'newsLibrary'};
  const say=text=>{el('readerStatus').textContent=text;};
  function pauseAudio(root=document){all('audio,video',root).forEach(a=>a.pause());all('.media-frame iframe',root).forEach(f=>{f.src=f.src;});}
  function savePrefs(){try{localStorage.setItem('history-timeline.preferences.v1',JSON.stringify({easy:state.easy,large:state.large}));}catch{}}
  function applyPrefs(){document.documentElement.classList.toggle('large-text',state.large);all('.easy-section').forEach(n=>n.hidden=!state.easy);all('.event-lead').forEach(n=>n.innerHTML=(n.dataset.old?OldWords.html:String)(esc(state.easy?n.dataset.plain:n.dataset.full)));all('.full-description').forEach(n=>n.open=!state.easy);el('easyToggle').checked=state.easy;el('largeToggle').checked=state.large;}
  function capturePosition(){
    if(state.mode !== 'read') return;
    const viewport = el('timelineViewport');
    state.scroll = viewport.scrollLeft;
    state.pageScroll = window.scrollY;
    const items = all('#timeline>li');
    if(state.view === 'list'){
      // Read from just below the decade strip, which stays at the top of the window in this view.
      const line = Math.max(0, el('strip').getBoundingClientRect().bottom) + 48;
      if(el('timeline').getBoundingClientRect().top > line) return;
      const first = items.find(item => item.getBoundingClientRect().bottom > line);
      if(first) state.anchor = first.dataset.event;
      return;
    }
    const left = viewport.getBoundingClientRect().left + viewport.clientLeft;
    const selected = items.find(item => item.dataset.event === state.anchor)?.getBoundingClientRect();
    // Several events can share the last page. Keep a search or shared-link target there.
    if(selected && selected.left >= left - 1 && selected.right <= left + viewport.clientWidth + 1) return;
    const first = items.find(item => item.getBoundingClientRect().right > left + 1);
    if(first) state.anchor = first.dataset.event;
  }
  function mode(next,{history=true,focus=true,capture=true}={}) {
    if(capture)capturePosition();pauseAudio();state.mode=next;document.body.dataset.mode=next;
    Object.entries(modes).forEach(([key,id])=>el(id).hidden=key!==next);
    if(next==='news')el('navNews').setAttribute('aria-current','true');else el('navNews').removeAttribute('aria-current');if(next!=='read')SiteMenu.mark(null);
    if(history){const hash=next==='read'?'#read':next==='news'?'#clippings':'#filters';if(location.hash.split('?')[0]!==hash)window.history.pushState({reader:true},'',hash);writeLocation();}
    if(next==='read'){
      requestAnimationFrame(()=>{el('timelineViewport').scrollLeft=state.scroll;window.scrollTo(0,state.pageScroll);syncNav();});
      if(focus)el('readerTitle').focus({preventScroll:true});queueSave();
    } else if(next==='select'){syncPicker();window.scrollTo(0,0);if(focus)(state.hasRead?el('selectionTitle'):el('readAll')).focus({preventScroll:true});}
    else {window.scrollTo(0,0);if(focus)el('newsTitle').focus({preventScroll:true});}
  }
  function addChoice(container,id,label,key,kind,scope='filter'){
    const item=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.id=id;input.value=String(key);input.dataset[scope]=kind;item.append(input,document.createTextNode(label));container.append(item);
  }
  D.decades.forEach(d=>addChoice(el('decadeOptions'),'decade-'+d,d+' 年代',d,'decades'));
  D.types.forEach(t=>addChoice(el('typeOptions'),'type-'+t,TRACKS[t].name,t,'types'));
  D.terms.forEach((t,i)=>addChoice(el('wordOptions'),'word-'+i,t,t,'terms'));
  D.decades.forEach(d=>addChoice(el('quickDecades'),'quick-decade-'+d,d+' 年代',d,'decades','quickFilter'));
  D.types.forEach(t=>addChoice(el('quickTypes'),'quick-type-'+t,TRACKS[t].name,t,'types','quickFilter'));
  D.terms.forEach((term,index)=>addChoice(el('quickWords'),'quick-word-'+index,term,term,'terms','quickFilter'));
  function syncPicker(){
    const f=state.draft;all('[data-filter]',el('filterForm')).forEach(i=>i.checked=f[i.dataset.filter].includes(i.dataset.filter==='decades'?Number(i.value):i.value));
    el('wordField').hidden=!D.onlyNews(f);const matches=D.filterEvents(f), n=matches.length;el('filterPreview').textContent=n?('從 '+matches[0].y+' 年到 '+matches[n-1].y+' 年；第一件：'+D.title(matches[0])):'試著減少限制，或重設條件。';
    el('filterCount').textContent=!f.types.length?'請至少選取一種事件類型。':`符合 ${n} 件精選事件，共 ${EV.length} 件。`;
    el('applyButton').disabled=!f.types.length;
    el('applyButton').textContent=state.hasRead?'套用並繼續閱讀':'開始閱讀';
    el('cancelFilters').hidden=!state.hasRead;
    if(state.hasRead)el('rangeDetails').open=true;
    el('selectionTitle').textContent=state.hasRead?'調整閱讀範圍':'選擇閱讀範圍';
  }
  function edit(){el('quickFilters').open=true;el('quickFilters').querySelector('summary').focus();}
  el('filterForm').addEventListener('change',()=>{
    const value={decades:[],types:[],terms:[]};all('[data-filter]:checked',el('filterForm')).forEach(i=>value[i.dataset.filter].push(i.value));
    state.draft=D.normalize(value);syncPicker();
  });
  el('selectAllTypes').addEventListener('click',()=>{state.draft.types=[...D.types];state.draft.terms=[];syncPicker();});
  el('onlyNews').addEventListener('click',()=>{state.draft.types=['news'];syncPicker();say('已選取剪報，現在可以設定新聞用語。');});
  function commit(f,{focus=true}={}){
    capturePosition();
    const oldAnchor=state.anchor, changed=JSON.stringify(f)!==JSON.stringify(state.applied), first=!state.hasRead;
    state.applied=D.clone(f);state.hasRead=true;if(first)setView(defaultView());
    if(first||changed){pauseAudio();lastList=D.filterEvents(state.applied);renderTimeline(lastList);const target=first?lastList[0]:D.nearest(lastList,oldAnchor);state.anchor=target?.id||null;state.scroll=target?offsetFor(target.id):0;state.pageScroll=focus?0:window.scrollY;}
    const targetId=state.anchor;
    mode('read',{focus,capture:false});if(first||changed)requestAnimationFrame(()=>jump(targetId,{smooth:false}));say('');
  }
  el('filterForm').addEventListener('submit',e=>{e.preventDefault();if(state.draft.types.length)commit(state.draft);});
  SiteMenu.onLink(el('readAll'),()=>commit(D.defaults()));el('cancelFilters').addEventListener('click',()=>{state.draft=D.clone(state.applied);mode('read');});
  const KIND_LABEL={photo:'照片',clip:'剪報',audio:'錄音',video:'影片',text:'文字'};
  function mediaFor(event){return SHEET.media.filter(m=>m.events.includes(event.id));}
  const findMedia=id=>SHEET.media.find(m=>m.id===id);
  const srcOf=m=>m.link?m.link.src:m.src;
  const paragraphs=t=>String(t||'').split('\n').filter(Boolean).map(x=>`<p>${esc(x)}</p>`).join('');
  const clock=t=>(t>=3600?Math.floor(t/3600)+':'+String(Math.floor(t%3600/60)).padStart(2,'0'):Math.floor(t/60))+':'+String(Math.floor(t%60)).padStart(2,'0');
  const frame=(src,title,kind)=>`<div class="media-frame" data-frame="${kind}"><iframe src="${esc(src)}" title="${esc(title)}" loading="lazy" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>`;
  // player: id of an <audio>/<video> element that timed segments can seek; empty when playback is an embedded frame.
  function transcriptHtml(m,player){
    const segments=m.segments||[];if(!segments.length)return '';
    const translated=segments.some(s=>s.translation);
    return `<details class="transcript more"><summary>${translated?'閱讀逐字稿與中文對照':'閱讀逐字稿'}</summary><ol>${segments.map((s,i)=>{
      const timed=s.time!=null;
      const head=timed?(player?`<button type="button" data-seek="${s.time}" data-player="${player}">${clock(s.time)} 跳至此段</button>`:`<span class="transcript-time">${clock(s.time)}</span>`):'';
      return `<li${timed&&player?` data-audio="${player}" data-segment="${i}" data-start="${s.time}"`:''}>${head}${s.text?`<p>${esc(s.text)}</p>`:''}${s.translation?`<p class="translation">${esc(s.translation)}</p>`:''}</li>`;}).join('')}</ol></details>`;
  }
  function mediaHtml(event){
    const items=mediaFor(event);if(!items.length)return '';
    const title = '<h3>事件附件</h3>';
    const totals={},seen={};items.forEach(item=>totals[item.kind]=(totals[item.kind]||0)+1);
    const labels=items.map(item=>{seen[item.kind]=(seen[item.kind]||0)+1;return KIND_LABEL[item.kind]+(totals[item.kind]>1?' '+seen[item.kind]:'');});
    const selector = items.length > 1 ? `<div class="media-switch" role="group" aria-label="選擇附件">${items.map((item,index)=>`<button type="button" data-media-select="${esc(item.id)}" aria-pressed="${index===0}">${labels[index]}</button>`).join('')}</div>` : '';
    return `<section class="media-section" aria-label="事件附件">${title}${selector}${items.map((m,i)=>{
      const key=esc(event.id+'-'+m.id);
      const open=`data-kind="${esc(m.kind)}" data-media-panel="${esc(m.id)}"${i?' hidden':''}><h4>${esc(m.title)}</h4>`;
      const caption=`${m.caption?`<p class="media-caption">${esc(m.caption)}</p>`:''}${m.credit?`<p class="media-caption media-credit">來源與授權：${esc(m.credit)}</p>`:''}`;
      if(m.kind==='audio')return `<section class="media-item" ${open}<audio id="audio-${key}" class="audio-player" controls preload="none" src="${esc(srcOf(m))}"${m.link?.embed?` data-embed="${esc(m.link.embed)}"`:''} aria-label="${esc(m.title)}"></audio><p class="audio-error" hidden>音檔目前無法載入；仍可閱讀下方逐字稿。</p><label class="audio-speed">播放速度<select data-audio-speed="audio-${key}"><option value="0.75">0.75 倍</option><option value="1" selected>1 倍</option><option value="1.25">1.25 倍</option><option value="1.5">1.5 倍</option></select></label>${caption}${transcriptHtml(m,'audio-'+key)}</section>`;
      if(m.kind==='video'){
        const player=m.link.embed?frame(m.link.embed,m.title,'video'):`<video id="video-${key}" class="video-player" controls preload="metadata" playsinline src="${esc(m.link.src)}" aria-label="${esc(m.title)}"></video>`;
        return `<section class="media-item" ${open}${player}${caption}${transcriptHtml(m,m.link.embed?'':'video-'+key)}</section>`;
      }
      if(m.kind==='text')return `<article class="media-item media-text" ${open}<div class="media-text-body">${paragraphs(m.text)}</div>${caption}</article>`;
      const size=m.link?'class="natural"':`width="${m.kind==='photo'?600:640}" height="${m.kind==='photo'?400:480}"`;
      const clipText=m.kind==='clip'&&m.text?`<details class="more"><summary>閱讀剪報文字說明</summary>${paragraphs(m.text)}</details>`:'';
      return `<figure class="media-item" ${open}<button class="image-button" type="button" data-image="${esc(m.id)}" aria-label="放大${esc(m.title)}"><img src="${esc(srcOf(m))}"${m.link?.backup?` data-backup="${esc(m.link.backup)}"`:''} alt="${esc(m.alt||m.title)}" loading="lazy" ${size}></button><figcaption>${caption}</figcaption>${clipText}</figure>`;
    }).join('')}</section>`;
  }
  // "錄音 1 · 照片 2": tells readers which events have something to listen to or look at.
  function mediaMarks(e){
    const counts={};mediaFor(e).forEach(m=>counts[m.kind]=(counts[m.kind]||0)+1);
    const kinds=Object.keys(KIND_LABEL).filter(k=>counts[k]);
    return kinds.length?`<p class="event-media"><span class="sr-only">附件：</span>${kinds.map(k=>`<span>${KIND_LABEL[k]} ${counts[k]}</span>`).join('')}</p>`:'';
  }
  // Text of an event; what newspapers and laws said is set apart. The sheet lists a clipping's words without marks.
  const words=(e,t)=>OldWords.from(e)?OldWords.html(esc(e.track==='news'?t.replace(/用詞：([^；。]+)/,(_,w)=>'用詞：'+OldWords.list(w.split('、'))):t)):esc(t);
  function eventHtml(e){
    const easy=D.easy(e);
    const n=e.news!=null?NEWS[e.news]:null;
    return `<details class="event-details" data-ev="${esc(e.id)}"${state.open.has(e.id)?' open':''}><summary><div class="event-meta"><span>${esc(e.precision==='decade'?'約 '+e.y+' 年代':e.y+' 年')}</span><span class="category">${esc(TRACKS[e.track].name)}</span></div><div class="event-title">${esc(D.title(e))}</div><p class="event-lead"${OldWords.from(e)?' data-old="1"':''} data-plain="${esc(D.lead(e))}" data-full="${esc(D.lead(e,false))}">${words(e,D.lead(e,state.easy))}</p>${mediaMarks(e)}</summary><div class="event-body"><p class="event-date">${esc(D.date(e))}</p><section class="easy-section"${state.easy?'':' hidden'}><p class="draft-label">易讀介紹（草稿，待審閱）</p><div class="easy-text">${easy.map(t=>`<p>${words(e,t)}</p>`).join('')}</div></section><details class="more full-description"${state.easy?'':' open'}><summary>完整說明與資料來源</summary><div class="full-text">${e.summary.split('\n').map(t=>`<p>${words(e,t)}</p>`).join('')}${e.memo?e.memo.split('\n').map(t=>`<p>${words(e,t)}</p>`).join(''):''}</div><dl class="source"><dt>原始標題</dt><dd>${esc(e.title)}</dd><dt>資料來源</dt><dd>${esc(e.source)}</dd>${e.why?`<dt>精選理由（以本站資料為範圍）</dt><dd>${esc(e.why)}</dd>`:''}<dt>日期精確度</dt><dd>${esc(PREC[e.precision])}${e.certainty==='approx'?'（約略）':''}</dd></dl>${n?codesHtml(n):''}</details>${mediaHtml(e)}<div class="event-actions"><button type="button" class="text-button" data-share-event="${esc(e.id)}">分享此事件</button><button type="button" class="text-button" data-close-event="${esc(e.id)}">收起介紹 ↑</button></div></div></details>`;
  }
  // Every research category is followed by one plain sentence, in the text itself.
  const glossOf=(term,seen)=>{const g=seen?.has(term)?'':D.gloss(term);seen?.add(term);return g;};
  function codesHtml(n){
    const line=(name,value,terms)=>`<p>${name}：${OldWords.html(esc(value||'未編'))}</p>`+terms.map(t=>[t,D.gloss(t)]).filter(x=>x[1]).map(([t,g])=>`<p class="gloss">${terms.length>1?esc(t)+'：':''}${esc(g)}</p>`).join('');
    return `<div class="clip-codes">${line('用詞',OldWords.list(n.w),[])}${line('觀點',n.v,[n.v])}${n.v2&&n.v2!=='無'?line('次要觀點',n.v2,[n.v2]):''}${line('主題',n.p.join('、'),[...new Set(n.pg)])}${n.x?'<p>原資料標記：主體非智能障礙者</p>':''}</div>`;
  }
  // Every percentage is followed by its number of clippings; small totals say so.
  const amount=w=>`<span class="amount">${w.share}%（${w.count} 篇）</span>`;
  const few=total=>total<D.FEW?' <span class="few">篇數少，僅供參考</span>':'';
  const groups=c=>[['報紙怎麼稱呼智能障礙者',`這十年 ${c.clips} 篇剪報`,c.words,c.clips,w=>OldWords.html(esc(OldWords.quote(w)))],['報紙怎麼看待智能障礙者',`有寫出看法的 ${c.judged} 篇`,c.views,c.judged,esc]].filter(g=>g[2].length);
  const chapterHtml=(c,seen=new Set())=>`<strong>${c.years}</strong> ${esc(c.intro)}<span class="chapter-press">${groups(c).map(([k,note,l,total,show])=>{const top=D.most(l,2);return `<span><b>${k}</b>（${note}）${few(total)}<br>${top.map(w=>show(w.word)+' '+amount(w)).join('、')}${top.map(w=>[w.word,glossOf(w.word,seen)]).filter(x=>x[1]).map(([t,g])=>`<small class="gloss">${esc(t)}：${esc(g)}</small>`).join('')}</span>`;}).join('')}</span>`;
  function renderTimeline(list){
    pauseAudio(el('timeline'));let decade=null,chapter=null;const seen=new Set();
    el('timeline').innerHTML=list.map(e=>{const name=decade!==e.dec?e.dec+' 年代':'';decade=e.dec;const c=D.chapterOf(e),head=chapter!==c?`<div class="chapter-head">${chapterHtml(c,seen)}</div>`:'';chapter=c;return `<li data-event="${esc(e.id)}">${head}<div class="decade-label">${name}</div>${eventHtml(e)}</li>`;}).join('');
    el('timelineViewport').hidden=!list.length;el('readerEmpty').hidden=!!list.length;
    const label=D.summary(state.applied);el('appliedSummary').textContent=label;
    el('positionLabel').parentElement.hidden=!list.length;
    bindAudio();applyPrefs();syncNav();syncQuickFilters();
  }
  function bindAudio(root=el('timeline')){all('audio,video',root).forEach(audio=>{
    audio.addEventListener('play',()=>all('audio,video').forEach(other=>{if(other!==audio)other.pause();}));
    audio.addEventListener('error',()=>{
      if(!audio.parentElement)return;
      const p=audio.parentElement.querySelector('.audio-error');
      // Google Drive sometimes refuses direct playback; its own embedded player still works.
      if(audio.dataset.embed){
        const item=audio.parentElement;audio.insertAdjacentHTML('afterend',frame(audio.dataset.embed,audio.getAttribute('aria-label')||'錄音','audio'));
        item.querySelector('.audio-speed')?.remove();all('[data-seek]',item).forEach(b=>{b.outerHTML=`<span class="transcript-time">${esc(b.textContent.replace(' 跳至此段',''))}</span>`;});
        if(p){p.textContent='已改用 Google 播放器；調整速度與逐字稿跳轉暫時無法使用。';p.hidden=false;}audio.remove();return;
      }
      if(p)p.hidden=false;});
    audio.addEventListener('timeupdate',()=>{if(!audio.parentElement)return;const rows=all('[data-audio]',audio.parentElement);rows.forEach((row,i)=>row.classList.toggle('current',audio.currentTime>=Number(row.dataset.start)&&(!rows[i+1]||audio.currentTime<Number(rows[i+1].dataset.start))));});
  });}
  listen(document,'error',e=>{const img=e.target;if(img instanceof HTMLImageElement&&img.dataset.backup){const next=img.dataset.backup;delete img.dataset.backup;img.src=next;}},true);
  el('timeline').addEventListener('toggle',e=>{if(!e.target.matches('.event-details'))return;const d=e.target;if(d.open)state.open.add(d.dataset.ev);else{state.open.delete(d.dataset.ev);pauseAudio(d);}queueSave();},true);
  function syncNav(){const v=el('timelineViewport');el('earlier').disabled=!lastList.length||v.scrollLeft<=2;el('later').disabled=!lastList.length||v.scrollLeft>=v.scrollWidth-v.clientWidth-2;syncPosition();}
  function move(direction){
    const viewport = el('timelineViewport');
    const track = el('timeline');
    const first = track.firstElementChild;
    if(!first || state.view !== 'timeline') return;
    const step = first.getBoundingClientRect().width + parseFloat(getComputedStyle(track).columnGap);
    const perPage = Number(getComputedStyle(track).getPropertyValue('--cards')) || 1;
    viewport.scrollTop = 0;
    viewport.scrollBy({left:direction * perPage * step, behavior:'instant'});
  }
  el('earlier').addEventListener('click',()=>move(-1));el('later').addEventListener('click',()=>move(1));
  el('timelineViewport').addEventListener('scroll',()=>{cancelAnimationFrame(scrollFrame);scrollFrame=requestAnimationFrame(()=>{capturePosition();syncNav();queueSave();});},{passive:true});
  el('timelineViewport').addEventListener('keydown',e=>{if(e.target!==el('timelineViewport'))return;if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();move(e.key==='ArrowRight'?1:-1);}});
  if(!preview)new ResizeObserver(syncNav).observe(el('timelineViewport'));
  const preferences = el('preferencesDialog');
  el('openPreferences').addEventListener('click', () => {
    el('easyToggle').checked = state.easy;
    el('largeToggle').checked = state.large;
    preferences.querySelector(`input[value="${state.view}"]`).checked = true;
    preferences.returnValue = '';
    preferences.showModal();
  });
  preferences.addEventListener('close', () => {
    if (preferences.returnValue !== 'apply') return;
    capturePosition();
    const view = preferences.querySelector('input[name="layout"]:checked').value;
    const layoutChanged = view !== state.view;
    const reposition = layoutChanged || state.large !== el('largeToggle').checked;
    const anchor = state.anchor;
    state.easy = el('easyToggle').checked;
    state.large = el('largeToggle').checked;
    setView(view);
    applyPrefs();
    savePrefs();
    if (layoutChanged && view === 'timeline') el('reader').scrollIntoView({block:'start'});
    if (reposition && anchor) jump(anchor, {focus:true});
    syncNav();
    queueSave();
    say('已套用閱讀設定。');
  });
  function library({reset=true}={}){if(reset){state.query='';state.limit=40;state.newsAll=false;el('newsQuery').value='';}renderNews();mode('news');}
  function renderNews(){
    const f=state.newsAll?D.defaults():state.applied,A=D.filterNews(f,state.query),scope={...D.clone(f),types:['news']};
    el('clearNewsScope').hidden=state.newsAll||(!f.decades.length&&!f.terms.length);el('newsConditions').textContent='目前範圍：'+D.summary(scope)+'。';
    el('newsCount').textContent=`符合 ${A.length} 篇，共 ${NEWS.length} 篇；目前列出 ${Math.min(state.limit,A.length)} 篇。`;
    el('newsRows').innerHTML=A.slice(0,state.limit).map(n=>`<li><details><summary><span class="clip-meta">${esc(n.d)}　${esc(n.o)}</span><h3 class="clip-title">${esc(n.t)}</h3></summary>${codesHtml(n)}</details></li>`).join('');
    el('newsEmpty').hidden=!!A.length;el('moreNews').hidden=state.limit>=A.length;el('moreNews').textContent=`再看 ${Math.min(40,Math.max(0,A.length-state.limit))} 篇`;
  }
  SiteMenu.onLink(el('navNews'),()=>library());
  SiteMenu.onLink(el('backToTimeline'),()=>mode(state.hasRead?'read':'select'));
  el('newsQuery').addEventListener('input',e=>{state.query=e.target.value;state.limit=40;renderNews();});el('moreNews').addEventListener('click',()=>{state.limit+=40;renderNews();});
  listen(document,'click',e=>{
    const b=e.target.closest('button');if(!b)return;
    if(b.dataset.action==='edit')return edit();
    if(b.dataset.action==='about'||b.id==='aboutButton'){openAbout();return;}
    if(b.dataset.image){el('imageCanvas').classList.remove('zoomed');el('imageZoom').textContent='放大圖片';el('imageZoom').setAttribute('aria-pressed','false');const m=findMedia(b.dataset.image);if(!m)return;el('imageTitle').textContent=m.title;el('fullImage').src=b.querySelector('img')?.currentSrc||srcOf(m);el('fullImage').alt=m.alt||m.title;el('imageCaption').textContent=m.caption||'';el('imageDialog').showModal();return;}
    if(b.dataset.player){const a=el(b.dataset.player);if(!a)return;const seek=()=>{a.currentTime=Math.min(Number(b.dataset.seek),Number.isFinite(a.duration)?Math.max(0,a.duration-.1):Number(b.dataset.seek));a.play().catch(()=>say('請使用播放器的播放按鈕。'));};if(a.readyState>=1)seek();else{a.addEventListener('loadedmetadata',seek,{once:true});a.load();}}
  });
  listen(document,'change',e=>{if(e.target.dataset.audioSpeed){const a=el(e.target.dataset.audioSpeed);if(a)a.playbackRate=Number(e.target.value);}});
  all('dialog').forEach(dialog=>dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}}));

  function offsetFor(id){const item=all('#timeline>li').find(n=>n.dataset.event===id);return item?.offsetLeft || 0;}
  function snapshot(){return D.readingState({filters:state.applied,anchor:state.anchor,open:[...state.open],view:state.view});}
  function writeLocation(){
    if(restoring)return;
    const route=state.mode==='read'?'read':state.mode==='news'?'clippings':'filters';
    const hash='#'+route+(state.hasRead?'?'+D.encodeReading(snapshot()):'');
    window.history.replaceState({reader:true},'',hash);
  }
  function queueSave(){
    clearTimeout(saveTimer);if(preview||!state.hasRead||restoring)return;
    saveTimer=setTimeout(()=>{const saved=snapshot();try{localStorage.setItem(progressKey,JSON.stringify({...saved,v:2}));}catch{}writeLocation();updateResume();},220);
  }
  // Places saved before the downward list became the default did not choose the sideways layout.
  const current=saved=>saved.v?saved:{...saved,view:'list'};
  function updateResume(){
    let saved=null;try{saved=JSON.parse(localStorage.getItem(progressKey)||'null');}catch{}
    const ok=saved&&Array.isArray(saved.filters?.types)&&saved.anchor;
    el('resumeReading').hidden=!ok;el('resumeLabel').hidden=!ok;
    if(ok){const clean=D.readingState(current(saved));el('resumeReading').href='#read?'+D.encodeReading(clean);const event=EV.find(e=>e.id===clean.anchor);el('resumeLabel').textContent=event?event.y+' 年 · '+D.title(event):'繼續閱讀已儲存的範圍';}
  }
  function syncPosition(){
    const idx=Math.max(0,lastList.findIndex(e=>e.id===state.anchor)),event=lastList[idx];
    const viewport = el('timelineViewport');
    const viewportBounds = viewport.getBoundingClientRect();
    const visible = all('#timeline>li').filter(item=>{
      const rect = item.getBoundingClientRect();
      if(state.view === 'list') return rect.bottom > 0 && rect.top < window.innerHeight;
      const left = viewportBounds.left + viewport.clientLeft;
      return rect.left >= left - 1 && rect.right <= left + viewport.clientWidth + 1;
    });
    const first = visible[0], last = visible[visible.length-1];
    const start = first ? lastList.findIndex(item=>item.id===first.dataset.event)+1 : idx+1;
    const end = last ? lastList.findIndex(item=>item.id===last.dataset.event)+1 : start;
    const range = start === end ? String(start) : `${start}–${end}`;
    el('positionLabel').textContent=event?`目前顯示第 ${range} 件，共 ${lastList.length} 件`:'目前沒有精選事件';
    const band=el('chapterBand'),current=event?D.chapterOf(event):null;band.hidden=!current;
    if(current&&band.dataset.chapter!==String(current.index)){band.dataset.chapter=current.index;band.innerHTML=chapterHtml(current);}
    SiteMenu.mark(event?event.dec:null);
  }
  function jump(id,{expand=false,focus=false,smooth=true}={}){
    const item=all('#timeline>li').find(n=>n.dataset.event===id);if(!item)return;
    state.anchor=id;const detail=item.querySelector('.event-details');
    if(expand){detail.open=true;state.open.add(id);}
    const behavior='instant';
    if(state.view==='list'){item.scrollIntoView({block:'start',behavior});}
    else {state.scroll=offsetFor(id);el('timelineViewport').scrollTo({left:state.scroll,top:0,behavior});}
    if(focus){
      const summary = detail.querySelector('summary');
      summary.focus({preventScroll:true});
      const bounds = summary.getBoundingClientRect();
      if(bounds.top < 0 || bounds.bottom > window.innerHeight){
        summary.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
      }
    }
    syncPosition();queueSave();
  }
  function setView(view){
    state.view=view;document.body.classList.toggle('list-view',view==='list');
    el('timelineViewport').setAttribute('aria-label',view==='list'?'依時間排列的事件清單':'可左右捲動的精選年表');
  }
  function restore(saved,route='read'){
    restoring=true;clearTimeout(saveTimer);pauseAudio();const clean=D.readingState(saved);
    state.applied=clean.filters;state.draft=D.clone(clean.filters);state.open=new Set(clean.open);state.anchor=clean.anchor;state.hasRead=true;state.pageScroll=0;
    // Disable capture while swapping the stored reading state.
    state.mode='select';setView(clean.view);lastList=D.filterEvents(state.applied);renderTimeline(lastList);state.scroll=offsetFor(clean.anchor);
    if(route==='news')renderNews();mode(route,{history:false,focus:false});
    requestAnimationFrame(()=>{if(route==='read'&&clean.anchor)jump(clean.anchor,{smooth:false});restoring=false;queueSave();});
  }
  // more.html#about: the link at the foot of the timeline. Closing it leaves the ordinary page.
  function openAbout(){
    const dialog=el('aboutDialog');if(dialog.open)return;
    dialog.addEventListener('close',()=>{if(location.hash==='#about')window.history.replaceState(null,'',location.pathname+location.search);el('aboutButton').focus();},{once:true});
    dialog.showModal();
  }
  function restoreRoute(){
    const [route,query='']=location.hash.slice(1).split('?');
    if(query&&(route==='read'||route==='clippings'||route==='filters')){restore(D.decodeReading(query),route==='clippings'?'news':route==='filters'?'select':'read');return;}
    if(route==='read'){restore({filters:D.defaults(),view:defaultView()});return;}
    if(route==='clippings'){renderNews();mode('news',{history:false,focus:false});return;}
    state.draft=D.clone(state.applied);mode('select',{history:false,focus:false});
    if(route==='about'&&!preview)requestAnimationFrame(openAbout);
  }
  function syncQuickFilters(){
    const filters = state.applied;
    el('quickWordField').hidden=!D.onlyNews(filters);
    all('[data-quick-filter]').forEach(input => {
      const key = input.dataset.quickFilter;
      input.checked = filters[key].includes(key === 'decades' ? Number(input.value) : input.value);
    });
    const removals = [
      ...filters.decades.map(value => ({kind:'decades',value,label:value+' 年代'})),
      ...(filters.types.length !== D.types.length ? [{kind:'types',value:'',label:filters.types.map(type=>TRACKS[type].name).join('、') || '未選事件類型'}] : []),
      ...filters.terms.map(value => ({kind:'terms',value,label:value}))
    ];
    el('activeFilters').innerHTML = removals.map(item =>
      `<button type="button" data-remove-filter="${item.kind}" data-value="${esc(item.value)}" aria-label="移除${esc(item.label)}篩選">${esc(item.label)} <span aria-hidden="true">×</span></button>`
    ).join('');
    el('activeFilters').hidden = !removals.length;
  }
  function groupedEvents(results, prefix){
    return D.decades.map(decade => {
      const events = results.filter(event => event.dec === decade);
      if(!events.length) return '';
      return `<li class="directory-group"><section aria-labelledby="${prefix}-${decade}"><h3 id="${prefix}-${decade}">${decade} 年代 <span>${events.length} 件</span></h3><ol>${events.map(event =>
        `<li><a href="#read?at=${esc(event.id)}" data-jump-event="${esc(event.id)}"><span class="directory-meta">${event.y} 年 <span class="category">${esc(TRACKS[event.track].name)}</span></span><strong>${esc(D.title(event))}</strong></a></li>`
      ).join('')}</ol></section></li>`;
    }).join('');
  }
  el('quickFilters').addEventListener('change',()=>{
    const filters = D.clone(state.applied);
    filters.decades = all('[data-quick-filter="decades"]:checked').map(input=>Number(input.value));
    filters.types = all('[data-quick-filter="types"]:checked').map(input=>input.value);
    filters.terms = all('[data-quick-filter="terms"]:checked').map(input=>input.value);
    commit(D.normalize(filters),{focus:false});
    say(`目前顯示 ${lastList.length} 件事件。`);
  });
  el('quickFilters').addEventListener('keydown',event=>{
    if(event.key!=='Escape') return;
    event.preventDefault();
    el('quickFilters').open=false;
    el('quickFilters').querySelector('summary').focus();
  });
  listen(document,'click',event=>{
    if(!el('quickFilters').contains(event.target) && !event.target.closest('[data-action="edit"]')){
      el('quickFilters').open=false;
    }
  });
  el('resetQuickFilters').addEventListener('click',()=>{
    commit(D.defaults(),{focus:false});
    say('已恢復全部事件。');
  });
  el('activeFilters').addEventListener('click',event=>{
    const button = event.target.closest('[data-remove-filter]');
    if(!button) return;
    const filters = D.clone(state.applied), kind = button.dataset.removeFilter;
    filters[kind] = kind === 'types' ? [...D.types] :
      filters[kind].filter(value=>String(value)!==button.dataset.value);
    commit(D.normalize(filters),{focus:false});
    el('quickFilters').querySelector('summary').focus({preventScroll:true});
    say(`目前顯示 ${lastList.length} 件事件。`);
  });
  function renderDirectory(){
    const results=D.searchEvents(lastList,el('eventQuery').value);
    el('directoryCount').textContent=`找到 ${results.length} 件，目前閱讀範圍共 ${lastList.length} 件。`;
    el('directoryEmpty').hidden=!!results.length;
    el('directoryResults').innerHTML=groupedEvents(results, 'directory');
  }
  function share(id){
    capturePosition();const saved=snapshot();if(id){saved.anchor=id;if(!saved.open.includes(id))saved.open.push(id);}
    const url=new URL(location.href);url.hash='read?'+D.encodeReading(saved);el('shareUrl').value=url.href;el('shareFeedback').textContent='';
    el('localLinkNotice').hidden=!['127.0.0.1','localhost',''].includes(location.hostname);
    el('shareDialog').showModal();
  }
  const openAt=id=>{commit(D.defaults());requestAnimationFrame(()=>requestAnimationFrame(()=>jump(id,{focus:true})));};
  const firstOf=test=>D.ordered.find(test).id;
  SiteMenu.fill(D.decades,dec=>'#read?at='+firstOf(e=>e.dec===dec));
  listen(el('decadeNav'),'click',e=>{
    const a=e.target.closest('[data-decade]');if(!a||!SiteMenu.plain(e))return;e.preventDefault();
    const dec=Number(a.dataset.decade),event=state.mode==='read'&&lastList.find(ev=>ev.dec===dec);
    if(event){jump(event.id,{focus:true});say(`已移到 ${dec} 年代。`);}
    else {openAt(firstOf(ev=>ev.dec===dec));say(`已移到 ${dec} 年代，目前顯示全部事件。`);}
  });
  el('resetFilters').addEventListener('click',()=>{state.draft=D.defaults();syncPicker();});
  el('emptyReset').addEventListener('click',()=>commit(D.defaults()));
  el('openDirectory').addEventListener('click',()=>{el('eventQuery').value='';renderDirectory();el('directoryDialog').showModal();el('eventQuery').focus();});
  el('eventQuery').addEventListener('input',renderDirectory);
  el('directoryResults').addEventListener('click',e=>{const b=e.target.closest('[data-jump-event]');if(!b||!SiteMenu.plain(e))return;e.preventDefault();el('directoryDialog').close();jump(b.dataset.jumpEvent,{expand:true,focus:true});say('已移到並展開該事件。');});
  SiteMenu.onLink(el('resumeReading'),()=>{let saved;try{saved=JSON.parse(localStorage.getItem(progressKey));}catch{}if(saved)restore(current(saved));});
  el('shareReading').addEventListener('click',()=>share());
  el('copyShare').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(el('shareUrl').value);el('shareFeedback').textContent='連結已複製。';}catch{el('shareUrl').focus();el('shareUrl').select();el('shareFeedback').textContent='已選取連結，請按 Ctrl+C 或使用裝置的複製功能。';}});
  const tour = el('tourDialog');
  let tourSteps = [], tourIndex = 0, tourScroll = 0;
  function placeTour(){
    if(!tour.open) return;
    const target = tourSteps[tourIndex].target;
    const bounds = target.getBoundingClientRect();
    const left = Math.max(4,bounds.left-5), top = Math.max(4,bounds.top-5);
    const right = Math.min(window.innerWidth-4,bounds.right+5);
    const bottom = Math.min(window.innerHeight-4,bounds.bottom+5);
    const spotlight = el('tourSpotlight');
    Object.assign(spotlight.style,{left:left+'px',top:top+'px',width:Math.max(0,right-left)+'px',height:Math.max(0,bottom-top)+'px'});
    const card = el('tourCard'), height = card.offsetHeight;
    const below = bottom+12;
    const cardTop = below+height <= window.innerHeight-12 ? below :
      top-height-12 >= 12 ? top-height-12 : Math.max(12,window.innerHeight-height-12);
    Object.assign(card.style,{left:Math.max(12,Math.min(left,window.innerWidth-card.offsetWidth-12))+'px',top:cardTop+'px'});
  }
  function showTourStep(){
    const step = tourSteps[tourIndex];
    step.target.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
    el('tourCount').textContent=`第 ${tourIndex+1} 步，共 ${tourSteps.length} 步`;
    el('tourTitle').textContent=step.title;
    el('tourText').textContent=step.text;
    el('tourPrevious').disabled=tourIndex===0;
    el('tourNext').textContent=tourIndex===tourSteps.length-1?'完成說明':'下一步';
    el('tourTitle').focus({preventScroll:true});
    placeTour();
  }
  el('startTour').addEventListener('click',()=>{
    if(state.mode==='read'){
      const viewport = el('timelineViewport').getBoundingClientRect();
      const firstVisible = all('#timeline>li').find(item=>{
        const bounds=item.getBoundingClientRect();
        return state.view==='list' ? bounds.bottom>0 : bounds.right>viewport.left+1;
      });
      tourSteps=[
        {target:el('quickFilters').querySelector('summary'),title:'原地調整閱讀範圍',text:'展開「年代與類別」後，可複選年代和類型。條件會立即套用，也能直接清除已選條件。'},
        {target:el('decadeNav'),title:'跳到另一個年代',text:'選一個年代，就會移到那個年代的第一件事件。'},
        {target:firstVisible?.querySelector('.event-details>summary'),title:'點加號開始閱讀',text:'點年份、標題或加號可展開介紹，也能同時展開多件事件。'},
        {target:el('later').parentElement,title:'切換上一組、下一組',text:'閱讀中可按這兩個按鈕切換事件。'}
      ];
    }else if(state.mode==='news'){
      tourSteps=[
        {target:el('newsQuery'),title:'搜尋剪報',text:'可搜尋整理標題、報別或歷史用語。結果會立即更新，也會顯示符合的篇數。'},
        {target:el('backToTimeline'),title:'回到年表',text:'按這裡返回原本閱讀的年表範圍。'}
      ];
    }else{
      tourSteps=[
        {target:el('readAll'),title:'直接開始閱讀',text:`按「從頭開始讀」會從最早的事件開始，一共 ${EV.length} 件。進入年表後，仍可隨時搜尋或篩選。`},
        {target:el('overviewChapters').querySelector('a'),title:'從一個年代開始',text:'點一個年代，就從那裡讀起。'},
        {target:el('rangeDetails').querySelector('summary'),title:'只看一部分',text:'展開後可以勾選想看的年代和類型，選好後按「開始閱讀」。'}
      ];
    }
    tourSteps=tourSteps.filter(step=>step.target?.getClientRects().length);
    tourIndex=0;tourScroll=window.scrollY;
    tour.showModal();
    showTourStep();
  });
  el('tourNext').addEventListener('click',()=>{
    if(tourIndex===tourSteps.length-1) tour.close();
    else {tourIndex++;showTourStep();}
  });
  el('tourPrevious').addEventListener('click',()=>{tourIndex--;showTourStep();});
  el('tourExit').addEventListener('click',()=>tour.close());
  tour.addEventListener('close',()=>{
    window.scrollTo({top:tourScroll,behavior:'instant'});
    el('startTour').focus({preventScroll:true});
  });
  listen(window,'resize',placeTour);
  listen(window,'scroll',placeTour,{passive:true});
  el('clearNewsScope').addEventListener('click',()=>{state.newsAll=true;state.limit=40;renderNews();});
  el('imageZoom').addEventListener('click',()=>{const zoom=el('imageCanvas').classList.toggle('zoomed');el('imageZoom').textContent=zoom?'縮回完整圖片':'放大圖片';el('imageZoom').setAttribute('aria-pressed',String(zoom));});
  el('timeline').addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b)return;
    if(b.dataset.mediaSelect){const section=b.closest('.media-section');pauseAudio(section);all('[data-media-panel]',section).forEach(p=>p.hidden=p.dataset.mediaPanel!==b.dataset.mediaSelect);all('[data-media-select]',section).forEach(t=>t.setAttribute('aria-pressed',String(t===b)));}
    if(b.dataset.shareEvent)share(b.dataset.shareEvent);
    if(b.dataset.closeEvent){const details=b.closest('.event-details');details.open=false;details.querySelector('summary').focus({preventScroll:true});}
  });
  listen(window,'scroll',()=>{if(!tour.open&&state.mode==='read'&&state.view==='list'){capturePosition();syncPosition();queueSave();}},{passive:true});
  listen(window,'pagehide',()=>{if(state.hasRead){capturePosition();try{localStorage.setItem(progressKey,JSON.stringify({...snapshot(),v:2}));}catch{}}});
  listen(window,'popstate',restoreRoute);
  // Start page: one row per period, with the words newspapers used for the group.
  const explained=new Set();
  const bars=([title,note,list,total,show])=>`<div class="chapter-words"><p><b>${title}</b>（${note}）${few(total)}</p><ul>${list.map(w=>`<li><span>${show(w.word)} ${amount(w)}</span><span class="scale" aria-hidden="true"><i style="width:${w.share}%"></i></span>${(g=>g?`<small class="gloss">${esc(g)}</small>`:'')(glossOf(w.word,explained))}</li>`).join('')}</ul></div>`;
  const startOf=c=>firstOf(e=>D.chapterOf(e).index===c.index);
  el('overviewChapters').innerHTML=D.chapters.filter(c=>c.events).map(c=>`<li><a class="chapter-link" href="#read?at=${esc(startOf(c))}" data-chapter="${c.index}"><span class="chapter-years">${c.years}</span><span class="chapter-text">${c.intro?`<span>${esc(c.intro)}</span>`:''}<small>${c.events} 件事件</small></span></a><div class="chapter-groups">${groups(c).map(bars).join('')}</div></li>`).join('');
  el('overviewChapters').addEventListener('click',e=>{
    const a=e.target.closest('[data-chapter]');if(!a||!SiteMenu.plain(e))return;
    e.preventDefault();openAt(startOf(D.chapters[a.dataset.chapter]));
  });
  const voices=EV.filter(e=>e.track==='voice').length;
  el('voicesText').textContent=voices?`${voices} 則當事人的故事。`:'';
  el('voices').hidden=!voices;
  el('readVoices').addEventListener('click',()=>commit(D.normalize({types:['voice']})));
  all('[data-event-count]').forEach(n=>n.textContent=EV.length);
  el('aboutCounts').textContent=`精選 ${EV.length} 件事件：`+[['重大事件',EV.filter(e=>e.type==='event').length],...['voice','news','lit','people'].map(t=>[TRACKS[t].name,EV.filter(e=>e.track===t).length])].filter(x=>x[1]).map(x=>`${x[1]} 件${x[0]}`).join('、')+'。事件不會因篩選而增加。';
  all('dialog').forEach(dialog=>dialog.addEventListener('close',()=>pauseAudio(dialog)));
  syncPicker();applyPrefs();updateResume();restoreRoute();

})();
