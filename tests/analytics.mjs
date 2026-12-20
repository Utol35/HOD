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

