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
  assert.deepEqual(l.timingHint,{version:17,slots:['1-18','3-18'],reserve:[],weekly:6,clearReserve:false});
  assert.notEqual(l.suggestion,'invented');
  assert.equal(l.plan,null,'Text suggestions must not mutate the plan');
  await apply('chat',{text:'Пн и пт с 18:00 до 20:00'});
  assert.deepEqual(l.timingHint.slots,['0-18','0-19','4-18','4-19']);
  await apply('chat',{text:'Не могу в понедельник в 15:00'});
  assert.equal(l.timingHint,null,'A conflicting answer must clear the previous suggestion');
}
{
  const script='Могу по вторникам и четвергам в 18:00, 6 часов в неделю. В субботу в 11 резерв.';
  const variants=[script,'В неделю 6 часов, Сб 11 в запасе, Вт и Чт в 18','В 18:00 по вторникам и четвергам. Резерв в субботу в 11.00. 6 часов в неделю','Вт, Чт в 18, сб в 11 резерв. 6 ч в неделю','Резерв в субботу в 11. 6 часов в неделю, Вт и Чт в 18','6 ч в неделю. Вт 18, Чт 18 и запасное окно Сб 11:00'];
  for(const text of variants) {
    const {apply,l}=setup();
    await apply('chat',{text});
    assert.deepEqual(l.timingHint,{version:17,slots:['1-18','3-18'],reserve:['5-11'],weekly:6,clearReserve:false},text);
    assert.match(l.messages.at(-1).text,/Резерв · Сб 11:00/);
    assert.doesNotMatch(l.messages.at(-1).text,/Сколько времени/);
    await apply('chat',{text});
    assert.equal(l.timingHint.slots.length,2);
    await assert.rejects(apply('offer',{step:2}),/отклоните/);
    await apply('chat',{text:'Отмена'});
    assert.equal(l.timingHint,null);
  }
  const {apply,l}=setup();
  await apply('chat',{text:'Понедельник с 9 до 11, во вт резерв'});
  assert.deepEqual(l.timingHint.slots,['0-9','0-10']);
  assert.match(l.timingHint.question,/Вт/);
  await apply('chat',{text:'в 16'});
  assert.deepEqual(l.timingHint.reserve,['1-16']);
  assert.deepEqual(l.timingHint.slots,['0-9','0-10']);
  await apply('chat',{text:'Пт в 14, без резерва'});
  assert.deepEqual(l.timingHint.reserve,[]);
  assert.deepEqual(l.timingHint.slots,['4-14']);
  await apply('chat',{text:'Ср в 12:30'});
  assert.match(l.timingHint.question,/Ср/);
  await apply('chat',{text:'Ср в 12, резерв Ср в 12'});
  assert.match(l.timingHint.question,/дважды/);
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
  assert.match(html(),/Часы совпадают/);
  await click('step','2');
  assert.match(html(),/Баланс часов/);
  assert.equal(l.plan.slots.length+l.plan.reserve.length,0);
  // Full proposal hands over to the schedule calculator without a manual
  // recalc or any placeholder windows. The proposed date is not committed
  // until the user chooses it.
  const priorEnd=l.plan.end;
  await H.interviewAction(s,admin,{type:'chat',text:'Могу по вторникам и четвергам в 18:00, 6 часов в неделю. В субботу в 11 резерв.'},l,{});
  assert.match(html(),/Основные · Вт 18:00 · Чт 18:00/);
  assert.match(html(),/Резерв · Сб 11:00/);
  await click('useTimes');
  assert.equal(l.plan.end,priorEnd);
  assert.equal(l.plan.weekly,6);
  assert.match(html(),/8 нед. · по 6 ч/);
  assert.match(html(),/6 нед. · по 8 ч/);
  await click('choice','0');
  assert.match(html(),/48 \/ 48 ч · резерв 8 ч/);
  await click('clear');
  await click('mode','reserve');
  await click('clear');
  change('end',priorEnd);
  await click('mode','slots');

  await H.interviewAction(s,admin,{type:'chat',text:'Пн и ср в 17, Пт в 15 резерв, 8 ч в неделю'},l,{});
  assert.match(html(),/Применить к плану/);
  await click('useTimes');
  assert.equal(l.timingHint,null);
  assert.equal(l.plan.slots.join(','),'0-17,2-17');
  assert.equal(l.plan.reserve.join(','),'4-15');
  await H.interviewAction(s,admin,{type:'chat',text:'Вт и Чт в 17'},l,{});
  assert.match(html(),/Заменить окна/);
  await click('dismissTimes');
  assert.equal(l.plan.slots.join(','),'0-17,2-17');
  await H.interviewAction(s,admin,{type:'chat',text:'Вт и Чт в 17'},l,{});
  await click('useTimes','merge');
  assert.equal(l.plan.slots.length,4);
  assert.equal(l.plan.reserve.join(','),'4-15');
  await H.interviewAction(s,admin,{type:'chat',text:'Пн, вт, ср и чт в 17'},l,{});
  await click('useTimes','replace');
  assert.equal(l.plan.slots.length,4);
  assert.equal(l.plan.reserve.length,0);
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
