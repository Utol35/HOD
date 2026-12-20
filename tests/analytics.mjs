import assert from 'node:assert/strict';
globalThis.window = globalThis;
for (const path of ['dist/v16/core.js','dist/career-data.js','dist/v16/catalog.js','dist/v16/learning.js',
  'dist/v16/engine.js','dist/v16/recommend.js','worker/release16.js','worker/offers16.js','worker/demo16.js']) await import('../'+path);
const {H}=globalThis;
const listeners={};
globalThis.document={addEventListener:(key,fn)=>{listeners[key]=fn}};
const U=globalThis.U={s:H.demo(),user:{role:'owner'},programs:()=>H.programs,lead:id=>U.s.leads.find(l=>l.id===id),
  icon:()=>'',avatar:()=>'',fmt:d=>d,esc:v=>String(v).replaceAll('<','&lt;'),render:()=>U.analytics()};
await import('../dist/v16/analytics.js');
const s=U.s;
for(const state of [s,H.empty('Проба','Анна',false)]) {
  U.s=state;
  for (const tab of ['funnel','sales','capacity']) {
    listeners.click({target:{closest:()=>({dataset:{hxTab:tab}})}});
    for (const value of ['30','90','180','365','0']) {
      listeners.change({target:{matches:q=>q.includes('hx-days'),value}});
      const html=U.analytics();
      assert.ok(!/NaN|undefined|Infinity/.test(html));
      for(const tag of ['section','button','select','span','div','h3','label','svg']) {
        assert.equal(html.match(new RegExp('<'+tag+'[ >]','g'))?.length,html.match(new RegExp('</'+tag+'>','g'))?.length,tab+' '+tag);
      }
    }
  }
}
U.s=s;
for(const p of H.programs) {
  const route={id:'exam',goal:p.goal,status:'learning',plan:{name:p.name,programId:p.id,topics:p.topics.filter(t=>!t.extra)}};
  const list=H.recommend(s,route);
  assert.deepEqual([...new Set(list.map(o=>o.kind))].sort(),['course','module','track'],p.id);
  assert.equal(list.some(x=>x.reason.includes('undefined')),false);
  const module=list.find(t=>t.kind==='module');
  const dependency=p.topics.find(t=>t.id===module.topicId).requires[0];
  route.plan.topics=route.plan.topics.filter(t=>t.id!==dependency);
  assert.ok(!H.recommend(s,route).find(t=>t.topicId===module.topicId));
  route.skills=[{checkId:'x',topicId:dependency,until:H.date(H.today(),-1)}];
  assert.ok(!H.recommend(s,route).find(t=>t.topicId===module.topicId));
  route.skills[0].until=H.today();
  assert.ok(H.recommend(s,route).find(t=>t.topicId===module.topicId));
}
const l=s.leads.find(l=>l.status==='learning');
const teacher=H.person(s,l.leadTeacher),student=H.person(s,l.id),admin=H.person(s,'admin');
const stranger=H.person(s,s.leads[0].id);
const create={type:'offer.create',leadId:l.id,source:'manual',name:'<img src=x>',reason:'Освоить смежные навыки',kind:'module',hours:4};
const offer=(u,a)=>H.offersAction(s,u,a,l);
assert.throws(()=>offer(student,create));
assert.throws(()=>offer({...teacher,id:'unknown'},create));
offer(teacher,create);
assert.throws(()=>offer(teacher,create));
const answer={type:'offer.accept',leadId:l.id,offerId:s.offers.at(-1).id};
const deal={...answer,type:'offer.deal'};
assert.throws(()=>offer(stranger,answer));
assert.throws(()=>offer(teacher,answer));
assert.throws(()=>offer(admin,deal));
offer(student,answer);
assert.throws(()=>offer(student,deal));
assert.throws(()=>offer(teacher,deal));
offer(admin,deal);
assert.throws(()=>offer(admin,deal));
assert.ok(s.offers.at(-1).dealAt);
const suggestion=H.recommend(s,l)[0];
const proposed={...create,source:'auto',kind:suggestion.kind,name:suggestion.name};
offer(teacher,proposed);
assert.equal(s.offers.at(-1).reason,suggestion.reason);
assert.throws(()=>offer(teacher,proposed));
U.user=student;
assert.ok(U.offers(l).includes('Принять'));
assert.ok(!U.offers(l).includes('<img src=x>'));
assert.ok(!U.offers(l).includes('Своё предложение'));
assert.ok(!U.analytics().includes('Ожидают'));
offer(student,{...answer,type:'offer.decline',offerId:s.offers.at(-1).id});
assert.throws(()=>offer(admin,{...deal,offerId:s.offers.at(-1).id}));
const stamp=(offset=0)=>H.date(H.today(),offset)+'T00:00:00+03:00';
U.s={leads:[{id:1},{id:2},{id:3}],events:[
  {leadId:1,type:'offer',at:stamp(-1)},{leadId:1,type:'offer',at:stamp(-1)},{leadId:1,type:'deal',at:stamp()},
  {leadId:2,type:'offer',at:stamp(-40)},{leadId:2,type:'deal',at:stamp(-3)},
  {leadId:3,type:'offer',at:stamp(-14)}
]};
assert.deepEqual(U.conversion(30),{interviews:2,deals:1,rate:'50 %'});
assert.deepEqual(U.conversion(90),{interviews:3,deals:2,rate:'66,7 %'});
assert.deepEqual(U.conversionTrend(3,1),[0,1,0]);
console.log('Analytics · cohorts, role permissions, workload views, 14 recommendation sets and offer lifecycle passed.');


// v17. The booking branch is a subset; attendance and total interviews differ.
const makeEvent=(leadId,type,offset,meta={})=>({leadId,type,at:stamp(offset),...meta});
const leads=Array.from({length:35},(_,i)=>({id:'lead-'+i,name:'Тест '+i,status:'offer'}));
const events=leads.flatMap(({id},i)=>[
  makeEvent(id,'new',-7),
  ...(i<34?[makeEvent(id,'booked',-6)]:[]),
  ...(i<27||i===34?[makeEvent(id,'interview',-4),makeEvent(id,'offer',-3,
    i===0?{manualEdits:0}:i===34?{manualEdits:4}:{})]:[]),
  ...(i<16||i===34?[makeEvent(id,'deal',-1)]:[]),
  ...(i===16||i===32?[makeEvent(id,'lost',-1,{detail:'Нет времени'})]:[]),
]);
events.push(
  makeEvent('lead-0','booked',-5),
  makeEvent('lead-0','interview',-2),makeEvent('lead-0','offer',-2,{manualEdits:50}),
  makeEvent('lead-0','study.review',-1,{queueMs:10000}),
  makeEvent('lead-0','study.review',-1),
  makeEvent('lead-0','study.review',-1,{queueMs:30000}),
  makeEvent('lead-0','study.review',-1,{queueMs:-1}),
  makeEvent('lead-31','offer',1),
  makeEvent('absent','offer',-1),
);
U.s={org:{id:'school'},leads,events:events.reverse(),offers:[]};
U.user={role:'owner'};
const click=dataset=>listeners.click({target:{closest:()=>({dataset})}});
const change=(key,value)=>listeners.change({target:{matches:q=>q===key,value,checked:value}});
let panel;
U.modal=(title,html)=>{panel={title,html}};
click({hxTab:'funnel'});
change('[data-hx-days]','30');
const drillIds=(html,label)=>{
  const button=[...html.matchAll(/<button [^>]*data-hx-detail="(\d+)"[^>]*>(.*?)<\/button>/gs)].find(([,id,inner])=>inner.includes(label));
  assert.ok(button,label);
  click({hxDetail:button[1]});
  return [...panel.html.matchAll(/data-hx-id="([^"]+)"/g)].map(m=>m[1]);
};
let funnel=U.analytics();
assert.match(funnel,/27 из 34 по записи<\/span><b>79,4 %/);
assert.ok(funnel.includes('17 из 28 · 60,7 %'));
assert.ok(funnel.includes('По дате создания заявки')&&funnel.includes('По дате первого завершённого интервью'));
assert.ok(funnel.includes('1 из 28 · 3,6 %'));
const ids=drillIds(funnel,'Прошли интервью');
assert.equal(ids.length,28);
assert.ok(panel.html.includes('Без записи')&&panel.html.includes('По записи'));
const bookedIds=drillIds(funnel,'27 из 34 по записи');
const directIds=drillIds(funnel,'1 без записи');
assert.equal(bookedIds.length,27);
assert.deepEqual(directIds,['lead-34']);
assert.deepEqual(ids.sort(),bookedIds.concat(directIds).sort());
assert.equal(drillIds(funnel,'Записались').includes('lead-34'),false);
assert.deepEqual(drillIds(funnel,'Вернулись к интервью'),['lead-0']);
assert.deepEqual(drillIds(funnel,'Ручные правки плана').sort(),['lead-0','lead-34']);
assert.match(funnel,/Ручные правки плана<\/span><span><b>2<\/b>/);
assert.match(funnel,/От открытия очереди до просмотра ответа<\/span><span><b>20 с<\/b>/);
assert.equal(drillIds(funnel,'От открытия очереди').length,2);
assert.deepEqual(drillIds(funnel,'Отказы'),['lead-16']);
change('[data-hx-closed]',true);
funnel=U.analytics();
assert.ok(funnel.includes('17 из 18 · 94,4 %'));
assert.equal(drillIds(funnel,'Прошли интервью').length,18);
assert.equal(drillIds(funnel,'Записались').length,18);
change('[data-hx-closed]',false);
change('[data-hx-days]','5');
funnel=U.analytics();
assert.ok(funnel.includes('Завершённые интервью · 28'));
assert.ok(funnel.includes('0 из 0 по записи')&&funnel.includes('0 без записи'));
change('[data-hx-days]','3');
funnel=U.analytics();
assert.ok(funnel.includes('Завершённые интервью · 0')); // repeated offer cannot start another cohort
assert.ok(funnel.includes('За выбранный период данных нет'));
assert.doesNotMatch(funnel,/NaN|Infinity|undefined/);
console.log('Analytics v17 · direct and booked drilldowns reconcile, closed cases, first offer, dates, timings and missing counters');
