const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const plain=v=>JSON.parse(JSON.stringify(v));
const site=vm.createContext({console});
vm.runInContext(read('source/src-reader/02-sheet.js')+read('source/shared/old-words.js')+read('source/src-easy/05-model.js')+'\nglobalThis.OW=OldWords;globalThis.S=SheetData;globalThis.M=EasyModel;',site);
const {S,M}=site;
const gs=vm.createContext({console});
vm.runInContext(read('sheet/Code.gs')+'\nglobalThis.G={SPEAKERS,MEDIA_HEADERS,recordsFromResponse,validateAttachment,findProblems};',gs);
const G=gs.G;

test('events run in time order, year-only dates last within their year',()=>{
  const e=(id,date)=>({id,date});
  assert.deepEqual(plain(M.order([e('c','1990'),e('d','1991-02'),e('b','1990-05-01'),e('a','1990-01-12')]).map(x=>x.id)),['a','b','c','d']);
});
test('every built-in event has short lines to show and to read aloud',()=>{
  const data=S.build(JSON.parse(read('source/sheet-snapshot.json')),738);
  assert.equal(data.events.length,50);assert.deepEqual(plain(data.problems),[]);
  for(const e of data.events){const lines=M.lines(e);assert(lines.length&&lines.every(Boolean),e.id);assert(!lines.join('').includes('用詞：'),e.id);}
});
test('speakers group interviews; other or unknown speakers never hide an item',()=>{
  const row=(o,i)=>({_row:i+2,'編號':'a'+i,'事件編號':'l3','標題':'t','連結':'assets/a.mp3',...o}),problems=[];
  const media=S.toMedia([{'種類':'錄音','說的人':'教育工作者'},{'種類':'錄音','說的人':'智能障礙者'},{'種類':'文字','內文':'x','說的人':'智能障礙者'},{'種類':'錄音'},
    {'種類':'錄音','說的人':'路人'},{'種類':'剪報','連結':'assets/c.png'},{'種類':'照片','連結':'assets/a.png'}].map(row),['l3'],problems);
  const got=plain(M.attachments({id:'l3'},media));
  assert.deepEqual(got.voices.map(g=>[g.name,g.items.length]),[['智能障礙者',2],['教育工作者',1]]);
  assert.equal(got.others.length,4);assert.equal(problems.length,1);
});
test('site and Apps Script agree on the speaker names',()=>{
  assert.deepEqual(plain(G.SPEAKERS),Object.keys(S.SPEAKERS));assert.deepEqual(plain(M.SPEAKERS.map(s=>s[1])),plain(G.SPEAKERS));
  assert.deepEqual(plain(G.MEDIA_HEADERS.slice(-4)),['說的人','長度','縮圖','手語影片']);
  const base={'事件':['1990｜x〔l3〕'],'種類':['文字'],'標題':['t'],'文字內容':['話']};
  assert.equal(G.recordsFromResponse({...base,'說的人':['智能障礙者']})[0]['說的人'],'智能障礙者');assert.equal(G.recordsFromResponse(base)[0]['說的人'],'');
  assert.equal(G.validateAttachment({eventId:'l3',kind:'文字',title:'t',text:'x',speaker:'教育工作者'}),'');
  assert.notEqual(G.validateAttachment({eventId:'l3',kind:'文字',title:'t',text:'x',speaker:'路人'}),'');
});

const built=()=>S.build(JSON.parse(read('source/sheet-snapshot.json')),738).events;
const find=(q,kinds=[],decade=0)=>built().filter(e=>M.matches(e,{words:M.words(q),kinds,decade}));
test('kinds cover all 50 events',()=>{
  const n={};built().forEach(e=>{const k=M.kind(e).name;n[k]=(n[k]||0)+1;});
  assert.deepEqual(n,{法律:8,報紙:15,研究:9,評量:10,人數:8});
});
test('finding: years, 台 and 臺, full-width digits, several words, kinds and decades together',()=>{
  assert.equal(find('').length,50);assert.ok(find('鑑定').length>0);assert.equal(find('１９９０').length,find('1990').length);
  assert.equal(find('台灣').length,find('臺灣').length);assert.equal(find('zz沒有').length,0);
  const both=find('福利法',['law'],1990);assert.ok(both.length&&both.every(e=>M.kind(e).id==='law'&&M.decade(e)===1990));
  assert.ok(find('1990 法').length<=find('1990').length);
});
test('found words are marked in place without changing the text',()=>{
  assert.deepEqual(plain(M.marks('在台灣，台灣',['臺灣'])),[['在',false],['台灣',true],['，',false],['台灣',true]]);
  assert.deepEqual(plain(M.marks('abc',[])),[['abc',false]]);
});
test('the complete text keeps every word of the sheet and quotes the words of the time',()=>{
  for(const e of built())assert.equal(M.full(e).join('').replace(/[「」\s／/]/g,''),e.summary.replace(/[「」\s／/]/g,''),e.id);
  const news=built().find(e=>e.track==='news'&&e.summary.includes('用詞：'));assert.match(M.full(news).join(''),/用詞：「/);
});
test('the tile shows a photo before a clipping, a film and a recording, and nothing without attachments',()=>{
  const m=(kind,o={})=>({kind,length:'',...o});
  assert.equal(M.tile({voices:[],others:[]}),null);
  const t=M.tile({voices:[{items:[m('audio',{length:'0:12'})]}],others:[m('video'),m('photo')]});
  assert.equal(t.item.kind,'photo');assert.equal(t.name,'打開照片、影片和錄音');assert.equal(M.tile({voices:[],others:[m('audio',{length:'0:12'})]}).note,'錄音 0:12');
});
test('subtitles: at most two lines of 16 characters, in order, without gaps inside a sentence',()=>{
  const cues=plain(M.subtitles([{time:0,text:'短句。'},{time:3,text:'那時候我在工廠上班，每天早上六點起床，搭公車去工廠，下班以後再自己回家煮飯。'}],12));
  assert.equal(cues.map(c=>c.lines.join('')).join(''),'短句。那時候我在工廠上班，每天早上六點起床，搭公車去工廠，下班以後再自己回家煮飯。');
  cues.forEach((c,i)=>{assert.ok(c.lines.length<=2&&c.lines.every(l=>[...l].length<=16&&!/^[，。]/.test(l)));if(i)assert.equal(c.from,cues[i-1].to);assert.ok(c.to>c.from&&c.to<=12);});
});
test('length, thumbnail and sign film are read from the sheet; pages to embed are not files',()=>{
  const [m]=S.toMedia([{_row:2,編號:'a1',事件編號:'l3',種類:'影片',標題:'t',連結:'media/a.mp4',長度:'1:05',縮圖:'images/a.jpg',手語影片:'https://www.youtube.com/watch?v=abcdefghijk'}],['l3'],[]);
  assert.equal(m.length,'1:05');assert.equal(m.thumb,'images/a.jpg');assert.equal(m.sign,'');assert.equal(m.link.src,'media/a.mp4');
});

test('samples are labelled, their files exist, and they give way to real attachments',()=>{
  const rows=JSON.parse(read('source/demo-media.json')),events=built(),problems=[],samples=S.toMedia(rows.map((r,i)=>({_row:i+2,...r})),events.map(e=>e.id),problems);
  assert.deepEqual(plain(problems),[]);assert.equal(samples.length,rows.length);
  for(const r of rows){assert.match(r['標題'],/示意|示範/);assert.match(r['圖說'],/不是/);assert.equal(r['說的人'],undefined);assert.ok(fs.existsSync(path.join(root,r['連結'])));}
  const has=media=>M.tile(M.attachments(events.find(e=>e.id==='n0'),M.withSamples(events,media,samples)));
  assert.equal(has([]).note,'示意圖');assert.equal(has([]).name,'打開示意圖');
  assert.equal(has([{kind:'photo',events:['n0'],speaker:'',length:''}]).note,'照片');
});
