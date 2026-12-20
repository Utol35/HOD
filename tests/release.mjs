/**
 * In-process HTTP test of the built Worker. Execute after npm run build.
 * Each actor has an independent platform principal, browser cookie, revision and role.
 * No network calls, database fixtures, automatic assessment or privileged state writes.
 */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {database} from '../scripts/db-dev.mjs';
import worker from '../dist/server/index.js';

const DB = database(), {H} = globalThis;
const realDate = Date;
let time = Date.parse('2030-01-01T06:00:00Z');
globalThis.Date = class extends realDate {
  constructor(...args) { super(...(args.length?args:[time])); }
  static now(){return time}
};
function advance(day,hour) {
  const next=Date.parse(day+'T00:00:00+03:00')+hour*3600000;
  assert(next>=time,'Clock must progress in order');
  time=next;
}
const endpoint = 'https://hod.example.test/api/hod';
const revisions = new Map();
let requests=0;
class Actor {
  constructor(id) {this.id=id;this.cookie='';this.data={};}
  get s(){return this.data.s}
  get org(){return this.s?.org.id}
  get uid(){return this.data.user?.id}
  lead(id){return this.s.leads.find(l=>l.id===id)}
  async send(type,payload={},expected=200) {
    requests++; time+=1500;
    const headers={'content-type':'application/json',origin:new URL(endpoint).origin,
      'sec-fetch-site':'same-origin',cookie:this.cookie};
    // These headers represent the identity injected at the hosting boundary.
    if (this.id) headers['oai-authenticated-user-id']=this.id;
    const body=JSON.stringify({type,org:this.org,rev:this.data.rev,view:this.uid,member:this.data.member,...payload});
    const res=await worker.fetch(new Request(endpoint,{method:'POST',headers,body}),{DB});
    const data=await res.json();
    assert.equal(res.status,expected,this.id+' '+type+' '+res.status+' '+(data.error||''));
    this.cookie=res.headers.get('set-cookie')?.split(';')[0]||this.cookie;
    if (expected!==200) {
      assert.ok(data.error);
      assert.ok(!data.s);
    } else if (data.s) {
      this.data=data;
      revisions.set(this.org,data.rev);
    }
    return data;
  }
  async refresh(){return this.send('open')}
  async act(type,payload={},expected=200) {
    if (this.org && this.data.rev!==revisions.get(this.org)) await this.refresh();
    return this.send(type,payload,expected);
  }
}
async function invite(by,id,identity,role) {
  const {token}=await by.act('invite',{id});
  assert.match(token,/^[\da-f]{64}$/);
  const actor=new Actor(identity);
  await actor.send('join',{org:by.org,token});
  assert.equal(actor.uid,id);
  assert.equal(actor.data.user.role,role);
  assert.equal(actor.data.sandbox,false);
  assert.equal(actor.s.demo,false);
  await new Actor(identity+'-replay').send('join',{org:by.org,token},400);
  return actor;
}
const weekdays = Array.from({length:5},(_,i)=>i);
const slots = weekdays.map(i=>i+'-9');
const reserve = weekdays.map(i=>i+'-13');
const availability = [...slots,...reserve,...weekdays.map(i=>i+'-10')];
const owner=new Actor('org-owner');
const outsider=new Actor('second-org-owner');
let admin;
const certs=new Set();
const getProgram=id=>H.programs.find(p=>p.id===id);
const report={success:'Удалось воспроизвести пример без подсказки',engagement:'Задаёт вопросы',autonomy:'Работает самостоятельно',
  next:'Объяснить решение на новых данных',privateNote:'Закрытый комментарий для администратора'};
const feedback=Object.fromEntries(Object.entries(H.studyFields).map(([k,options])=>[k,options[1]]));
const firstLive=l=>l.lessons.find(e=>!e.reserve&&!e.done);
async function createRoute(id,lost=false) {
  const p=getProgram(id);
  const {id:leadId}=await admin.act('new',{name:'Ученик '+p.name,contact:'student@example.test',source:'Рекомендация',programId:id});
  const act=(type,a={},code=200)=>admin.act(type,{leadId,...a},code);
  const start=H.date(H.today(),2);
  const plan={programId:id,version:p.version,topics:p.topics.filter(t=>!t.extra),weekly:p.weekly,
    start,end:H.date(start,48),slots,reserve,curve:'flat',breaks:[],manual:[]};
  const draft={goal:p.goal,programId:id,priority:'Для работы',step:1,plan};
  if(id!=='ux')await act('booked',{when:H.date(start,-1)+'T10:00'});
  await act('integration.meeting',{provider:'manual',url:'https://telemost.yandex.ru/j/111111'});
  const student=await invite(admin,leadId,'student-'+leadId,'student');
  const learner=(type,a={},code=200)=>student.act(type,{leadId,...a},code);
  assert.equal(student.s.leads.length,1);
  assert.equal(student.lead(leadId).contact,undefined);
  assert.equal(student.s.staff.length,0);
  assert.equal(student.s.events.length,0);
  assert.equal(student.lead(leadId).meeting,'https://telemost.yandex.ru/j/111111');
  await learner('staff',{name:'Несанкционированный доступ'},400);
  await learner('new',{name:'Пример',view:'owner'},409);
  await outsider.act('booked',{leadId,org:admin.org},403);
  await outsider.act('booked',{leadId},400);
  await act('interview');
  await learner('chat',{text:'Ученик не может писать'},400);
  await act('chat',{text:'Хочу освоить '+p.name+' с нуля'});
  const poll=await student.send('poll');
  assert.equal(poll.s.leads[0].messages.at(-1).role,'system');
  assert.match(poll.s.leads[0].messages.at(-1).text,/\?/u);
  await act('goal',draft);
  await act('plan',{...draft,calculated:true,step:2,manualEdits:2});
  await act('offer',{...draft,step:2,plan:{...plan,slots:[]}},400);
  await act('offer',{...draft,step:2,calculated:true,manualEdits:1});
  assert.equal(admin.s.events.find(e=>e.type==='offer'&&e.leadId===leadId).manualEdits,3);
  const l=admin.lead(leadId);
  assert.equal(l.status,'offer');
  assert.equal(H.sum(l.weeks,'hours'),H.sum(plan.topics,'hours'));
  assert.equal(l.lessons.filter(x=>!x.reserve).length,H.sum(plan.topics,'live'));
  assert(l.lessons.some(x=>x.reserve));
  if (lost) {
    await act('lost',{reason:'Не подошли дни занятий'});
    assert.equal(admin.lead(leadId).lessons.length,0);
    return;
  }
  await act('deal');
  // The first route has no teachers yet. Starting it must fail without a match.
  assert(l.lessons.some(x=>!x.reserve&&!x.teacherId));
  await act('learning',{},400);
  const {id:teacherId}=await admin.act('teacher',{name:'Преподаватель '+p.name,experience:7,programs:[id],slots:availability});
  await act('schedule.auto');
  await act('schedule.lead',{teacherId});
  await act('learning');
  const teacher=await invite(admin,teacherId,'teacher-'+teacherId,'teacher');
  const teach=(type,a={},code=200)=>teacher.act(type,{leadId,...a},code);
  const route=()=>teacher.lead(leadId);
  assert.equal(teacher.s.leads.length,1);
  assert.equal(route().messages,undefined);
  assert.equal(route().meeting,undefined);
  assert.equal(route().leadTeacher,teacherId);
  assert.equal(route().status,'learning');
  await teach('goal',draft,400);
  const first=firstLive(route());
  const firstTopic=plan.topics[0];
  const exam={kind:'final',task:p.final,criteria:'Проверить работу в новых условиях',deadline:plan.end,format:'Проект'};
  await teach('study.assign',exam,400);
  await teach('study.report',{lessonId:first.id,...report},400);
  await teach('study.material',{topicId:firstTopic.id,title:firstTopic.name,text:firstTopic.description});
  await learner('schedule.request',{kind:'series',lessonId:first.id,date:first.date,hour:10,reason:'Изменился график'});
  assert.equal(firstLive(student.lead(leadId)).hour,9);
  const requestId=student.lead(leadId).requests.at(-1).id;
  await learner('schedule.decide',{requestId,approve:true},400);
  await act('schedule.decide',{requestId,approve:true});
  assert.equal(firstLive(admin.lead(leadId)).hour,10);
  await teach('integration.meeting',{lessonId:first.id,provider:'manual',url:'https://zoom.us/j/123456'});
  await student.refresh();
  assert.equal(firstLive(student.lead(leadId)).meeting,'https://zoom.us/j/123456');
  await learner('study.choose',{lessonId:first.id,topicId:first.topicId},400);
  const recommendation=H.recommend(teacher.s,route())[0];
  assert.ok(recommendation);
  await teach('offer.create',{source:'auto',name:recommendation.name,kind:recommendation.kind});
  const offerId=teacher.s.offers[0].id;
  await act('offer.deal',{offerId},400);
  await learner('offer.accept',{offerId});
  await learner('offer.deal',{offerId},400);
  await act('offer.deal',{offerId});
  await act('offer.deal',{offerId},400);
  const sql=id==='data';
  for (const week of route().weeks) {
    const lessons=route().lessons.filter(e=>!e.reserve && e.date>=week.start && e.date<=week.end);
    for (const q of lessons) {
      const topic=plan.topics.find(t=>t.id===q.topicId);
      const lessonId=q.id,topicId=topic.id;
      if(H.studyChoices(route(),route().lessons.find(x=>x.id===lessonId)).length>1)
        await teach('study.approve',{lessonId,options:[topicId]});
      advance(q.date,q.hour+1);
      await teach('study.report',{lessonId,...report});
      if (q.id===first.id) {
        await learner('study.feedback',{lessonId,...feedback,text:'Понятный пример'});
        assert.equal(student.lead(leadId).reports[0].privateNote,undefined);
        assert.ok(!JSON.stringify(student.data).includes(report.privateNote));
        await admin.refresh();
        assert.equal(admin.lead(leadId).reports[0].privateNote,report.privateNote);
        await learner('study.feedback',{lessonId,...feedback},400);
      }
      if (route().lessons.some(x=>x.topicId===topicId&&!x.done)) continue;
      await teach('study.assign',{kind:'topic',topicId,format:'Практическая работа',task:topic.task,
        criteria:topic.criteria,deadline:H.date(q.date,3)});
      const checkId=route().checks.at(-1).id;
      await learner('study.submit',{checkId,answer:topic.result});
      if (sql && topicId===firstTopic.id) {
        await teach('study.review',{checkId,pass:false,comment:'Доработайте второй пример'});
        await act('schedule.request',{kind:'extension',topicId,checkId,date:q.date,hour:13});
        const repeat=admin.lead(leadId).lessons.find(e=>e.checkId===checkId);
        assert(repeat.repeat && repeat.fromReserve);
        await learner('study.submit',{checkId,answer:'Новый ответ'},400);
        advance(q.date,14);
        await teach('study.report',{lessonId:repeat.id,...report});
        await learner('study.submit',{checkId,answer:'Два примера проверены'});
      }
      await teach('study.review',{checkId,pass:true,comment:'Контрольный пример пройден'});
      if (sql && topicId===firstTopic.id) assert.equal(route().checks[0].attempts.length,2);
    }
    advance(week.end,16);
    if (week.self) {
      await learner('study.self',{hours:week.self,start:week.start});
      await learner('study.self',{hours:week.self-1,start:week.start},400);
    }
  }
  await teach('study.assign',exam);
  const checkId=route().checks.at(-1).id;
  assert.equal(route().certificate,null);
  await teach('study.review',{checkId,pass:true,comment:'Без ответа'},400);
  await learner('study.submit',{checkId,answer:'Итоговый проект',url:'https://example.test/project'});
  assert.equal(student.lead(leadId).certificate,null);
  const review={checkId,pass:true,comment:'Итоговая работа соответствует критериям'};
  await learner('study.review',review,400);
  await act('study.review',review,400);
  if(sql){
    const firstAttempt=student.lead(leadId).checks.at(-1).attempts.at(-1);
    await teach('study.review',{checkId,pass:false,comment:'Покажите сверку с исходными данными',attemptAt:firstAttempt.at,queueMs:3700});
    assert(!route().certificate);
    const week=route().weeks.find(w=>w.self>0);
    const fix={operationId:H.id(),start:week.start,before:week.self,hours:week.self-1,reason:'Проверка недельного итога'};
    await learner('study.selfCorrect',fix);
    await learner('study.submit',{checkId,answer:'Итоговый проект со сверкой'},400);
    await teach('study.review',review,400);
    await teacher.refresh();
    assert(!route().certificate);
    assert.equal(route().selfLog,undefined);
    const add={operationId:H.id(),start:week.start,before:week.self-1,hours:1};
    await learner('study.selfAdd',add);
    await learner('study.selfAdd',add);
    assert.equal(student.lead(leadId).selfLog.filter(e=>e.id===add.operationId).length,1);
    await learner('study.submit',{checkId,answer:'Итоговый проект со сверкой'});
    await teach('study.review',{...review,attemptAt:firstAttempt.at},400);
    await teacher.refresh();
    assert.equal(route().checks.at(-1).attempts.length,2);
    review.attemptAt=route().checks.at(-1).attempts.at(-1).at;
  }
  await teach('study.review',review);
  assert.equal(route().status,'done');
  const certificate=route().certificate;
  assert.equal(certificate.hours,H.sum(plan.topics,'hours')+Number(sql));
  assert.equal(certificate.teacherId,teacherId);
  assert.equal(certificate.checkId,checkId);
  assert.ok(certificate.skills.length>0);
  assert.equal(route().feedback.length,1);
  assert(!certs.has(certificate.id));certs.add(certificate.id);
  await teach('study.review',review,400);
  await act('interview',{},400);
  const signedAgain=new Actor(student.id);
  await signedAgain.send('open');
  assert.deepEqual(signedAgain.lead(leadId).certificate,certificate);
  assert.equal(signedAgain.lead(leadId).materials.length,1);
  assert.equal(signedAgain.lead(leadId).skills.length,plan.topics.length);
  await admin.act('revoke',{id:teacherId});
  await teacher.send('study.report',{leadId,lessonId:first.id,...report},401);
  console.log('✓',p.name,certificate.hours+' ч,',plan.topics.length+' тем,',route().reports.length+' отчётов');
}

try {
  assert.equal(H.programs.length,14);
  await new Actor('').send('createOrg',{name:'Без входа',owner:'Тест'},400);
  await owner.send('createOrg',{name:'Организация А',owner:'Владелец А'});
  await outsider.send('createOrg',{name:'Организация Б',owner:'Владелец Б'});
  const {id}=await owner.act('staff',{name:'Администратор'});
  admin=await invite(owner,id,'org-admin','admin');
  await admin.act('org',{name:'Нельзя менять организацию'},400);
  await owner.send('staff',{name:'Устаревшая версия'},409);
  for (const id of ['data','ux','cook']) await createRoute(id);
  await createRoute('data',true);
  await owner.refresh();
  const s=owner.s;
  assert.equal(s.leads.length,4);
  const ids=type=>new Set(s.events.filter(e=>e.type===type).map(e=>e.leadId));
  assert.equal(ids('booked').size,3);
  assert.deepEqual([...ids('offer')].filter(id=>!ids('booked').has(id)),[s.leads.find(l=>l.programId==='ux').id]);
  assert.equal(s.events.filter(e=>e.queueMs===3700).length,1);
  assert.equal(s.events.filter(e=>e.type==='done').length,3);
  assert.equal(s.events.filter(e=>e.type==='offer').length,4);
  assert.equal(s.offers.filter(o=>o.acceptedAt && o.dealAt).length,3);
  assert.equal((await outsider.refresh()).s.leads.length,0);
  const handlers={};
  const U={s,user:owner.data.user,icon:()=>'',avatar:()=>'',fmt:String,esc:String,render(){}};
  runInNewContext(readFileSync(new URL('../dist/v16/analytics.js',import.meta.url),'utf8'),
    {H,U,Date,document:{addEventListener(type,cb){handlers[type]=cb}}});
  const stats=U.conversion(0);
  assert.equal(stats.interviews,4);
  assert.equal(stats.deals,3);
  assert.equal(stats.rate,'75 %');
  assert.equal(U.conversion(30).rate,'0 %');
  handlers.change({target:{matches:selector=>selector==='[data-hx-days]',value:'0'}});
  assert.ok(U.analytics().includes('75 %'));
  const prior=await DB.prepare('SELECT prior FROM hod_revision WHERE org=? ORDER BY rev DESC LIMIT 1').bind(owner.org).first('prior');
  const previous=await new Response(new Response(new Uint8Array(prior)).body.pipeThrough(new DecompressionStream('gzip'))).json();
  assert.equal(previous.leads.filter(l=>l.certificate).length,3);
  assert.equal(previous.leads[0].status,'offer');
  console.log('✓ 4 интервью, 3 сделки, 3 сертификата, 3 допродажи, 75 % конверсии · '+requests+' HTTP-запросов');
} finally {
  globalThis.Date=realDate;
  DB.close();
}
