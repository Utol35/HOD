import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';

const load=async file=>vm.runInThisContext(await readFile(new URL('../'+file,import.meta.url),'utf8'),{filename:file});
globalThis.window=globalThis;
for(const file of ['dist/v16/core.js','dist/v16/learning.js','worker/study16.js','worker/release16.js'])await load(file);
const {H}=globalThis;
const student={name:'Лев',role:'student',id:'lev'};
const admin={name:'Татьяна',role:'admin',id:'admin'};
const teacher={name:'Игорь',role:'teacher',id:'teacher'};
const stranger={...student,id:'someone-else'};
const start=H.today();
const w={start,end:H.date(start,6),hours:4,self:3,live:1,reserve:1};
const s=H.empty('Тест','Администратор',false);
const l={id:student.id,name:student.name,leadTeacher:teacher.id,status:'learning',weeks:[w],
  plan:{name:'Проект',topics:[{id:'topic',hours:4,name:'Знания',live:1}]},lessons:[
    {id:'done',date:start,topicId:'topic',teacherId:teacher.id,hour:9,done:true},
    {id:'spare',date:start,teacherId:teacher.id,hour:10,reserve:true}],
  reports:[{lessonId:'done',teacherId:teacher.id,privateNote:'hidden'}],
  checks:[{id:'skill',kind:'topic',topicId:'topic',teacherId:teacher.id,status:'passed'}],
  skills:[],feedback:[],selfStudy:[]};
s.leads.push(l);
const act=(u,type,data={})=>H.studyAction(s,u,{type:'study.'+type,leadId:l.id,...data},l,{});
const add=(operationId,hours,before)=>({operationId,start,hours,before});
const update={...add('x1',2,0)};
const attend=structuredClone(l.lessons);
for(const other of [admin,teacher,stranger])await assert.rejects(act(other,'selfAdd',update));
for(const h of [-1,0,1.2,4,'2'])await assert.rejects(act(student,'selfAdd',{...update,hours:h}));
await assert.rejects(act(student,'selfAdd',{...update,operationId:''}));
await assert.rejects(act(student,'selfAdd',{...update,start:H.date(start,1)}));
w.start=H.date(start,7);
await assert.rejects(act(student,'selfAdd',{...update,start:w.start}));
w.start=start;
await act(student,'selfAdd',update);
assert.equal(l.selfStudy[0].hours,2);
assert.equal((await act(student,'selfAdd',update)).duplicate,true);
await assert.rejects(act(student,'selfAdd',add('x1',1,2)));
await assert.rejects(act(student,'selfAdd',add('x2',1,0)));
const second=add('x2',1,2);
await act(student,'selfAdd',second);
assert.equal(l.selfStudy[0].hours,3);
assert.equal(l.selfLog.length,2);
assert.equal(H.studySummary(l).hours,4);
assert.ok(H.studySummary(l).ready);
const assignment={kind:'final',format:'Проект',task:'Итог',criteria:'Полный проект',deadline:w.end};
await act(teacher,'assign',assignment);
const submit={checkId:l.checks.at(-1).id,answer:'Итоговый проект'};
const review={checkId:submit.checkId,pass:true,comment:'Подтверждено'};
const adjust={...add('x3',2,3),reason:'Учёл занятие дважды'};
for(const other of [teacher,stranger])await assert.rejects(act(other,'selfCorrect',adjust));
for(const invalid of [{hours:-1},{hours:3},{hours:4},{before:1},{reason:'  '}])
  await assert.rejects(act(student,'selfCorrect',{...adjust,...invalid}));
await act(student,'selfCorrect',adjust);
assert.deepEqual(l.lessons,attend);
assert.equal(H.studySummary(l).selfRemaining,1);
assert.equal(H.studySummary(l).hours,3);
assert.equal(l.selfLog[2].actor,student.name);
assert.equal(l.selfLog[2].reason,adjust.reason);
assert.equal((await act(student,'selfAdd',second)).duplicate,true); // even after correction
assert.equal(l.selfStudy[0].hours,2);
assert.equal(l.selfLog.length,3);
await assert.rejects(act(student,'submit',submit));
await act(student,'selfAdd',add('x4',1,2));
await act(student,'submit',submit);
await act(admin,'selfCorrect',{...adjust,operationId:'x5',hours:0});
assert.equal(l.selfLog.at(-1).actorId,admin.id);
await assert.rejects(act(teacher,'review',review));
assert.ok(!l.certificate);
await act(student,'selfAdd',add('x6',3,0));
await act(teacher,'review',review);
assert.equal(l.certificate.hours,4);
const issued=structuredClone(l.certificate);
const request={...adjust,operationId:'x7'};
for(const who of [admin,student])await assert.rejects(act(who,'selfCorrect',request));
await assert.rejects(act(admin,'selfRequest',request));
await act(student,'selfRequest',request);
await assert.rejects(act(student,'selfRequest',{...request,operationId:'x8'}));
assert.equal(l.selfCases.length,1);
assert.ok(s.notifications.some(n=>n.to==='admin'&&n.text.includes('после выпуска')));
const resolve={caseId:request.operationId,comment:'Сверено с журналом. Встретимся для обсуждения.',confirm:true};
for(const who of [student,teacher])await assert.rejects(act(who,'selfResolve',resolve));
await assert.rejects(act(admin,'selfResolve',{...resolve,comment:''}));
await act(admin,'selfResolve',resolve);
await assert.rejects(act(admin,'selfResolve',resolve));
assert.equal(l.selfCases[0].reviewerId,admin.id);
assert.equal(l.selfCases[0].comment,resolve.comment);
assert.deepEqual(l.certificate,issued);
assert.deepEqual(l.lessons,attend);
assert.equal(l.selfStudy[0].hours,3);
H.integrationView=async()=>({});
const view=async u=>(await hodView(s,u,{})).leads[0];
assert.equal((await view(teacher)).selfCases,undefined);
assert.equal((await view(teacher)).selfLog,undefined);
assert.equal((await view(student)).selfCases.length,1);
assert.equal((await view(admin)).selfLog.length,6);
assert.equal(await view(stranger),undefined);

globalThis.document={addEventListener(){}};
globalThis.U={esc:String,fmt:x=>x,icon:()=>'',user:student,s};
await load('dist/v16/self.js');
const active={...l,certificate:null,status:'learning',selfStudy:[{start,hours:2}]};
const html=U.selfWeek({l:active,active:true,student:true},w);
assert.match(html,/Добавить часы/);
assert.match(html,/Исправить часы/);
assert.doesNotMatch(U.selfWeek({l:active,active:true,teacher:true},w),/data-self/);
assert.match(U.selfWeek({l,active:false,student:true},w),/Сообщить об ошибке/);
assert.equal(U.selfAdmin(l),'');
U.user=admin;
assert.match(U.selfAdmin(l),/Все обращения рассмотрены/);
// A correction in a completed week changes the forecast but never the
// planned volume, the recorded lesson or the independent reserve.
await load('dist/v16/engine.js');
await load('dist/v16/schedule.js');
const prev=H.date(start,-7);
const sample={...active,weeks:[{...w,start:prev,end:H.date(start,-1)},w],
  lessons:attend.map(x=>({...x,date:prev})),selfStudy:[{start:prev,hours:3}],selfLog:[],selfCases:[]};
const plot=()=>U.scheduleChart(sample.plan,sample,sample);
assert.match(plot(),/Прогноз к сроку · 8 ч/);
await H.studyAction(s,student,{type:'study.selfCorrect',...adjust,start:prev},sample,{});
assert.match(plot(),/Прогноз к сроку · 6 ч/);
assert.match(plot(),/8 ч в плане · 2 ч в резерве/);
assert.match(plot(),/План 8 ч, выполнено 3 ч/);
console.log('Часы · 2+1, защита повторов, коррекция до 2 и 0, пересчёт, права, блокировка раннего выпуска, разбор после выдачи.');
