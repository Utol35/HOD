import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import '../dist/v16/core.js';
globalThis.window=globalThis;
await import('../dist/career-data.js');
await import('../dist/v16/catalog.js');
await import('../dist/v16/engine.js');
await import('../worker/interview16.js');
await import('../worker/release16.js');

const {H}=globalThis;
const admin={id:'admin',name:'Администратор',role:'admin'};
const sql=H.programs.find(p=>p.id==='data');
function setup(p=sql) {
  const l=H.newLead({name:'Ученик'});
  l.status='interview';
  const s=H.empty('Школа','Владелец',true);
  const topics=p.topics.filter(t=>!t.extra), weeks=Math.ceil(H.sum(topics,'hours')/p.weekly);
  const slots=['0-17','1-17','2-17','3-17'];
  s.leads.push(l);
  s.teachers.push({id:'t',name:'Ведущий',programs:[p.id],experience:6,slots});
  const plan={programId:p.id,version:p.version,topics,start:H.date(H.today(),1),end:H.date(H.today(),7*weeks),
    weekly:p.weekly,curve:'flat',slots,reserve:['4-17','5-13']};
  const draft={leadId:l.id,step:1,goal:p.goal,child:true,interests:'Практика',parents:'Проект',programId:p.id,plan};
  const apply=(type,params={},user=admin)=>H.interviewAction(s,user,{type,...draft,...params},l,{});
  return {l,s,plan,apply};
}
for(const p of H.programs) {
  const {l,apply,plan}=setup(p);
  await apply('goal');
  assert.equal(l.parents,'Проект');
  await apply('plan',{step:2,calculated:true});
  await apply('offer',{step:2,calculated:true});
  assert.equal(l.status,'offer');
  assert.equal(l.leadTeacher,'t');
  assert.equal(H.sum(l.weeks,'hours'),H.sum(plan.topics,'hours'));
  assert.equal(l.lessons.filter(x=>!x.reserve).length,H.sum(plan.topics,'live'));
  await assert.rejects(apply('plan'),/открытой встрече/);
}
{
  const {l,apply}=setup();
  await assert.rejects(apply('chat',{text:'Проба'},{role:'student',id:l.id}),/администратор/);
  await assert.rejects(apply('goal',{},{role:'teacher',id:'t'}),/администратор/);
  assert.equal(l.messages.length,0);
  H.ai=async()=>{throw new Error('offline')};
  await apply('chat',{text:'Интересуюсь SQL, хочу освоить JOIN'});
  assert.equal(l.suggestion,'data');
  assert.match(l.messages.at(-1).text,/Аналитик данных/);
  H.ai=async()=>'{"id":"invented","question":"Какой результат ожидаете?"}';
  await apply('chat',{text:'Вт и чт в 18, 6 ч в неделю'});
  assert.deepEqual(l.timingHint,{slots:['1-18','3-18'],weekly:6});
  assert.notEqual(l.suggestion,'invented');
  assert.equal(l.plan,null,'Text suggestions must not mutate the plan');
  await apply('chat',{text:'Пн и пт с 18:00 до 20:00'});
  assert.deepEqual(l.timingHint.slots,['0-18','0-19','4-18','4-19']);
  await apply('chat',{text:'Не могу в понедельник в 15:00'});
  assert.equal(l.timingHint,null,'A conflicting answer must clear the previous suggestion');
}
{
  const {l,plan,apply}=setup();
  const [first,...remaining]=plan.topics;
  const raw={...plan,topics:remaining,credited:[first.id]};
  await assert.rejects(apply('offer',{plan:raw}));
  const skill={skill:first.skill,checkId:'check',topicId:first.id,until:H.date(H.today(),-1)};
  l.skills.push(skill);
  await assert.rejects(apply('offer',{plan:raw}));
  skill.until=H.date(H.today(),7);
  await apply('offer',{step:2,calculated:true,plan:raw});
  assert.equal(H.sum(l.weeks,'hours'),48-first.hours);
  assert(!l.lessons.some(x=>x.topicId===first.id));
  assert(!l.plan.topics.some(t=>t.requires.includes(first.id)));
  assert.equal(l.skills[0].checkId,'check');
  assert.deepEqual(l.plan.creditedTopics,[{id:first.id,skill:first.skill,name:first.name}]);
}
{
  const {l,plan,apply}=setup();
  const reject=patch=>assert.rejects(apply('offer',{step:2,calculated:true,plan:{...plan,...patch}}));
  await reject({topics:plan.topics.slice(1)});
  await reject({topics:[...plan.topics,plan.topics[0]]});
  await reject({topics:plan.topics.toReversed()});
  await reject({slots:[]});
  await reject({slots:['1-24']});
  await reject({slots:[plan.reserve[0]]});
  await reject({end:plan.start});
  await reject({weekly:0});
  await reject({version:2});
  await reject({topics:[{...plan.topics[0],hours:.5}]});
  const injected={...plan.topics[0],live:0,parts:[0],skill:'Неизвестный навык',task:'Подделка',requires:[]};
  await apply('plan',{plan:{...plan,topics:[injected]}});
  assert.deepEqual(l.plan.topics[0],plan.topics[0]);
  l.lessons.push({done:true});
  await assert.rejects(apply('plan'),/проведённые занятия/);
}
{
  // Exercise the event handlers with a small DOM adapter, separately from browser QA.
  const {l,s}=setup();
  const listeners={};
  let modal='',page='';
  const node={scrollIntoView(){},focus(){},matches(){return false},innerHTML:''};
  const document={
    addEventListener:(name,fn)=>(listeners[name]??=[]).push(fn),
    querySelector:()=>node,querySelectorAll:()=>[]
  };
  const U={s,user:admin,page:'interview',lead:()=>l,avatar:()=>'',programs:()=>H.programs,
    icon:()=>'<svg></svg>',esc:x=>String(x),fmt:x=>x,toast:()=>{},
    send:a=>H.interviewAction(s,U.user,a,l,{}),modal:title=>{modal=title},close(){},go:p=>{page=p}};
  const context={H,U,document,requestAnimationFrame(){},structuredClone,setTimeout,clearTimeout};
  for(const name of ['interview','schedule']) {
    runInNewContext(readFileSync(new URL('../dist/v16/'+name+'.js',import.meta.url),'utf8'),context);
  }
  const html=()=>U.interview(l);
  const click=(iv,v)=>listeners.click[0]({target:{closest:()=>({dataset:{iv,v}})}});
  const change=(ivField,value)=>listeners.change[0]({target:{dataset:{ivField},value,validity:{valid:true}}});
  assert.match(html(),/Личная цель/);
  change('program','data');
  await click('step','1');
  assert.match(html(),/Темы программы/);
  await click('remove',sql.topics[0].id);
  assert.match(html(),/Проверить порядок/);
  await click('repairApply');
  await click('recalc');
  await click('step','2');
  assert.match(html(),/Баланс часов/);
  assert.match(html(),/Нагрузка по неделям/);
  change('curve','manual');
  assert.match(html(),/data-iv-field="manual0"/);
  change('curve','up');
  await click('step','3');
  assert.equal(modal,'Предложение для семьи');
  await click('finish');
  assert.equal(page,'lead');
  assert.equal(l.status,'offer');
  U.user={role:'student',id:l.id};
  assert.doesNotMatch(html(),/Только вам|iv-compose|data-act=|data-go=/);
}
console.log('✓ Интервью · все направления, цели, слоты, графики, подсказки, права, повторный зачёт, проверка расчёта');
