const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=p=>fs.readFileSync(path.resolve(__dirname,'..',p),'utf8'),box=vm.createContext({URL});
vm.runInContext(read('source/src-reader/02-sheet.js')+read('source/shared/old-words.js')+read('source/src-easy/05-model.js')+'\nglobalThis.OW=OldWords;globalThis.S=SheetData;globalThis.M=EasyModel;',box);
const row=(id,date,more={})=>({_row:2,編號:id,類型:'剪報',日期:date,標題:'原標題',易讀介紹:'原介紹',...more});
const build=rows=>box.S.build({events:rows,media:[]},0);
test('new columns replace the old text only when filled in',()=>{
  const {events:[a,b],problems}=build([row('a','1990'),row('b','1991',{白話標題:'白話',發生了什麼:'新的一句',為什麼重要:'原因',圖片:'1990-law.jpg',圖片替代文字:'說明'})]);
  assert.equal(box.M.title(a),'原標題');assert.equal(box.M.lines(a).join(),'原介紹');assert.equal(a.matters,'');assert.equal(a.image,null);assert.equal(a.key,false);
  assert.equal(box.M.title(b),'白話');assert.equal(box.M.lines(b).join(),'新的一句');assert.equal(b.imageAlt,'說明');assert.equal(b.image.src,'images/1990-law.jpg');assert.equal(problems.length,0);
});
test('one turning point per decade; 是 and TRUE both count, FALSE does not',()=>{
  const {events,problems}=build([row('a','1990',{轉折點:'FALSE'}),row('b','1991',{轉折點:'是'}),row('c','1999',{轉折點:'是'}),row('d','2000',{轉折點:'TRUE'})]);
  assert.equal(events.filter(e=>e.key).map(e=>e.id).join(),'b,d');assert.equal(problems.length,1);
});
test('a picture always has words, and anything but a file name shows no picture',()=>{
  const {events:[a,...rest],problems}=build([row('a','1990',{圖片:'images/a.PNG'}),...['javascript:x.jpg','https://drive.google.com/file/d/1234567890abcdefghijk/view','https://a.example/b.jpg','../b.jpg','b.txt'].map((v,i)=>row('b'+i,'1991',{圖片:v,圖片替代文字:'x'}))]);
  assert.equal(a.image.src,'images/a.PNG');assert.equal(a.imageAlt,'原標題的圖片');assert.ok(rest.every(e=>e.image===null));assert.equal(problems.length,6);
});
test('lines for the decades come from the sheet; empty and unreadable rows are skipped',()=>{
  const {decades}=box.S.build({events:[],media:[],decades:[{年代:'1960',導讀:'甲'},{年代:'1970 年代',導讀:' 乙 '},{年代:'1980',導讀:''},{年代:'x',導讀:'丙'}]},0);
  assert.deepEqual({...decades},{1960:'甲',1970:'乙'});assert.deepEqual({...box.S.build({events:[],media:[]},0).decades},{});
});
test('the sheet menu names every event of a decade with two turning points',()=>{
  const gs=vm.createContext({});vm.runInContext(read('sheet/Code.gs')+'\nglobalThis.f=findProblems;',gs);
  const r=(id,date,more)=>({_row:+id.slice(1),編號:id,類型:'剪報',日期:date,標題:'題'+id,轉折點:'是',...more});
  const got=[...gs.f([r('a2','1990'),r('a3','1999'),r('a4','2001'),r('a5','1991',{顯示:'否'})],[])];
  assert.equal(got.length,1);assert.match(got[0],/1990 年代填了 2 件.*題a2.*題a3/);
});
test('every research category in the clippings has a place for its explanation',()=>{
  const news=JSON.parse(read('source/data.json')).news,model=read('source/src-reader/05-model.js');
  for(const term of new Set(news.flatMap(n=>[n.v,n.v2,...n.pg]).filter(Boolean)))assert.ok(model.includes(`'${term}':'`),term);
});
test('words of the time are always in quotation marks; our own labels are not',()=>{
  const O=box.OW;assert.equal(O.list(['白痴／低能','智障','其他用詞']),'「白痴」／「低能」、「智障」、其他用詞');assert.equal(O.quote('白痴/低能'),'「白痴」／「低能」');
  assert.equal(O.html('改稱「智能障礙」。'),'改稱<span class="old">「智能障礙」</span>。');
  assert.ok(O.from({track:'law'})&&O.from({track:'news'})&&!O.from({track:'lit'}));
});
test('a scan is captioned with its newspaper and date, anything else with its source',()=>{
  const c=(track,source)=>box.M.caption({track,source});
  assert.equal(c('news','中央日報，1964-07-15'),'中央日報，1964 年 7 月 15 日');assert.equal(c('law','智能障礙重大事件表'),'智能障礙重大事件表');assert.equal(c('law','未註明'),'');
});
