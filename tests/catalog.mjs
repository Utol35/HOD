import assert from 'node:assert/strict';
import '../dist/v16/core.js';
globalThis.window=globalThis;
await import('../dist/career-data.js');
await import('../dist/v16/catalog.js');
await import('../worker/templates16.js');
await import('../dist/v16/engine.js');
const {H,HodCareerData}=globalThis;
const sum=(a,k)=>a.reduce((n,t)=>n+t[k],0);
const ids=new Set();
function validate(p){
  const seen=new Map();
  assert.ok(p.entry&&p.goal&&p.audience&&p.final&&p.name&&p.terms);
  for (const t of p.topics) {
    assert.ok(!ids.has(t.id),t.id);
    ids.add(t.id);
    assert.ok(t.name&&t.description&&t.skill&&t.result&&t.task&&t.criteria,t.id);
    assert.ok(t.requires.every(id=>seen.has(id)&&(t.extra||!seen.get(id).extra)),t.id);
    assert.ok(t.shared.every(code=>H.sharedSkills[code]));
    assert.ok(t.programId===p.baseId);
    assert.ok(t.parts.length===7&&t.live>0&&t.live===t.parts[0]);
    assert.ok(t.parts.every(n=>Number.isInteger(n)&&n>=0));
    assert.equal(t.parts.reduce((a,b)=>a+b,0),t.hours);
    const original=structuredClone(t);
    for(const hours of [1,2,t.hours,9,23,37,499,500]) {
      const resized=H.resize(t,hours);
      assert.equal(resized.hours,hours);
      assert.equal(resized.parts.reduce((a,b)=>a+b,0),hours);
      assert.ok(resized.live>0&&resized.live===resized.parts[0]);
      if(hours===t.hours)assert.deepEqual(resized,t);
    }
    assert.deepEqual(t,original);
    seen.set(t.id,t);
  }
}
assert.equal(H.programs.length,14);
for(const p of H.programs){
  validate(p);
  const old=HodCareerData.programs[p.id];
  assert.equal(old.name,p.name);
  assert.ok(old.branches.every(b=>p.topics.some(t=>t.extra&&t.name===b.name&&t.hours===b.hours)));
  assert.ok(p.topics.some(t=>t.extra&&t.hours<=10));
  assert.ok(p.topics.some(t=>t.requires.length===0));
  const required=p.topics.filter(t=>!t.extra);
  assert.ok(required.length>=5);
  const weeks=Math.ceil(sum(required,'hours')/p.weekly);
  const slots=['0-17','1-17','2-17','3-17'];
  const teacher={id:'mentor',experience:5,programs:[p.id],slots};
  for(let day=0;day<7;day++){
    const start=H.date('2030-01-01',day);
    const r=H.schedule({programId:p.id,topics:required,start,end:H.date(start,weeks*7-1),
      weekly:p.weekly,slots,reserve:['4-17','5-13'],breaks:[],curve:'flat'},[teacher]);
    assert.deepEqual(r.issues,[],p.name);
    assert.equal(r.missing+r.deficit,0,p.name);
    assert.equal(sum(r.weeks,'hours'),sum(required,'hours'));
    assert.equal(sum(r.weeks,'live'),sum(required,'live'));
  }
}
assert.equal(H.transitions.length,16);
assert.equal(Object.keys(H.sharedSkills).length,13);
for(const item of H.transitions) {
  assert.ok(H.programs.find(p=>p.id===item.from));
  assert.ok(H.programs.find(p=>p.id===item.to));
  const source=H.programs.find(p=>p.id===item.from);
  const codes=source.topics.flatMap(t=>t.shared);
  assert.ok(item.skills.match(/[A-Z]+/g).some(k=>codes.includes(k)),item.label);
}
const data=H.programs.find(p=>p.id==='data');
const core=data.topics.filter(t=>!t.extra);
assert.equal(sum(core,'live'),12);
assert.equal(sum(core,'hours'),48);
for (const word of ['JOIN','HAVING','оконные','PostgreSQL','DWH','GRANT']) {
  assert.ok(JSON.stringify(data).toLowerCase().includes(word.toLowerCase()));
}
const total=ids.size;

const teacher={id:'teacher',role:'teacher',name:'Преподаватель'};
const admin={id:'admin',role:'admin',name:'Администратор'};
const other={id:'other',role:'teacher',name:'Коллега'};
const learner={id:'student',role:'student'};
const s={org:{id:"organization"},teachers:[{...teacher,programs:['data']},{...other,programs:['data']}],templates:[],notifications:[]};
H.notify=(s,to,text)=>s.notifications.push({to,text});
const action=(u,action,a)=>H.templatesAction(s,u,{...a,type:'template.'+action});
const create=(p,u=teacher)=>action(u,'save',{program:p});
assert.throws(()=>create(data,learner));
assert.throws(()=>create(H.programs[1]));
const malformed=structuredClone(data);
malformed.topics[0].requires=[malformed.topics[1].id];
assert.throws(()=>create(malformed));
malformed.topics[0].requires=[];
malformed.topics[0].extra=true;
assert.throws(()=>create(malformed));
malformed.topics[0].extra=false;
malformed.topics[1].parts[0]=0;
assert.throws(()=>create(malformed));

const {id}=create(data);
const period={id:data.id,version:1,topicId:data.topics[0].id,months:6};
assert.throws(()=>action(teacher,'period',period));
assert.throws(()=>action(admin,'period',{...period,months:0}));
assert.throws(()=>action(admin,'period',{...period,topicId:'no-such-topic'}));
action(admin,'period',period);
assert.equal(s.org.skillMonths[period.topicId],6);
const first={id,version:1};
const draft=s.templates[0];
validate(draft);
assert.equal(draft.state,'draft');
assert.throws(()=>action(teacher,'publish',first));
assert.throws(()=>action(other,'submit',first));
assert.throws(()=>action(other,'save',{...first,program:draft}));
action(teacher,'submit',first);
assert.throws(()=>action(teacher,'save',{...first,program:draft}));
assert.throws(()=>action(teacher,'publish',first));
assert.throws(()=>action(admin,'return',first));
action(admin,'return',{...first,note:'Уточните предмет.'});
assert.equal(draft.state,'returned');
action(teacher,'save',{...first,program:{...draft,name:'SQL для начинающих'}});
action(teacher,'submit',first);
action(admin,'publish',first);
const published=s.templates[0];
assert.equal(published.state,'published');
const enrolled=structuredClone(published);
action(teacher,'save',{...first,program:{...published,name:'SQL в работе'}});
const v2={id,version:2};
assert.equal(s.templates[0].version,2);
validate(s.templates[0]);
assert.throws(()=>action(other,'publish',v2));
assert.throws(()=>action(teacher,'publish',first));
action(teacher,'publish',v2);
assert.equal(s.templates.filter(p=>p.id===id&&p.state==='published').length,1);
assert.equal(published.state,'archived');
assert.deepEqual(published.topics,enrolled.topics);
assert.equal(enrolled.name,'SQL для начинающих');
assert.equal(s.templates[0].name,'SQL в работе');
const blank=create({...data,goal:'',topics:[]},admin);
assert.throws(()=>action(admin,'publish',{...blank,version:1}));
action(admin,'discard',{...blank,version:1});
assert.equal(s.templates.length,2);

// Exercise all program details and editors without a browser or network.
const handlers={};
globalThis.document={addEventListener:(name,fn)=>{handlers[name]=fn;}};
let body;
const U=globalThis.U={
  s:{...s,org:{id:'organization'}},user:admin,
  esc:v=>String(v??'').replaceAll('<','&lt;').replaceAll('>','&gt;'),icon:name=>name,
  modal:(title,html)=>{body=html;return {querySelector:()=>null};}
};
await import('../dist/v16/library.js');
const click=(lib,p)=>handlers.click({target:{closest:()=>({dataset:{lib,libKey:p.id+':'+p.version}})}});
assert.ok(U.library().includes('Аналитик данных'));
for(const p of H.programs){
  await click('open',p);
  assert.ok(body.includes(p.final));
  assert.ok(body.includes('Карта навыков'));
  assert.ok(!/undefined|NaN/.test(body));
  for(const tag of ['span','div','details','section','button','summary']){
    assert.equal(body.match(new RegExp('<'+tag+'[ >]','g'))?.length,body.match(new RegExp('</'+tag+'>','g'))?.length,tag+' '+p.id);
  }
  assert.ok(body.includes('Создать копию'));
  await click('copy',p);
  assert.ok(body.includes('Сохранить черновик'));
  assert.ok(body.includes('Предварительные темы'));
}
U.user=learner;
assert.ok(!U.library().includes('Новая программа'));
await click('open',data);
assert.ok(!body.includes('Создать копию'));
console.log('Catalog OK:',H.programs.length,'professions,',total,'topics,',H.transitions.length,'bridges, resize, ACL, graph, version pinning and UI rendering');
