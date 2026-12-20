import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';

const load = async file=>vm.runInThisContext(await readFile(new URL('../'+file,import.meta.url),'utf8'),{filename:file});
globalThis.window=globalThis;
for (const f of ['dist/v16/core.js','dist/career-data.js','dist/v16/catalog.js','dist/v16/engine.js','dist/v16/learning.js',
  'worker/study16.js','worker/schedule16.js','worker/release16.js']) await load(f);
const {H} = globalThis;
const teacher={role:'teacher',id:'a',name:'Специалист'};
const stranger={role:'teacher',id:'other',name:'Чужой'};
const admin={role:'admin',id:'admin',name:'Координатор'};
const student={role:'student',id:'s',name:'Ученик'};
const report={success:'Сравнил две группы',difficulty:'Отладить фильтр',next:'Повторить пример',engagement:'Задаёт вопросы',autonomy:'По образцу',privateNote:'Позвонить семье'};
const allSlots=Array.from({length:7},(_,i)=>[9,10,11,12,13,14].map(h=>i+'-'+h)).flat();
const make=(program, demo=true, start=H.today())=>{
  const s=H.empty('Учебный центр','Владелец',demo);
  s.teachers=[{...teacher,programs:[program.id],slots:allSlots,experience:5}];
  const plan={programId:program.id,topics:program.topics.filter(t=>!t.extra),start,end:H.date(start,100),
    slots:allSlots.filter(x=>!x.endsWith('-14')),reserve:['1-14'],curve:'flat',name:program.name,weekly:9};
  const result=H.schedule(plan,s.teachers,[],student.id);
  assert.deepEqual(result.issues,[]);
  assert.equal(result.deficit,0);
  const l={...H.newLead(student),id:student.id,status:'learning',plan,leadTeacher:result.leadTeacher,lessons:result.lessons,weeks:result.weeks};
  s.leads.push(l);
  const act=(u,type,payload={})=>H.studyAction(s,u,{type:'study.'+type,leadId:l.id,...payload},l,{});
  return {act,s,l};
};
const assign=(topicId,kind='topic')=>({topicId,kind,format:'Проект',task:'Соберите проект',criteria:'Покажите два контрольных примера',deadline:H.date(H.today(),7)});
const review=(check,pass=true)=>({checkId:check.id,pass,comment:pass?'Подтверждаю результат':'Уточните границы выборки'});
const submit=check=>({checkId:check.id,answer:'Артефакт',url:'https://example.org/report'});
assert.equal(H.skillUntil('2024-02-29','base'),'2025-02-28');
assert.equal(H.skillUntil('2024-01-31','tech'),'2024-02-29');
assert.equal(H.skillUntil('2024-11-30','practice'),'2025-02-28');

// Real work is protected from prospective time entries. Demonstrations can run ahead.
{
  const {l,act}=make(H.programs[0],false,H.date(H.today(),21));
  const week=l.weeks.find(w=>w.self);
  await assert.rejects(act(teacher,'report',{...report,lessonId:H.studySummary(l).next.id}));
  await assert.rejects(act(student,'self',{start:week.start,hours:1}));
  assert.equal(H.studySummary(l).hours,0);
}
// One deliberate rejection, reserved hour, correction, resubmission, audit and final review per course.
for (const program of H.programs) {
  const {s,l,act}=make(program);
  const next=H.studySummary(l).next;
  const first={lessonId:next.id,topicId:next.topicId};
  await assert.rejects(act(student,'choose',first));
  await assert.rejects(act(stranger,'approve',{lessonId:next.id,options:[first.topicId]}));
  await assert.rejects(act(teacher,'approve',{lessonId:next.id,options:['other']})); 
  await act(teacher,'approve',{lessonId:next.id,options:[first.topicId]});
  await act(student,'choose',first);
  await assert.rejects(act(student,'choose',first));
  await assert.rejects(act(admin,'report',{...report,...first}));
  await assert.rejects(act(student,'material',{title:'Материал',text:'Текст',...first}));
  await assert.rejects(act(teacher,'material',{title:'Материал',url:'javascript:alert(1)',...first}));
  await act(teacher,'material',{...first,title:'Материал',text:'Текст'});
  await act(teacher,'material',{...first,materialId:l.materials[0].id,title:'Редакция',text:'Новая версия'});
  assert.equal(l.materials.length,1);
  await act(admin,'period',{topicId:next.topicId,months:8});
  let repeated=false;
  for (const topic of l.plan.topics) {
    const rows=H.studySummary(l).lectures.filter(x=>x.topicId===topic.id);
    assert.equal(rows.length,topic.live);
    for (const lesson of rows) {
      const rec={...report,lessonId:lesson.id};
      if (H.studyChoices(l,lesson).length>1) await act(teacher,'approve',{lessonId:lesson.id,options:[lesson.topicId]});
      await act(teacher,'report',rec);
      const before=H.studySummary(l).hours;
      await act(teacher,'report',{...rec,success:'Обновление'});
      assert.equal(H.studySummary(l).hours,before);
      const feedback={lessonId:lesson.id,interest:'Было интересно',clarity:'Всё понятно',load:'В самый раз',comfort:'Комфортно'};
      await act(student,'feedback',feedback);
      await assert.rejects(act(student,'feedback',feedback));
    }
    await act(teacher,'assign',assign(topic.id));
    const check=l.checks.at(-1);
    await assert.rejects(act(teacher,'review',review(check)));
    await assert.rejects(act(stranger,'submit',submit(check)));
    await act(student,'submit',submit(check));
    await assert.rejects(act(admin,'review',review(check)));
    await assert.rejects(act(student,'review',review(check)));
    await assert.rejects(act(stranger,'review',review(check)));
    if (!repeated) {
      await act(teacher,'review',review(check,false));
      assert.equal(check.status,'revise');
      assert.equal(l.skills.length,0);
      const spare=l.lessons.find(e=>e.reserve && e.date>=rows.at(-1).date);
      H.scheduleAction(s,admin,{type:'schedule.request',kind:'extension',checkId:check.id,topicId:topic.id,date:spare.date,hour:spare.hour},l);
      const repeat=l.lessons.find(e=>e.repeat);
      assert.equal(repeat.fromReserve,true);
      await assert.rejects(act(student,'submit',submit(check)));
      await act(teacher,'report',{...report,lessonId:repeat.id});
      await act(teacher,'assign',{...assign(topic.id),task:'Новый вариант'});
      await act(student,'submit',submit(check));
      assert.equal(check.attempts.length,2);
      assert.notEqual(check.attempts[0].task,check.attempts[1].task);
      repeated=true;
    }
    await act(teacher,'review',review(check));
    await assert.rejects(act(teacher,'review',review(check)));
    assert.equal(check.status,'passed');
    assert.equal(l.skills.at(-1).topicId,topic.id);
  }
  assert.equal(l.skills[0].until,H.skillUntil(H.today(),'base',8));
  assert.equal(H.studySummary(l).ready,false);
  await assert.rejects(act(teacher,'assign',assign('','final')));
  for(const w of l.weeks.filter(w=>w.self)) {
    await assert.rejects(act(student,'self',{start:w.start,hours:w.self+1}));
    await act(student,'self',{start:w.start,hours:w.self});
    await assert.rejects(act(student,'self',{start:w.start,hours:w.self}));
  }
  assert.equal(H.studySummary(l).ready,true);
  assert.equal(l.certificate,null);
  await assert.rejects(act(student,'assign',assign('','final')));
  await act(teacher,'assign',assign('','final'));
  const final=l.checks.at(-1);
  await act(student,'submit',submit(final));
  await assert.rejects(act(admin,'review',review(final)));
  await act(teacher,'review',review(final,false));
  assert.equal(l.certificate,null);
  await act(student,'submit',submit(final));
  await act(teacher,'review',review(final));
  assert.equal(l.status,'done');
  assert.equal(l.certificate.hours,H.sum(l.plan.topics,'hours')+1);
  assert.equal(l.certificate.skills.length,l.plan.topics.length);
  assert.equal(l.certificate.teacherId,teacher.id);
  const saved=structuredClone(l);
  await assert.rejects(act(teacher,'review',review(final)));
  assert.deepEqual(l,saved);
}
// Skills required for the next topic must be verified. Reordering can only exchange two valid future slots.
{
  const p=structuredClone(H.programs[0]);
  p.topics=p.topics.slice(0,3);
  p.topics[1].requires=[];
  p.topics[2].requires=[p.topics[0].id];
  const {l,act}=make(p);
  const next=H.studySummary(l).next;
  const available=H.studyChoices(l,next);
  assert.equal(available.length,2);
  const target=available[1], other=target.swap, id=next.topicId;
  await assert.rejects(act(teacher,'report',{...report,lessonId:next.id}));
  const isolated=make(p);
  const first=H.studySummary(isolated.l).next;
  await isolated.act(teacher,'approve',{lessonId:first.id, options:[target.topic.id]});
  assert.equal(first.topicId,target.topic.id);
  await isolated.act(teacher,'report',{...report,lessonId:first.id});
  assert.equal(isolated.l.reports[0].topicId,target.topic.id);
  await act(teacher,'approve',{lessonId:next.id,options:available.map(x=>x.topic.id)});
  await assert.rejects(act(teacher,'report',{...report,lessonId:next.id}));
  await assert.rejects(act(student,'choose',{lessonId:next.id,topicId:p.topics[2].id}));
  await act(student,'choose',{lessonId:next.id,topicId:target.topic.id});
  assert.equal(next.topicId,target.topic.id);
  assert.equal(other.topicId,id);
  const second={role:'teacher',id:'second',name:'Помощник'};
  other.teacherId=second.id;
  await act(teacher,'coordinate',{recipient:'second',text:'Проверьте технику чтения данных'});
  await act(second,'coordinate',{recipient:teacher.id,text:'Готово'});
  await assert.rejects(act(student,'coordinate',{recipient:teacher.id,text:'тест'}));
  assert.equal(l.coordination.length,2);
  await assert.rejects(act(teacher,'assign',assign(p.topics[0].id,'diagnostic')));
  await act(second,'assign',assign(p.topics[0].id,'diagnostic'));
  const check=l.checks.at(-1);
  await act(student,'submit',submit(check));
  await assert.rejects(act(teacher,'review',review(check)));
  await act(second,'review',review(check));
  assert.equal(H.studySummary(l).completed.has(p.topics[0].id),true);
  assert.equal(H.studySummary(l).hours,0);
}
console.log('Study OK: '+H.programs.length+' routes, signed finals, retries and reserve, access controls, corrections, skill expiry and choice constraints.');

// A teacher can request a draft on a redacted excerpt. It must never mutate the attempt or submit a verdict.
{
  const {act,l}=make(H.programs[0]);
  const id=l.plan.topics[0].id;
  const aiCalls=[];
  H.ai=async(_env,prompt,context)=>{aiCalls.push({prompt,context});return 'Уточните границы данных.'};
  const draft=await act(teacher,'draft',assign(id,'diagnostic'));
  assert.ok(draft.draft);
  assert.equal(l.checks.length,0);
  await act(teacher,'assign',assign(id,'diagnostic'));
  const c=l.checks[0];
  await act(student,'submit',{checkId:c.id,answer:'PRIVATE-WORK',url:'https://example.test/private'});
  const saved=structuredClone(c);
  const payload={checkId:c.id,kind:'analysis',excerpt:'Пример без имён'};
  await assert.rejects(act(student,'draft',payload));
  await assert.rejects(act(stranger,'draft',payload));
  await act(teacher,'draft',payload);
  assert.equal(aiCalls.length,2);
  assert.equal(aiCalls[1].context.excerpt,payload.excerpt);
  assert.ok(!JSON.stringify(aiCalls).includes('PRIVATE-WORK'));
  assert.ok(!JSON.stringify(aiCalls).includes('example.test/private'));
  assert.deepEqual(c,saved);
}

// Render the six learning sections with escaped, role-projected data. No browser or network.
await load('dist/v16/recommend.js');
await load('worker/demo16.js');
await load('worker/integrations16.js');
const demo=H.demo();
let onClick;
let current;
let output;
globalThis.document={
  querySelector:()=>({dataset:{studyId:current.id}}),
  addEventListener:(name,fn)=>{if(name==='click') onClick=fn}
};
globalThis.scrollTo=()=>{};
globalThis.U={
  esc:value=>String(value).replaceAll('<','&lt;').replaceAll('>','&gt;'),
  lead:()=>current,icon:()=>'',avatar:()=>'',fmt:v=>String(v),render:()=>{output=U.study(current)}
};
await load('dist/v16/study.js');
let renders=0;
for (const l of demo.leads.filter(x=>['learning','done'].includes(x.status))) {
  if(l.status==='done') {
    assert.equal(H.studySummary(l).ready,true);
    assert.equal(l.certificate.hours,H.studySummary(l).planned);
  }
  l.goal='<script>Danger</script>';
  l.coordination=[{teacherId:l.leadTeacher,recipient:l.leadTeacher,text:'TEAM-ONLY',at:H.today()}];
  for(const u of [H.person(demo,l.id),H.person(demo,l.leadTeacher),...demo.staff]) {
    U.user=u;
    U.s=await hodView(demo,u,{});
    current=U.s.leads.find(x=>x.id===l.id);
    if (u.role==='student') {
      assert.equal(current.coordination,undefined);
      assert.ok(!current.reports.some(r=>r.privateNote));
    }
    U.render();
    for(const key of ['map','weeks','checks','materials','journal','skills']) {
      onClick({target:{closest:()=>({dataset:{study:'tab',key}})}});
      assert.ok(output.includes('st-section'));
      assert.ok(!output.includes('<script>Danger'));
      if(u.role==='student') {
        assert.ok(!output.includes('TEAM-ONLY'));
        assert.ok(!output.includes('Сверить темп на следующей встрече.'));
      }
      renders++;
    }
  }
}
console.log('Learning UI: '+renders+' role-projected demo sections rendered and checked.');

// v17. A completed time budget does not mean the project has passed. A review
// from the teacher's queue must open the precise submission, including revisions.
{
  assert.equal(new Set(H.programs.map(p=>H.finalRubric({programId:p.id}))).size,H.programs.length);
  assert.doesNotMatch(H.finalRubric({programId:'data'}),/апрел|майск/i);
  assert.match(H.finalRubric({programId:'data'}),/SQL/);
  assert.match(H.finalRubric({programId:'custom',name:'Мой курс'}),/Мой курс/);
  const {s,l,act}=make(H.programs[0]);
  current=l;
  U.s=s;
  U.user=student;
  const as=user=>{U.user=user;U.render();};
  const click=(study,key)=>onClick({target:{closest:()=>({dataset:{study,key}})}});
  let shown='',warning='';
  U.toast=message=>{warning=message;};
  U.modal=(_,html)=>{
    shown=html;
    return {querySelector:()=>({addEventListener(){},querySelector:()=>null})};
  };
  as(student);
  assert.match(output,/Назначено/);
  assert.doesNotMatch(output,/data-study="choose"/);
  const next=H.studySummary(l).next;
  as(teacher);
  click('report',next.id);
  assert.ok(shown.includes('Далее по плану')&&shown.includes(teacher.name));
  for (const t of l.plan.topics) {
    for (const row of H.studySummary(l).lectures.filter(q=>q.topicId===t.id)) {
      if (H.studyChoices(l,row).length>1) await act(teacher,'approve',{lessonId:row.id,options:[row.topicId]});
      await act(teacher,'report',{...report,lessonId:row.id});
    }
    await act(teacher,'assign',assign(t.id));
    await act(student,'submit',submit(l.checks.at(-1)));
    await act(teacher,'review',review(l.checks.at(-1)));
  }
  for (const w of l.weeks.filter(w=>w.self)) await act(student,'self',{start:w.start,hours:w.self});
  await act(teacher,'assign',{...assign('','final'),criteria:H.finalRubric(l.plan)});
  const final=l.checks.at(-1);
  const answer='Запрос №1 <идея>';
  await act(student,'submit',{...submit(final),answer});
  const first=structuredClone(final.attempts[0]);
  await act(teacher,'review',review(final,false));
  as(student);
  assert.ok(output.includes('48 из 48 ч') && output.includes('6 из 6') && output.includes('Доработка'));
  assert.doesNotMatch(output,/>100%<|Открыть сертификат/);
  assert.match(output,/Исправить проект/);
  click('submit',final.id);
  assert.ok(shown.includes('Уточните границы выборки') && shown.includes('Запрос №1 &lt;идея&gt;</textarea>'));
  assert.match(shown,/value="https:\/\/example.org\/report"/);
  await act(student,'submit',{...submit(final),answer:'Запрос №2'});
  assert.equal(final.attempts[0].answer,first.answer);
  assert.equal(l.certificate,null);
  click('tab','checks');
  assert.ok(output.includes('Попытка 1')&&output.includes('Попытка 2'));
  as(teacher);
  U.reviewAttempt(l.id,final.id,'STALE');
  assert.match(warning,/изменена/);
  U.reviewAttempt(l.id,final.id,final.attempts[1].at);
  assert.ok(shown.includes('Запрос №1') && shown.includes('Запрос №2') && shown.includes('Уточните границы выборки'));
  await act(teacher,'review',review(final));
  current=structuredClone(l);
  as(student);
  assert.match(output,/Открыть сертификат/);
  assert.doesNotMatch(output,/Исправить проект/);
  assert.equal(current.certificate.checkId,final.id);
}
{
  const {s,l,act}=make(H.programs[0]);
  current=l;
  U.s=s;
  U.user=teacher;
  for(const [i,t] of l.plan.topics.slice(0,2).entries()) {
    await act(teacher,'assign',{...assign(t.id,'diagnostic'),criteria:'Критерий №'+i});
    await act(student,'submit',{...submit(l.checks.at(-1)),answer:'Ответ №'+i});
  }
  let shown='';
  U.modal=(_,html)=>{shown=html;return {querySelector:()=>({addEventListener(){},querySelector:()=>null})};};
  for(const i of [1,0]) {
    const check=l.checks[i];
    U.reviewAttempt(l.id,check.id,check.attempts[0].at);
    assert.ok(shown.includes('Ответ №'+i)&&shown.includes('Критерий №'+i));
    assert.ok(!shown.includes('Ответ №'+(1-i)));
  }
}
console.log('v17 · 14 финальных критериев, назначение, выбор, две работы в очереди, доработка и выдача после защиты — OK');
