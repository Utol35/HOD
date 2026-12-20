// All names, work artefacts, timestamps and events below belong to a single isolated training workspace.
;(()=>{
 H.demo=()=>{
   const s=H.empty('Академия ХОД','Илья Соколов',true);
   const date=n=>H.date(H.today(),n), stamp=(n,h=8)=>date(n)+'T'+String(h).padStart(2,'0')+':00:00.000Z';
   const slots=Array.from({length:7},(_,d)=>Array.from({length:12},(_,h)=>d+'-'+(h+9))).flat();
   s.teachers=[
     ['Дарья Орлова',['data','qa'],8],['Марк Фомин',['frontend','ux','qa'],6],
     ['Вера Котова',['video','marketing','ux'],11],['Егор Майский',['bank','data','logistics'],9],
     ['Алиса Невская',['teaching','hr','tourism'],7],['Антон Мирный',['architecture','farm','cook'],12]
   ].map(([name,programs,experience],i)=>({id:'teacher'+i,name,programs,experience,slots:slots.filter(x=>i!==5||!x.startsWith('6-')),since:date(-366-i*78),subjects:Object.fromEntries(programs.map((k,j)=>[k,experience-j-1]))}));
   const names='София Белова|Даниил Власов|Полина Сычёва|Лев Наумов|Мария Нестерова|Михаил Ларин|Варвара Ильина|Анна Королёва|Мира Попова|Денис Ветров|Кирилл Лебедев|Лиза Климова|Алина Розова|Юрий Зимин|Олег Светлов|Вика Акимова|Фёдор Серов|Эмма Воронова|Ян Игнатов|Пётр Петров|Арина Крылова|Алексей Фролов|Марина Агапова|Яна Егорова|Лука Тихонов|Роман Звягин|Ольга Лесная|Семён Акимов|Элина Гусева|Сергей Рощин|Иван Кузнецов|Ева Мельник|Зоя Радова|Павел Сазонов|Глеб Рыбаков|Кира Островская|Елена Федотова|Дина Литвинова|Николай Агеев|Захар Литвинов|Саша Макова|Галина Степанова'.split('|');
   const days=[0,0,0,0,1,1,1,2,2,3,4,4,4,5,6,6,7,8,9,10,10,10,12,13,13,14,15,16,18,18,20,21,21,24,25,28,34,41,52,85,109,142];
   names.forEach((name,i)=>{
     const status=i<2?'new':i<5?'booked':i<7?'interview':i===7||i===13||i===28?'offer':i===8?'deal':i>=39?'done':i%4===2||i%9===2?'lost':'learning';
     const p=H.programs[[0,3,1,4,0,2,5,13,11,0,2,7,3,5,13,8,11,1,6,4,9,2,3,10,1,13,0,6,12,4,0,9,7,3,2,1,8,11,5,0,3,12][i]];
     const age=days[i],n=-age,applied=n-(age>=4?[0,1,2,3,2,1,0][i%7]:0),t=stamp(applied,Math.max(0,Math.min(new Date().getUTCHours(),6)-i%3));
     const l=H.newLead({name,source:['Рекомендация','Сайт','Telegram','Вебинар'][i%4],goal:p.goal,programId:p.id});
     Object.assign(l,{created:t,status,contact:'demo'+(i+1)+'@example.org'});
     s.leads.push(l);
     const ev=(type,at=t,detail='')=>s.events.push({type,at,leadId:l.id,actor:'Анна Волкова',actorId:'admin',detail});
     ev('new');if(status==='new')return;
     ev('booked');l.when=date(n)+'T10:00';
     if(status==='booked'){l.when=date(0)+'T'+[11,14,17][i-2]+':30';return}
     ev('interview',stamp(n,7));l.messages=[{role:'system',text:'Чему вы хотите научиться и как покажете результат?',at:stamp(n,7)},{role:'admin',text:p.goal,at:stamp(n,7)}];l.step=0;
     if(status==='interview')return;
     if(status==='lost'){
       l.reason=i%3?'Не подошли дни занятий':'Отложили старт';if(i%3)ev('offer',stamp(n,8));ev('lost',stamp(n+1,5),l.reason);return;
     }
     const topics=p.topics.filter(x=>!x.extra);
     const start=['offer','deal'].includes(status)?1+i%4:n+2,hw=10+i%10,ds=[0,1,3,4,5].map(d=>((H.weekday(date(start))+d)%7)+'-'+hw);
     const weeks=Math.ceil(H.sum(topics,'hours')/p.weekly)+1;
     const plan=l.plan={programId:p.id,name:p.name,version:p.version,topics,final:p.final,weekly:p.weekly,curve:'flat',slots:ds,reserve:['5-9','2-9'],breaks:[],manual:[],start:date(start),end:date(start+7*weeks-1),preferred:''};
     const r=H.schedule(plan,s.teachers,s.leads.flatMap(x=>x.lessons),l.id);
     l.lessons=r.lessons;l.weeks=r.weeks;l.leadTeacher=r.leadTeacher;l.step=2;
     ev('offer',stamp(n,8));
     if(status==='offer')return;
     ev('deal',stamp(n+1,5));if(status==='deal')return;
     ev('learning',stamp(start,5));
     const live=l.lessons.filter(q=>!q.reserve);
     for(const q of live) {
       if(q.date>=date(i===19?-7:0)||!q.teacherId)break;
       const topic=topics.find(x=>x.id===q.topicId);
       q.done=true;
       const at=q.date+'T'+String(q.hour-2).padStart(2,'0')+':10:00Z';
       l.reports.push({id:H.id(),lessonId:q.id,topicId:q.topicId,teacherId:q.teacherId,at,success:'Готов первый вариант работы «'+topic.result+'».',difficulty:'Проверить граничный случай по образцу.',engagement:'Задаёт уточняющие вопросы',autonomy:'Работает по плану',next:topic.task,homework:topic.task,privateNote:'Сверить темп на следующей встрече.'});
       if(l.reports.length%2===1)l.feedback.push({lessonId:q.id,teacherId:q.teacherId,at,interest:'Было интересно',clarity:i%3?'Всё понятно':'Есть вопросы',load:i%5?'В самый раз':'Слишком много',comfort:'Комфортно',text:i%3?'Помог разбор примера по шагам.':'Хочу ещё один пример для тренировки.'});
     }
     l.selfStudy=r.weeks.filter(w=>w.end<date(i===19?-7:0)&&w.self).map(w=>({start:w.start,end:w.end,hours:w.self,at:w.end+'T16:00:00Z'}));
     for(const topic of topics){
       const lessons=live.filter(q=>q.topicId===topic.id),last=lessons.at(-1);
       if(!last?.done)break;
       const at=last.date+'T18:15:00Z',teacher=s.teachers.find(t=>t.id===last.teacherId);
       const pending=(i===9||i===15||i===20)&&topic===topics.find(x=>x.id===live.filter(q=>q.done).at(-1)?.topicId);
       const c={id:H.id(),teacherId:teacher.id,topicId:topic.id,at,task:topic.task,criteria:topic.criteria,kind:'topic',format:'Практическая работа',deadline:H.date(last.date,4),status:pending?'submitted':'passed',attempts:[{at,answer:'Подготовлена работа «'+topic.result+'». Привожу контрольный пример и итог сравнения.',...(!pending?{pass:true,reviewedAt:at,reviewer:teacher.name,comment:'Результат воспроизводится. Критерии выполнены.'}:{})}]};
       l.checks.push(c);
       if(pending)break;
       l.skills.push({topicId:topic.id,name:topic.name,skill:topic.skill,teacherId:teacher.id,checkId:c.id,kind:topic.kind,at,until:H.skillUntil(at,topic.kind)});
     }
     l.materials=[{id:H.id(),teacherId:l.leadTeacher,topicId:topics[0].id,title:'Памятка к первой работе',text:topics[0].description+' '+topics[0].task+' '+topics[0].criteria,url:'',at:stamp(start,5)}];
     const next=H.studySummary(l).next;
     if(i===9 && l.checks.length){
        l.checks[0].attempts[0].answer='Один заказ может содержать несколько позиций. В заказах ключ order_id, в позициях — пара order_id и line_no. На пяти заказах получилось восемь позиций.';
        l.reports[0].success='Различает заказ и позицию, самостоятельно составил схему из трёх таблиц.';
        l.reports[0].difficulty='Составной ключ пока выбирает с подсказкой.';
        l.reports[0].privateNote='На ближайшей встрече повторить ключи перед фильтрацией.';
        H.notify(s,l.checks[0].teacherId,'На проверке · '+l.name+' · ключи и связи',l.id);
     }
     if(next)next.approved=H.studyChoices(l,next).map(a=>a.topic.id);
     if(i===16&&next){l.requests.push({id:H.id(),kind:'move',status:'pending',lessonId:next.id,topicId:next.topicId,from:next.date,oldHour:next.hour,teacherId:'',author:name,date:next.date,hour:next.hour-1,at:stamp(-1),reason:'Встреча с проектной командой'});H.notify(s,'admin',name+' просит перенести занятие',l.id)}
     if(i%3===0 && start<-1){
       const alt=H.recommend(s,l)[i%9/3];
       if(alt)s.offers.push({...alt,id:H.id(),leadId:l.id,name:alt.name,kind:alt.kind,reason:alt.reason,author:'Анна Волкова',source:'auto',created:stamp(start,6),...i%2?{acceptedAt:stamp(start+1)}:{},...i%2&&i%5?{dealAt:stamp(start+1,9)}:{}});
     }
     if(status==='done'){
       const at=plan.end+'T17:00:00Z',teacher=H.person(s,l.leadTeacher);
       l.checks.push({id:H.id(),teacherId:teacher.id,topicId:'',at,task:p.final,criteria:'Показать ход решения и проверить результат',kind:'final',format:'Проект',deadline:plan.end,status:'passed',attempts:[{at,answer:'Передаю проект, разбор и контрольную сверку',pass:true,reviewedAt:at,reviewer:teacher.name,comment:'Защита пройдена'}]});
       l.certificate={id:'ХОД-ДЕМО-'+i,at,org:s.org.name,logo:'',student:name,program:p.name,checkId:l.checks.at(-1).id,teacherId:teacher.id,hours:H.studySummary(l).hours,skills:l.skills.map(k=>k.name),teacher:teacher.name,format:'Проект'};ev('done',at);
     }
   });
   // One graduate returns. Keep both routes, preserving the immutable certificate.
   const prior=s.leads[40],later=s.leads[1];
   Object.assign(later,{previousId:prior.id,name:prior.name,contact:prior.contact,source:'Повторное обращение',skills:structuredClone(prior.skills),programId:'frontend',goal:'Сверстать собственный интерактивный макет и связать его с формой записи.'});
   const open=s.leads[19],revision=open.plan.topics[0];
   const window=open.lessons.find(x=>x.reserve&&x.date>H.today()&&s.teachers.some(t=>t.id===open.leadTeacher&&t.slots.includes(H.slotKey(x.date,x.hour)))&&!s.leads.some(l=>l.lessons.some(q=>q.teacherId===open.leadTeacher&&q.date===x.date&&q.hour===x.hour)));
   if(window){
     const check={id:H.id(),teacherId:open.leadTeacher,topicId:revision.id,kind:'topic',format:'Практическая работа',task:revision.task,criteria:revision.criteria,assignedAt:stamp(-6),deadline:H.date(window.date,1),status:'revise',attempts:[{at:stamp(-4),answer:'Собрал черновую последовательность кадров. Остались резкие переходы.',pass:false,reviewer:H.person(s,open.leadTeacher).name,reviewedAt:stamp(-3),comment:'Сравним две версии монтажа и сократим вступление.'}]};
     open.checks.push(check);
     open.requests.push({id:H.id(),kind:'extension',date:window.date,hour:window.hour,checkId:check.id,topicId:revision.id,attempt:1,status:'pending',at:stamp(-1),author:open.name,reason:'Разобрать монтаж на резервной встрече',teacherId:open.leadTeacher});
     H.notify(s,'admin','Повторение после проверки · '+open.name,open.id);
   }
   s.leads.sort((a,b)=>b.created.localeCompare(a.created));
   s.events.sort((a,b)=>a.at.localeCompare(b.at));
   return s;
 };
})();
