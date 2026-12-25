const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=p=>fs.readFileSync(path.resolve(__dirname,'..',p),'utf8'),box=vm.createContext({URL});
vm.runInContext(read('source/src-reader/02-sheet.js')+read('source/src-easy/05-model.js')+'\nglobalThis.S=SheetData;globalThis.M=EasyModel;',box);
const row=(id,date,more={})=>({_row:2,編號:id,類型:'剪報',日期:date,標題:'原標題',易讀介紹:'原介紹',...more});
const build=rows=>box.S.build({events:rows,media:[]},0);
test('new columns replace the old text only when filled in',()=>{
  const {events:[a,b],problems}=build([row('a','1990'),row('b','1991',{白話標題:'白話',發生了什麼:'新的一句',為什麼重要:'原因',圖片:'https://drive.google.com/file/d/1234567890abcdefghijk/view',圖片替代文字:'說明'})]);
  assert.equal(box.M.title(a),'原標題');assert.equal(box.M.lines(a).join(),'原介紹');assert.equal(a.matters,'');assert.equal(a.image,null);assert.equal(a.key,false);
  assert.equal(box.M.title(b),'白話');assert.equal(box.M.lines(b).join(),'新的一句');assert.equal(b.imageAlt,'說明');assert.ok(b.image.src);assert.equal(problems.length,0);
});
test('one turning point per decade; 是 and TRUE both count, FALSE does not',()=>{
  const {events,problems}=build([row('a','1990',{轉折點:'FALSE'}),row('b','1991',{轉折點:'是'}),row('c','1999',{轉折點:'是'}),row('d','2000',{轉折點:'TRUE'})]);
  assert.equal(events.filter(e=>e.key).map(e=>e.id).join(),'b,d');assert.equal(problems.length,1);
});
test('a picture always has words, and a bad link shows no picture',()=>{
  const {events:[a,b],problems}=build([row('a','1990',{圖片:'assets/a.jpg'}),row('b','1991',{圖片:'javascript:x'})]);
  assert.equal(a.imageAlt,'原標題的圖片');assert.equal(b.image,null);assert.equal(problems.length,2);
});
test('every research category in the clippings is explained',()=>{
  const news=JSON.parse(read('source/data.json')).news,model=read('source/src-reader/05-model.js');
  for(const term of new Set(news.flatMap(n=>[n.v,n.v2,...n.pg]).filter(Boolean)))assert.ok(model.includes(`'${term}':'`),term);
});
