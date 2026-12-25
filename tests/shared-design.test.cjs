const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const css=read('source/shared/site.css'),pages={home:read('index.html'),more:read('more.html')};
const color=name=>css.match(new RegExp('--'+name+':(#[0-9a-f]{6})'))[1];
const lum=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((s,x,i)=>s+x*[.2126,.7152,.0722][i],0);
const ratio=(a,b)=>{const [hi,lo]=[lum(color(a)),lum(color(b))].sort((x,y)=>y-x);return (hi+.05)/(lo+.05);};
test('text colours reach 4.5:1 and lines reach 3:1 on every surface',()=>{
  for(const bg of ['bg','surface','card','highlight']){
    for(const t of ['text','text-sub','primary'])assert.ok(ratio(t,bg)>=4.5,`${t} on ${bg}: ${ratio(t,bg).toFixed(2)}`);
    if(bg!=='highlight')assert.ok(ratio('line',bg)>=3); // on yellow the lines are --text
  }
});
test('colours are written once, as variables',()=>{
  assert.deepEqual(css.slice(css.indexOf('基礎 ====')).match(/#[0-9a-f]{3,8}\b(?=[;} ])/gi)||[],[]);
});
test('both pages use the same stylesheet and the same menu',()=>{
  const link=html=>html.match(/site\.css\?v=[0-9a-f]{8}/)[0];
  const menu=html=>html.match(/<header class="site-header">[\s\S]*?<\/header>\n<div class="strip"[\s\S]*?<\/div>/)[0].replace(/ aria-current="page"/g,'');
  assert.equal(link(pages.home),link(pages.more));assert.equal(menu(pages.home),menu(pages.more));
  for(const html of Object.values(pages)){assert.ok(html.includes('<html lang="zh-Hant-TW"'));assert.equal(html.match(/<nav aria-label="網站">[\s\S]*?<\/nav>/)[0].match(/aria-current="page"/g).length,1);}
});
test('moving between events uses links',()=>{
  for(const id of ['prev','back','next'])assert.match(pages.home,new RegExp(`<a [^>]*id="${id}"`));
  for(const id of ['readAll','navNews','backToTimeline'])assert.match(pages.more,new RegExp(`<a [^>]*id="${id}"`));
});
test('no filters, transitions, animations, turned or shadowed pictures',()=>{
  assert.doesNotMatch(css.replace(/\/\*[\s\S]*?\*\//g,''),/[;{\s](filter|transition|animation|rotate|mix-blend-mode)\s*:|sepia|@keyframes/);
  for(const html of Object.values(pages))assert.doesNotMatch(html,/behavior:\s*['"]?smooth/);
});
test('the serif is used by one class only, never below 18px',()=>{
  assert.equal(css.match(/var\(--font-archive\)/g).length,1);assert.match(css,/\.old\{font-family:var\(--font-archive\)[^}]*max\(1em,var\(--fs-18\)\);line-height:var\(--lh\)/);
});
test('both pages open with the same notice about words of the time',()=>{
  const note=html=>html.match(/<p class="note" id="notice">([^<]+)<\/p>/)[1];
  assert.equal(note(pages.home),'年表會引用當年報紙的用詞，有些詞今天聽起來很傷人。');assert.equal(note(pages.more),note(pages.home));
});
test('the foot of the timeline links to the notes on the data, and never to an empty address',()=>{
  assert.match(pages.home,/<footer class="foot"><a href="more\.html#about">資料來源和製作方式<\/a>/);
  assert.doesNotMatch(pages.home,/href=""/);
});
test('the boxes shown while loading have no animation, and the preview neither listens nor saves',()=>{
  assert.doesNotMatch(css,/@keyframes|animation:|transition:/);
  assert.match(pages.home,/boot\(SheetData\.last\(SITE_CONFIG, SHEET_SNAPSHOT, \d+\), true\)/);
});
