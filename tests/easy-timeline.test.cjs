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

// A small stand-in for Google's services: enough to run the update of the questionnaire and a submission.
function google(){
  const props={questionnaireId:'q'},shared=[],alerts=[],toasts=[];let triggers=['onQuestionnaireSubmit'];
  const sheet=(name,rows)=>{const cell=(r,c,h=1,w=1)=>({getRow:()=>r,getNumRows:()=>h,getSheet:()=>me,getDisplayValues:()=>Array.from({length:h},(_,i)=>Array.from({length:w},(_,j)=>String((rows[r-1+i]||[])[c-1+j]??''))),
    setValue(v){(rows[r-1]=rows[r-1]||[])[c-1]=v;return this},setValues(v){v.forEach((x,i)=>x.forEach((y,j)=>{(rows[r-1+i]=rows[r-1+i]||[])[c-1+j]=y}));return this},setNumberFormat(){return this},setFontWeight(){return this},setBackground(){return this},setDataValidation(){return this}});
    const me={rows,getName:()=>name,getRange:cell,getDataRange:()=>cell(1,1,rows.length,rows[0].length),getLastColumn:()=>rows[0].length,getMaxColumns:()=>26,getMaxRows:()=>1000,getLastRow:()=>rows.length};return me;};
  const S0=JSON.parse(read('source/sheet-snapshot.json')).events,EH=['編號','顯示','類型','日期','標題'];
  const sheets={事件:sheet('事件',[EH,...S0.map(e=>EH.map(h=>e[h]||''))]),附件:sheet('附件',[['編號','顯示','事件編號','種類','標題','連結','圖說','替代文字','內文','逐字稿','來源與授權','新增時間']])};
  const items=[],item=(type,title)=>{const o={title,type,getTitle:()=>o.title,getIndex:()=>items.indexOf(o),asListItem:()=>o};for(const k of ['Title','HelpText','ChoiceValues','Required','Validation'])o['set'+k]=v=>{o[k==='Title'?'title':k]=v;return o};items.push(o);return o;};
  for(const [t,n] of [['LIST','事件'],['M','種類'],['M','說的人'],['T','標題'],['FILE_UPLOAD','檔案'],['T','連結'],['T','逐字稿'],['T','來源與授權'],['T','填寫人']])item(t,n);
  const form={getItems:t=>items.filter(i=>!t||i.type===t),addTextItem:()=>item('T',''),addCheckboxItem:()=>item('C',''),setDescription(d){form.d=d},setConfirmationMessage(){},moveItem(a,b){items.splice(b,0,...items.splice(a,1))}};
  const validation={setHelpText(){return this},requireTextMatchesPattern(p){this.p=p;return this},build(){return this},requireValueInList(){return this},setAllowInvalid(){return this}};
  const box=vm.createContext({console,PropertiesService:{getDocumentProperties:()=>({getProperty:k=>props[k]??null,setProperty(k,v){props[k]=v},deleteProperty(k){delete props[k]}})},
    SpreadsheetApp:{getActiveSpreadsheet:()=>({getSheetByName:n=>sheets[n],toast:t=>toasts.push(t)}),getUi:()=>({alert:(...a)=>alerts.push(a.join('\n')),ButtonSet:{}}),newDataValidation:()=>validation},
    FormApp:{openById:()=>form,ItemType:{LIST:'LIST',FILE_UPLOAD:'FILE_UPLOAD'},createTextValidation:()=>validation},DriveApp:{Access:{},Permission:{},getFileById:id=>({setSharing(){shared.push(id)}})},
    LockService:{getDocumentLock:()=>({waitLock(){},releaseLock(){}})},Utilities:{formatDate:()=>'2026-12-29 10:00'},Session:{getScriptTimeZone:()=>''},
    ScriptApp:{getProjectTriggers:()=>triggers.map(n=>({n,getHandlerFunction:()=>n})),deleteTrigger(t){triggers=triggers.filter(x=>x!==t.n)},newTrigger:n=>({forSpreadsheet(){return this},onFormSubmit(){return this},onEdit(){return this},create(){triggers.push(n)}})}});
  vm.runInContext(read('sheet/Code.gs'),box);
  return {box,items,form,sheets,shared,alerts,toasts,validation,triggers:()=>triggers};
}
test('the existing questionnaire is updated in place, once, and missing columns are added',()=>{
  const g=google();g.box.upgradeQuestionnaire();g.box.upgradeQuestionnaire();
  assert.deepEqual(g.items.map(i=>i.title),['事件','種類','說的人','標題','檔案','連結','長度','逐字稿','來源與授權','填寫人','同意公開']);
  assert.equal(g.items.at(-1).Required,true);assert.match(g.form.d,/先由管理年表的人看過/);assert.equal(g.items[0].ChoiceValues.length,50);
  assert.deepEqual(g.triggers(),['onQuestionnaireSubmit','onReviewEdit']);assert.ok(plain(G.MEDIA_HEADERS).every(h=>g.sheets['附件'].rows[0].includes(h)));
  assert.ok(new RegExp(g.validation.p).test('1:05')&&!new RegExp(g.validation.p).test('65'));assert.match(g.alerts[0],/長度、同意公開/);assert.match(g.alerts[1],/已經是新版/);
});
test('a submission stays hidden and private until its 顯示 is changed to 是',()=>{
  const g=google(),id='abcdefghij1234567890',media=g.sheets['附件'];g.box.upgradeQuestionnaire();
  g.box.onQuestionnaireSubmit({namedValues:{事件:['1990｜x〔l3〕'],種類:['錄音'],標題:['訪談'],檔案:['https://drive.google.com/open?id='+id],長度:['1:05'],同意公開:['我確認']}});
  const col=h=>media.rows[0].indexOf(h),shown=()=>S.toMedia([Object.fromEntries(media.rows[0].map((h,i)=>[h,media.rows[1][i]]))],['l3'],[]);
  assert.equal(media.rows[1][col('顯示')],'否');assert.equal(media.rows[1][col('長度')],'1:05');assert.equal(shown().length,0);assert.deepEqual(g.shared,[]);
  const edit=()=>g.box.onReviewEdit({range:media.getRange(2,col('顯示')+1)});
  edit();assert.deepEqual(g.shared,[]);media.rows[1][col('顯示')]='是';edit();edit();assert.deepEqual(g.shared,[id]);assert.equal(shown()[0].length,'1:05');
  // Somebody else's link pasted into the sheet is never shared.
  media.rows[1][col('連結')]='https://drive.google.com/file/d/zzzzzzzzzzzzzzz/view';edit();assert.deepEqual(g.shared,[id]);
});
