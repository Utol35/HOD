import assert from 'node:assert/strict';
import '../dist/v16/core.js';
import '../dist/v16/engine.js';
import '../worker/schedule16.js';
globalThis.window=globalThis;
await import('../dist/career-data.js');
await import('../dist/v16/catalog.js');
const {H}=globalThis;
const {date,sum}=H;
H.notify=(s,to,text,leadId)=>s.notifications.push({to,text,leadId});
const start=H.date(H.today(),14-H.weekday(H.today())); // Future Monday
const slots=['0-17','1-17','2-17','3-17'];
const days=Array.from({length:7},(_,i)=>date(start,i));
const programs=H.programs.map(p=>p.id);
const teachers=[
  {id:'a',name:'А',slots:[...slots,'4-17','5-13'],experience:6,programs},
  {id:'b',name:'Б',slots:[...slots,'5-13'],experience:5,programs},
  {id:'c',name:'В',slots:['6-18'],experience:9,programs:['farm']}
];
const base={programId:'data',start,end:date(start,41),slots,reserve:['4-17','5-13'],curve:'flat',weekly:8};
const plan={...base,topics:H.programs.find(q=>q.id==='data').topics.filter(t=>!t.extra)};
const meetings=r=>r.lessons.filter(x=>!x.reserve);
function reconcile(p,r){
  assert.equal(sum(r.weeks,'hours')+r.missing,sum(p.topics,'hours'));
  assert.equal(sum(r.weeks,'live'),meetings(r).length);
  assert.equal(sum(r.weeks,'reserve'),r.lessons.filter(x=>x.reserve).length);
  assert.equal(r.deficit,meetings(r).filter(x=>!x.teacherId).length);
  assert.ok(r.weeks.every(w=>w.hours<=w.capacity&&w.hours===w.self+w.live&&sum(w.topics,'hours')===w.hours));
  assert.equal(new Set(r.lessons.map(x=>x.date+'-'+x.hour)).size,r.lessons.length);
  for(const x of r.lessons){
    assert.ok(x.date>=p.start&&x.date<=p.end);
    assert.ok((x.reserve?p.reserve:p.slots).includes(H.slotKey(x.date,x.hour)));
    assert.ok(!H.lessonBlocked(p,x.date));
  }
}
assert.equal(H.weekday(start),0);
assert.equal(H.validDate('2027-02-29'),false);
assert.equal(H.validDate('2028-02-29'),true);
for(const p of H.programs) {
  const topics=p.topics.filter(t=>!t.extra), n=Math.max(Math.ceil(sum(topics,'hours')/p.weekly),Math.ceil(sum(topics,'live')/4));
  const input={...base,weekly:p.weekly,programId:p.id,topics,end:date(start,n*7-1)};
  const r=H.schedule(input,teachers);
  assert.deepEqual(r.issues,[],p.name);
  assert.equal(r.deficit,0);
  reconcile(input,r);
}
for(const curve of ['flat','up','down','wave','adapt','exam','manual']){
  const input={...plan,curve,manual:[8,4,0,8,6,8,8,8,8,4],end:date(start,69)};
  const r=H.schedule(input,teachers);
  assert.equal(r.missing,0);
  reconcile(input,r);
  if(curve==='exam')assert.equal(r.weeks.at(-1).hours,0);
  if(curve==='manual')assert.equal(r.weeks[2].hours,0);
  if(curve==='up')assert.ok(r.weeks[0].hours<r.weeks.at(-1).hours);
}
const pause={...plan,breaks:days,end:date(start,48)};
const paused=H.schedule(pause,teachers);
reconcile(pause,paused);assert.equal(paused.missing,0);assert.equal(paused.weeks[0].hours,0);
for(const patch of [{slots:[]},{reserve:['0-17']},{breaks:['today']},{curve:'toString'},{weekly:0},{end:date(start,730)},
  {start:'2027-02-29'},{topics:[...plan.topics].reverse()},{curve:'manual',manual:[-1]}]){
  assert.ok(H.schedule({...plan,...patch},teachers).issues.length);
}
const short={...plan,end:date(start,6)};
const missing=H.schedule(short,teachers);
assert.ok(missing.missing>0&&missing.issues.length&&missing.alternatives.length);
reconcile(short,missing);
const noTeacher=H.schedule(plan,teachers.slice(2));
assert.equal(noTeacher.missing,0);
assert.equal(noTeacher.deficit,sum(plan.topics,'live'));
assert.ok(noTeacher.alternatives.length);
const small={...plan,end:date(start,20),weekly:2,slots:['0-17'],
 topics:[{id:'a',programId:'data',name:'А',requires:[],live:3,hours:6}]};
const pastSlot=H.schedule({...small,start:H.today(),end:H.today(),slots:[H.weekday(H.today())+'-0'],reserve:[]},teachers);
assert.equal(pastSlot.lessons.length,0);
assert.ok(pastSlot.missing>0);
const occupied=[{leadId:'other',date:start,hour:17,teacherId:'a'}];
const backup=H.schedule({...small,preferred:'a'},teachers,occupied,'lead');
assert.equal(meetings(backup)[0].teacherId,'b');
assert.equal(backup.leadTeacher,'a');
const alternative=H.schedule(small,teachers.slice(0,1),occupied,'lead');
assert.equal(alternative.deficit,1);assert.ok(alternative.alternatives.length);
const ordered=H.schedule({...small,slots:['0-17','1-17']},teachers.slice(0,1),occupied,'lead');
assert.equal(ordered.deficit,0);assert.equal(meetings(ordered)[0].date,date(start,1));
const mixed={...small,weekly:3,slots:['0-17','6-18'],topics:[...small.topics,{id:'b',programId:'farm',name:'Б',requires:['a'],live:1,hours:2}]};
const team=H.schedule(mixed,teachers);
assert.equal(team.deficit,0);assert.equal(team.missing,0);
assert.equal(meetings(team).at(-1).teacherId,'c');
const admin={role:'admin',id:'admin',name:'Админ'};
const student={role:'student',id:'lead',name:'Ученик'};
function fixture(){
  const r=H.schedule(small,[teachers[0]],[],'lead');
  const l={id:'lead',name:'Ира',plan:structuredClone(small),weeks:r.weeks,lessons:r.lessons,status:'learning',selfStudy:[{start,hours:1}],
    checks:[],leadTeacher:'a',requests:[],reports:[{success:'Готово'}],skills:[{name:'А'}]};
  meetings(l)[0].done=true;
  const s={demo:true,teachers,leads:[l],notifications:[]};
  return {l,s,post:(u,a)=>H.scheduleAction(s,u,a,l)};
}
{
  const {l,post}=fixture(), slots=meetings(l);
  const before=structuredClone(l), old=slots[1];
  const req={type:'schedule.request',kind:'series',lessonId:old.id,date:date(old.date,1),hour:17};
  assert.throws(()=>post({...student,id:'someone-else'},req));
  assert.throws(()=>post({role:'teacher',id:'a'},req));
  assert.throws(()=>post(admin,{...req,lessonId:slots[0].id}));
  post(student,req);
  assert.equal(l.requests[0].status,'pending');
  assert.deepEqual(l.lessons,before.lessons);
  const approve={type:'schedule.decide',requestId:l.requests[0].id,approve:true};
  assert.throws(()=>post(student,approve));
  post(admin,approve);
  assert.equal(l.requests[0].status,'approved');
  assert.deepEqual(meetings(l).map(x=>x.date),[start,date(start,8),date(start,15)]);
  assert.equal(l.plan.slots[0],'1-17');
  for(const field of ['selfStudy','reports','skills']) assert.deepEqual(l[field],before[field]);
  assert.deepEqual(meetings(l)[0],meetings(before)[0]);
  assert.deepEqual(l.weeks.map(w=>w.self),before.weeks.map(w=>w.self));
  assert.throws(()=>post(admin,approve));
}
{
  const {l,post}=fixture(), old=meetings(l)[1];
  post(student,{type:'schedule.request',kind:'move',lessonId:old.id,date:date(old.date,4),hour:17});
  assert.equal(l.requests[0].status,'approved');
  assert.equal(l.weeks[1].reserve,1);
  assert.equal(l.weeks[1].live,1);
  assert.equal(old.date,date(start,11));
  post(student,{type:'schedule.request',kind:'move',lessonId:old.id,date:date(start,8),hour:17});
  post(admin,{type:'schedule.decide',requestId:l.requests.at(-1).id,approve:false});
  assert.equal(old.date,date(start,11));assert.equal(l.requests.at(-1).status,'declined');
}
{
  const {s,l,post}=fixture(), old=meetings(l)[1];
  s.leads.push({id:'other',lessons:[{date:date(start,10),hour:17,teacherId:'b'}]});
  const req={type:'schedule.request',kind:'move',lessonId:old.id,date:date(start,10),hour:17,teacherId:'b'};
  assert.throws(()=>post(admin,req),/Нет свободного/);
  post(admin,{...req,date:old.date});
  assert.equal(old.teacherId,'b');
  l.checks.push({kind:'final',teacherId:'a',status:'submitted'});
  post(admin,{type:'schedule.lead',teacherId:'b'});
  assert.equal(l.checks[0].teacherId,'b');
}
{
  const {l,post}=fixture();
  l.checks.push({id:'check',topicId:'a',kind:'topic',status:'revise',attempts:[{}]});
  const req={type:'schedule.request',kind:'extension',checkId:'check',topicId:'a',date:date(start,11),hour:17};
  post(student,req);assert.equal(l.requests[0].status,'pending');
  post(admin,{type:'schedule.decide',requestId:l.requests.at(-1).id,approve:true});
  assert.equal(l.weeks[1].reserve,1);
  const repeat=meetings(l).find(x=>x.repeat);assert.ok(repeat.fromReserve);
  const end=date(l.plan.end,1);
  assert.throws(()=>post(admin,{...req,date:end}));
  repeat.done=true;
  assert.throws(()=>post(admin,{...req,date:end}));
  l.checks[0].attempts.push({});
  post(admin,{...req,date:end});
  assert.equal(l.plan.end,end);
  assert.equal(l.weeks.at(-1).live,1);
  assert.equal(sum(l.weeks,'hours'),8);
  assert.equal(sum(l.weeks,'self'),3);
  assert.equal(meetings(l).filter(x=>x.repeat).length,2);
}
console.log('Расписание · все профессии, семь профилей, паузы, уровни доступа, преподаватели, согласования, повторения и факт — OK');

// Render every scoped schedule and all agenda modes with script-like names.
// This checks HTML generation only, not browser geometry.
for (const file of ['learning','recommend'])await import('../dist/v16/'+file+'.js');
await import('../worker/release16.js');
await import('../worker/demo16.js');
const workspace=H.demo(), used=new Set();
for(const lead of workspace.leads){
  for(const q of lead.lessons.filter(x=>!x.reserve&&x.teacherId)){
    const key=q.date+'#'+q.hour+'#'+q.teacherId;
    assert.ok(!used.has(key),'Duplicate occupied hour '+key);
    used.add(key);
  }
}
const fake='<img src=x onerror=alert(1)>';
const handlers={};
globalThis.document={addEventListener:(name,fn)=>{handlers[name]=fn}};
globalThis.innerWidth=1600;
globalThis.U={
  s:workspace,user:admin,lead:id=>workspace.leads.find(l=>l.id===id),
  esc:value=>String(value??'').replaceAll('<','&lt;').replaceAll('"','&quot;'),
  icon:()=>'',avatar:()=>'',fmt:d=>d,
  render:()=>{},modal:()=>{}
};
await import('../dist/v16/schedule.js');
const {U}=globalThis;
let pages=0;
for(const lead of workspace.leads.filter(l=>l.lessons.length)){
  lead.name=fake;
  lead.plan.topics[0].name=fake;
  for(const who of [admin,...workspace.staff,{role:'student',id:lead.id},{role:'teacher',id:lead.leadTeacher}]) {
    U.user=who;
    for(const hs of ['week','agenda']) {
      U.schedule(lead);
      await handlers.click({target:{closest:()=>({dataset:{hs}})}});
      const html=U.schedule(lead);
      assert.ok(!html.includes(fake));
      assert.ok(!html.includes('NaN')&&!html.includes('undefined'));
      assert.ok(html.includes('hs-graphs')&&html.includes('hs-seg')&&html.includes('hs-calendar'));
      pages++;
    }
  }
}
U.user=admin;
assert.ok(U.schedule().includes('hs-toolbar'));
console.log('Демо · '+used.size+' уникальных назначений без конфликтов, '+pages+' представлений расписания — OK');

// Reserve add-on: the proposal pins source version, exact dates and workload.
// Neither side may approve its own request or replace an already occupied hour.
function addOnCase(){
  const {s,l,post}=fixture();
  const p=H.programs.find(x=>x.id==='data'), extra=p.topics.find(x=>x.id==='data-7');
  const before=structuredClone(l);
  const first=H.reserveWindows(l)[0];
  const ask={type:'schedule.topic',programId:p.id,version:p.version,topicId:extra.id,firstId:first.id,hours:1,live:1};
  const prerequisite={kind:'topic',topicId:'data-3',status:'passed',id:'aggregation'};
  l.checks.push(prerequisite);
  const decide=approve=>({type:'schedule.decide',requestId:l.requests.at(-1).id,approve});
  return {s,l,post,p,extra,before,first,ask,prerequisite,decide};
}
{
  const {s,l,post,p,extra,before,first,ask,decide}=addOnCase();
  assert.throws(()=>post({role:'teacher',id:'a'},ask));
  assert.throws(()=>post({...student,id:'other'},ask));
  assert.throws(()=>post(student,{...ask,version:p.version+1}));
  assert.throws(()=>post(student,{...ask,firstId:H.reserveWindows(l).at(-1).id}),/резерва/);
  const check=l.checks.pop();
  assert.throws(()=>post(student,ask),/навыки/);
  check.status='revise'; l.checks.push(check);
  assert.throws(()=>post(student,ask),/навыки/);
  check.status='passed';
  post(student,ask);
  assert.deepEqual(l.lessons,before.lessons);
  assert.deepEqual(l.weeks,before.weeks);
  assert.deepEqual(l.plan,before.plan);
  assert.equal(l.requests[0].hours,extra.hours);
  assert.equal(l.requests[0].status,'pending');
  assert.throws(()=>post(student,ask));
  assert.throws(()=>post(student,decide(true)));
  const prev=structuredClone(l.lessons);
  check.status='revise';
  assert.throws(()=>post(admin,decide(true)),/навыки/);
  assert.deepEqual(l.lessons,prev);
  check.status='passed';
  first.reserve=false;
  assert.throws(()=>post(admin,decide(true)),/недоступен/);
  first.reserve=true;
  s.leads.push({id:'other',lessons:[{date:first.date,hour:first.hour,teacherId:'a'}]});
  assert.throws(()=>post(admin,decide(true)),/преподавателя/);
  s.leads.pop();
  post(admin,decide(true));
  assert.equal(l.requests[0].status,'approved');
  assert.equal(l.plan.topics.at(-1).id,extra.id);
  assert.equal(l.plan.topics.at(-1).extra,true);
  assert.equal(l.plan.topics.at(-1).sourceVersion,p.version);
  assert.equal(l.plan.end,before.plan.end);
  assert.deepEqual(meetings(l).filter(q=>q.topicId!==extra.id),meetings(before));
  assert.equal(meetings(l).filter(q=>q.topicId===extra.id).length,extra.live);
  assert.ok(meetings(l).filter(q=>q.topicId===extra.id).every(q=>q.fromReserve&&q.teacherId&&!q.repeat));
  assert.equal(sum(l.weeks,'hours'),sum(before.weeks,'hours')+extra.hours);
  assert.equal(sum(l.weeks,'reserve'),sum(before.weeks,'reserve')-extra.hours);
  for(const key of ['skills','selfStudy','reports'])assert.deepEqual(l[key],before[key]);
  assert.equal(H.studySummary(l).hours,H.studySummary(before).hours);
  assert.ok(l.weeks.every(w=>w.hours<=w.capacity&&w.live+w.self===w.hours));
  assert.throws(()=>post(admin,decide(true)));
  assert.throws(()=>post(student,{...ask,firstId:H.reserveWindows(l)[0].id}));
}
{
  const {s,l,post,ask,decide}=addOnCase();
  for(const w of l.weeks)w.capacity=8;
  post(admin,ask);
  const r=l.requests.at(-1);
  assert.equal(r.status,'proposed');
  assert.equal(r.slots.length,1);
  assert.throws(()=>post(admin,decide(true)));
  const consent={type:'schedule.consent',requestId:r.id,approve:true};
  assert.throws(()=>post(admin,consent));
  post(student,consent);
  assert.equal(r.status,'pending');
  assert.ok(r.consentedAt);
  assert.equal(l.plan.topics.length,1);
  post(admin,decide(true));
  assert.equal(l.plan.topics.length,2);
  const second=H.programs.find(q=>q.id==='qa');
  post(student,{...ask,firstId:H.reserveWindows(l)[0].id,programId:second.id,version:second.version,topicId:second.topics[0].id});
  assert.equal(l.plan.topics.length,2);
  post(admin,decide(true));
  assert.equal(l.plan.topics.length,3);
  assert.equal(l.requests.filter(r=>r.status==='approved').length,2);
  assert.ok(s.notifications.some(n=>n.to==='admin'));
}
{
  const {l,post,ask,before}=addOnCase();
  post(admin,ask);
  post(student,{type:'schedule.consent',requestId:l.requests[0].id,approve:false});
  assert.equal(l.requests[0].status,'declined');
  assert.deepEqual(l.plan,before.plan);
  assert.deepEqual(l.lessons,before.lessons);
  l.checks.push({kind:'final'});
  assert.throws(()=>post(student,ask),/аттестации/);
}
console.log('Расширение через резерв · согласия, проверка зависимостей, вместимость, конфликт, несколько тем и сохранение факта — OK');
{
  const {s,l,post,ask}=addOnCase();
  s.templates=[];
  U.s=s; U.lead=id=>s.leads.find(q=>q.id===id);
  U.close=()=>{}; U.toast=()=>{};
  U.send=async action=>post(U.user,action);
  post(admin,ask);
  const req=l.requests[0];
  const click=hs=>handlers.click({target:{closest:()=>({dataset:{hs,hsl:l.id,hsx:req.id}})}});
  U.user=student;
  const consent=U.schedule(l);
  assert.ok(consent.includes('Подтвердить запрос')&&consent.includes(req.description)&&consent.includes(req.slots[0].date));
  await click('consent');
  assert.equal(req.status,'pending');
  U.user=admin;
  const approval=U.schedule(l);
  assert.ok(approval.includes('Добавить в программу')&&approval.includes(req.result));
  await click('accept');
  assert.equal(req.status,'approved');
  assert.ok(U.schedule(l).includes(req.name));
}

// v17: distinguish budget limits from actual windows and staff. Freeze the
// reference date only for this example from the December interview.
{
  const originalTime=H.time,originalToday=H.today;
  try {
    H.time=()=> '2026-12-20T11:00';
    H.today=()=> '2026-12-20';
    const input={...plan,start:'2026-12-21',end:'2027-01-31',weekly:6,
      slots:['1-18','3-18'],reserve:['5-11']};
    const staff=[{...teachers[0],slots:[...input.slots],name:'Дарья <script>'}];
    const before=structuredClone(input);
    const r=H.schedule(input,staff);
    assert.deepEqual(r.fit,{capacity:36,windows:12,shortfall:12,windowShortfall:0});
    assert.equal(r.missing,12);
    assert.ok(!r.alternatives.some(x=>/слот|резерв|окн/.test(x)));
    const choices=H.scheduleChoices(input,r,staff);
    assert.deepEqual(choices.map(c=>[c.kind,c.end,c.weeks,c.weekly,c.live,c.self,c.reserve,c.deficit]),[
      ['end','2027-02-14',8,6,12,36,8,0],['weekly','2027-01-31',6,8,12,36,6,0]
    ]);
    assert.deepEqual(before,input);
    for (const c of choices) {
      const q={...input,weekly:c.weekly,end:c.end};
      const ready=H.schedule(q,staff);
      reconcile(q,ready);
      assert.equal(ready.issues.length,0);
      assert.equal(ready.missing,0);
      assert.equal(sum(ready.weeks,'live'),12);
      assert.equal(sum(ready.weeks,'self'),36);
      assert.equal(sum(ready.weeks,'reserve'),c.reserve);
      assert.deepEqual(H.scheduleChoices(q,ready,staff),[]);
      const prior=U.s;U.s={teachers:staff};
      const output=U.planWindows(q,ready);
      assert.match(output,/Вт 18:00/);assert.match(output,/Чт 18:00/);assert.match(output,/Сб 11:00/);
      assert.doesNotMatch(output,/<script>|undefined|NaN/);
      assert.equal((output.match(/<li>/g)||[]).length,ready.lessons.length);
      U.s=prior;
    }
    const constrained={...input,weekly:8,slots:['1-18']};
    const shortage=H.schedule(constrained,staff);
    assert.equal(shortage.fit.shortfall,0);
    assert.equal(shortage.fit.windowShortfall,6);
    const longer=H.scheduleChoices(constrained,shortage,staff);
    assert.deepEqual(longer.map(c=>c.kind),['end']);
    assert.equal(longer[0].weeks,12);
    const vacant=H.schedule({...input,slots:[]},staff);
    assert.equal(vacant.missing,48);assert.equal(sum(vacant.weeks,'hours'),0);
    const empty=H.schedule({...input,weekly:8},[]);
    assert.equal(empty.missing,0);assert.equal(empty.deficit,12);
    assert.ok(U.planWindows(input,empty).includes('Нет преподавателя на 12 ч'));
    assert.ok(H.scheduleChoices(input,r,[]).every(c=>c.deficit===12));
    const holidays={...input,breaks:Array.from({length:7},(_,i)=>date(input.start,i))};
    const shifted=H.scheduleChoices(holidays,H.schedule(holidays,staff),staff);
    assert.equal(shifted.length,1);
    assert.equal(shifted[0].weeks,9);
    assert.equal(shifted[0].reserve,8);
    for(const curve of ['flat','up','down','wave','adapt','exam','manual']){
      const q={...input,curve,manual:[6,4,6,0,3,6]};
      const current=H.schedule(q,staff);
      const options=H.scheduleChoices(q,current,staff);
      assert.ok(options.length>=1,curve);
      for(const option of options) {
        const {end,weekly,weeks}=option;
        const candidate={...q,end,weekly,manual:Array.from({length:weeks},(_,i)=>q.manual[i]??weekly)};
        const result=H.schedule(candidate,staff);
        reconcile(candidate,result);
        assert.equal(result.missing,0);
        assert.equal(result.deficit,0);
        assert.equal(sum(result.weeks,'reserve'),option.reserve);
      }
    }
  } finally {
    H.time=originalTime; H.today=originalToday;
  }
}
console.log('v17 · лимит, доступные окна, команда, два варианта расписания, семь профилей и сводка для семьи — OK');

// A downward correction in a partially filled week must feed through to the
// projection. Project only subsequent weeks, excluding reserve from both totals.
{
  const {l}=fixture();
  l.selfStudy[0].hours=1;
  assert.match(U.scheduleChart(l.plan,l,l),/Прогноз к сроку · 6 ч/);
  l.selfStudy[0].hours=0;
  const html=U.scheduleChart(l.plan,l,l);
  assert.match(html,/Прогноз к сроку · 5 ч/);
  assert.match(html,/Пройдено <b>1 из 6 ч/);
  assert.equal(l.lessons.filter(x=>x.done).length,1);
}
