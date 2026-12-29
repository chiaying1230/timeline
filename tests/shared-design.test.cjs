const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const css=read('source/shared/site.css'),home=read('source/src-easy/home.css'),pages={home:read('index.html'),more:read('more.html')};
const lum=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((s,x,i)=>s+x*[.2126,.7152,.0722][i],0);
const [light,dark]=[css.slice(0,css.indexOf('prefers-color-scheme:dark')),css.slice(css.indexOf('prefers-color-scheme:dark'))].map(part=>name=>part.match(new RegExp('--'+name+':(#[0-9a-f]{6})'))[1]);
const ratio=(a,b)=>{const [hi,lo]=[lum(a),lum(b)].sort((x,y)=>y-x);return (hi+.05)/(lo+.05);};
test('text colours reach 4.5:1 and lines reach 3:1 on every background, light and dark',()=>{
  for(const c of [light,dark]){
    for(const bg of ['bg','soft','hl']){
      for(const t of ['ink','sub','accent'])assert.ok(ratio(c(t),c(bg))>=4.5,`${t} on ${bg}: ${ratio(c(t),c(bg)).toFixed(2)}`);
      assert.ok(ratio(c('line'),c(bg))>=3);
    }
    assert.ok(ratio(c('on'),c('accent'))>=4.5);
  }
});
test('colours are written once, as variables',()=>{
  // Black behind a film and white subtitles on black are the same in every setting.
  assert.deepEqual((css.slice(css.indexOf('基礎 ===='))+home.replace(/background:#000|color:#fff/g,'')).match(/#[0-9a-f]{3,8}\b(?=[;} ])/gi)||[],[]);
});
test('both pages use the same stylesheet, name and size buttons; the detailed page keeps its menu',()=>{
  const link=html=>html.match(/site\.css\?v=[0-9a-f]{8}/)[0],part=(html,re)=>html.match(re)[0];
  assert.equal(link(pages.home),link(pages.more));
  for(const re of [/<a class="brand"[\s\S]*?<\/a>/,/<div id="sizes">[\s\S]*?<\/div>/])assert.equal(part(pages.home,re),part(pages.more,re));
  for(const html of Object.values(pages))assert.ok(html.includes('<html lang="zh-Hant-TW"'));
  assert.match(pages.more,/<a href="more\.html" aria-current="page">/);
  assert.match(pages.home,/<a class="skip" href="#list">跳到年表</);
  for(const id of ['readAll','navNews','backToTimeline'])assert.match(pages.more,new RegExp(`<a [^>]*id="${id}"`));
});
test('only the words on the cover move, by transform, and not when less movement is asked for',()=>{
  const all=(css+home).replace(/\/\*[\s\S]*?\*\//g,'');
  assert.deepEqual(all.match(/[;{]transition:[^;}]*/g),[';transition:transform .6s','{transition:none']);
  assert.doesNotMatch(all,/[;{\s](filter|animation|rotate|mix-blend-mode)\s*:|sepia|@keyframes|gradient\((?!to )/);
  for(const html of Object.values(pages))assert.doesNotMatch(html,/behavior:\s*['"]?smooth/);
});
test('the serif is only for the name, large titles, 年代, the cover, the stamps and words of the time',()=>{
  const uses=[...(css+home).replace(/\/\*[\s\S]*?\*\//g,'').matchAll(/([^{}]+)\{[^{}]*var\(--font-archive\)/g)].map(m=>m[1].trim());
  assert.deepEqual(uses,['.old','.brand','.page-head h1','.easy h1','#coverWords .word','.decade-head h2','.stamp']);
});
test('the serif files hold every character set in them',()=>{
  const has=read('source/fonts/noto-serif-titles.txt');
  for(const c of '年智能障礙歷史年表智能障礙者在臺灣的歷史更多資料年代「白痴」「低能」「智能不足」「智障」法報研評數話')assert.ok(has.includes(c),c);
});
test('the foot links to the notes on the data and the detailed page, and never to an empty address',()=>{
  assert.match(pages.home,/<a href="more\.html#about">資料來源和製作方式<\/a><a href="more\.html">/);assert.doesNotMatch(pages.home,/href=""/);
});
test('the preview neither listens nor saves, and no page asks another site for a font',()=>{
  assert.match(pages.home,/boot\(SheetData\.last\(SITE_CONFIG, SHEET_SNAPSHOT, \d+\), true\)/);
  assert.doesNotMatch(css+home,/url\(["']?https?:/);for(const html of Object.values(pages))assert.doesNotMatch(html,/fonts\.g(oogleapis|static)/);
});
test('the sentences on the cover agree with the numbers, and the numbers with the clippings',()=>{
  const news=JSON.parse(read('source/data.json')).news,names=['白痴／低能','智能不足','智障','智能障礙'];
  const cover=JSON.parse(pages.home.match(/const COVER = (\{.*?\});/)[1]),src=read('source/src-easy/12-cover.js');
  assert.equal(Object.values(cover).reduce((n,c)=>n+c.total,0),738);
  for(const [d,c] of Object.entries(cover)){
    names.forEach((w,k)=>assert.equal(c.counts[k],news.filter(n=>n.d.slice(0,3)===d.slice(0,3)&&n.wg.includes(w)).length));
    const say=src.match(new RegExp(d+": '([^']+)'"))[1],top=names[c.counts.indexOf(Math.max(...c.counts))];
    assert.equal(say.match(/「([^」]+)」/)[1],top.split('／')[0],d);assert.ok(say.startsWith(d+' 年代'));
  }
});
