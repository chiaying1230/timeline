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
  assert.equal(got.others.length,2);assert.equal(got.photos,undefined);assert.equal(problems.length,1);
});
test('site and Apps Script agree on the speaker names',()=>{
  assert.deepEqual(plain(G.SPEAKERS),Object.keys(S.SPEAKERS));assert.deepEqual(plain(M.SPEAKERS.map(s=>s[1])),plain(G.SPEAKERS));
  assert.equal(G.MEDIA_HEADERS[G.MEDIA_HEADERS.length-1],'說的人');
  const base={'事件':['1990｜x〔l3〕'],'種類':['文字'],'標題':['t'],'文字內容':['話']};
  assert.equal(G.recordsFromResponse({...base,'說的人':['智能障礙者']})[0]['說的人'],'智能障礙者');assert.equal(G.recordsFromResponse(base)[0]['說的人'],'');
  assert.equal(G.validateAttachment({eventId:'l3',kind:'文字',title:'t',text:'x',speaker:'教育工作者'}),'');
  assert.notEqual(G.validateAttachment({eventId:'l3',kind:'文字',title:'t',text:'x',speaker:'路人'}),'');
});
test('the notice shows only for listed words, not inside other words',()=>{
  const {noticeWords:words,noticeNotWords:not}=JSON.parse(fs.readFileSync(path.join(__dirname,'../source/site-config.json'),'utf8'));
  const event=o=>({title:'',plain:'',easy:'',happened:'',matters:'',summary:'',source:'',...o}),none={voices:[],others:[]},hurts=(o,has=none)=>M.hurts(M.shown(event(o),has),words,not);
  assert.equal(hurts({title:'拒收輕度智障'}),true);assert.equal(hurts({summary:'中央日報的報導。用詞：白痴／低能；'}),false);assert.equal(hurts({title:'智障',plain:'換過的標題',easy:'介紹'}),false);
  assert.equal(hurts({easy:'介紹'},{voices:[],others:[{title:'信',text:'以前叫我低能',segments:[]}]}),true);assert.equal(hurts({easy:'智障和心智障礙'}),true);
  assert.equal(hurts({title:'心智障礙者家長團體'}),false);assert.equal(hurts({easy:'智能障礙'}),false);assert.equal(hurts({easy:'降低能力要求'}),false);
});
