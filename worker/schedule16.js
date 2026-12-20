;(() => {
  'use strict';
  const {H} = globalThis;
  const {assert} = H;
  const byId = (l,id) => l.plan.topics.find(t=>t.id===id);
  const point = (d,h) => d+'T'+String(h).padStart(2,'0')+':00';
  const isAfterStart = (s,date,hour) => s.demo || point(date,hour)>H.time();
  const active = s => s.leads.filter(l=>l.status!=='lost');
  const week = (l,date) => l.weeks.find(w=>H.lessonInWeek(w,date));
  const same = (x,date,hour) => x.date===date && x.hour===hour;
  const ongoing = (l,id) => l.lessons.find(x=>x.id===id && !x.done && !x.reserve);
  function candidates(s,lead,topic,date,hour,skip) {
    const booked = new Set();
    for(const l of active(s)) for(const b of l.lessons || []) {
      if(l===lead && b.id===skip) continue;
      if(!b.reserve && same(b,date,hour)) booked.add(b.teacherId);
    }
    const key=H.slotKey(date,hour);
    return s.teachers.filter(t=>H.lessonEligible(t,lead.plan,topic)&&t.slots.includes(key)&&!booked.has(t.id));
  }
  function chooseTeacher(s,l,topic,date,hour,skip,wanted,preferred) {
    const list=candidates(s,l,topic,date,hour,skip);
    const t = wanted ? list.find(t=>t.id===wanted) : list.find(t=>t.id===preferred)||list[0];
    assert(t,'Нет свободного преподавателя на '+H.lessonTime(date,hour)+'. Выберите другой час.');
    return t.id;
  }
  function checkDay(s,l,date,hour,extending=false) {
    assert(H.validDate(date) && Number.isInteger(hour) && hour>=0 && hour<24,'Проверьте день и время');
    assert(date>=l.plan.start && date<=(extending?H.date(l.plan.end,90):l.plan.end),
      extending?'Добавить занятие можно в пределах 90 дней после завершения':'Выберите дату в пределах программы');
    assert(isAfterStart(s,date,hour),'Выбранное время уже прошло');
    if(date<=l.plan.end) {
      assert(!H.lessonBlocked(l.plan,date) && week(l,date)?.capacity,'На этот день запланирован перерыв');
    }
  }
  function transferChecks(l) {
    for(const check of l.checks||[]) {
      if(check.status==='passed')continue;
      if(check.kind==='final') check.teacherId=l.leadTeacher;
      else if(check.teacherId!==l.leadTeacher && !l.lessons.some(x=>x.teacherId===check.teacherId))
        check.teacherId=l.lessons.find(x=>x.teacherId&&x.topicId===check.topicId)?.teacherId||l.leadTeacher;
    }
  }
  function refresh(l) {
    l.lessons.sort(H.lessonOrder);
    for(const w of l.weeks) {
      const all=l.lessons.filter(x=>H.lessonInWeek(w,x.date));
      w.reserve=all.filter(x=>x.reserve).length;
      w.live=all.length-w.reserve;
      w.hours=w.live+w.self;
      const topics=new Map((w.topics||[]).map(t=>[t.topicId,{topicId:t.topicId,live:0,hours:t.self,self:t.self}]));
      for(const lesson of all) {
        if(lesson.reserve) continue;
        const item=topics.get(lesson.topicId)||{topicId:lesson.topicId,live:0,hours:0,self:0};
        item.live++;item.hours++;
        topics.set(item.topicId,item);
      }
      w.topics=[...topics.values()].filter(t=>t.hours);
    }
    const assigned=l.lessons.filter(x=>!x.reserve&&x.teacherId).map(x=>x.teacherId);
    if(!assigned.includes(l.leadTeacher)) l.leadTeacher=assigned[0]||'';
    transferChecks(l);
  }
  H.refreshSchedule=refresh;
  // Preserve every completed record, even in the middle of a recurring series.
  function move(s,l,r) {
    const origin=ongoing(l,r.lessonId);
    assert(origin && origin.date===r.from && origin.hour===r.oldHour,'Исходное занятие уже изменилось. Отправьте новый запрос.');
    const dayDelta=(Date.parse(r.date)-Date.parse(origin.date))/86400000;
    const key=H.slotKey(origin.date,origin.hour);
    const series=r.kind==='series';
    const selection=series ? l.lessons.filter(x=>!x.done&&!x.reserve&&x.date>=origin.date&&H.slotKey(x.date,x.hour)===key) : [origin];
    assert(!series || Math.abs(dayDelta)<7,'Для всей серии выберите новый день в пределах недели');
    assert(dayDelta!==0||origin.hour!==r.hour||!origin.teacherId||(r.teacherId && origin.teacherId!==r.teacherId),'Выберите другое время или преподавателя');
    const removed=new Set(), originalTeacher=origin.teacherId;
    for(const lesson of selection) {
      const date=H.date(lesson.date,dayDelta), hour=r.hour;
      checkDay(s,l,date,hour);
      const old=week(l,lesson.date), next=week(l,date);
      assert(next && old,'Не удалось определить учебную неделю');
      const clash=l.lessons.find(x=>x!==lesson && same(x,date,hour));
      assert(!clash||clash.reserve,'У ученика уже есть занятие '+H.lessonTime(date,hour));
      if(clash) l.lessons.splice(l.lessons.indexOf(clash),1);
      const topic=byId(l,lesson.topicId);
      const teacher=chooseTeacher(s,l,topic,date,hour,lesson.id,r.teacherId && (lesson===origin||r.teacherId!==originalTeacher)?r.teacherId:'',lesson.teacherId);
      if(teacher!==lesson.teacherId) {
        if (lesson.teacherId) removed.add(lesson.teacherId);
        lesson.approved=[];
        delete lesson.chosen;
      }
      if(!same(lesson,date,hour)||teacher!==lesson.teacherId) lesson.meeting='';
      if(!same(lesson,date,hour)) lesson.original??={date:lesson.date,hour:lesson.hour};
      Object.assign(lesson,{date,hour,teacherId:teacher});
    }
    refresh(l);
    for(const id of removed) H.notify(s,id,'Изменение расписания · '+l.name+' · занятие передано коллеге',l.id);
    for (const w of l.weeks) assert(w.hours<=w.capacity,'На неделе с '+w.start+' превышена согласованная нагрузка');
    // Reject any new dependency inversion. Repetition sessions may legitimately
    // follow later topics, so they are outside the initial sequence.
    const chain=l.lessons.filter(x=>!x.reserve&&!x.repeat);
    for(const lesson of chain) {
      const required=byId(l,lesson.topicId)?.requires||[];
      assert(!chain.some(prev=>required.includes(prev.topicId)&&H.lessonOrder(prev,lesson)>0),
        'Перенос нарушает порядок тем. Выберите другое время.');
    }
    if(series) {
      const dest=H.slotKey(r.date,r.hour);
      l.plan.slots=[...new Set(l.plan.slots.map(q=>q===key?dest:q))];
      l.plan.reserve=(l.plan.reserve||[]).filter(q=>q!==dest);
    }
    return new Set(selection.map(x=>x.teacherId));
  }
  function extend(s,l,r) {
    const {topicId,date,hour}=r, topic=byId(l,topicId);
    assert(topic,'Выберите тему повторения');
    const check=r.checkId && l.checks.find(c=>c.id===r.checkId&&c.status==='revise');
    assert(!r.checkId || (check && (!check.topicId || !byId(l,check.topicId) || check.topicId===topicId)
      && !l.lessons.some(x=>x.checkId===r.checkId && (!x.done || x.attempt===check.attempts?.length)) && r.attempt===check.attempts?.length), 'Для этой попытки повторение уже назначено или работа пересдана');
    const clash=l.lessons.find(x=>same(x,date,hour));
    assert(!clash||clash.reserve,'На этот час уже назначено занятие');
    assert(clash||l.lessons.length<1500,'Достигнут предел встреч для одной программы');
    const teacherId=chooseTeacher(s,l,topic,date,hour,'',r.teacherId,l.leadTeacher);
    if(date>l.plan.end) {
      let last=l.weeks.at(-1);
      while(date>last.end) {
        const start=H.date(last.end,1);
        last={start,end:H.date(start,6)<date?H.date(start,6):date,
          capacity:0,days:0,reserve:0,hours:0,self:0,live:0,topics:[]};
        l.weeks.push(last);
      }
      l.plan.end=date;
    }
    const w=week(l,date);
    assert(w.hours<84,'В этой неделе уже запланировано 84 часа');
    w.capacity=Math.max(w.capacity,w.hours+1);
    const lesson={id:clash?.id||H.id(),leadId:l.id,date,hour,teacherId,topicId,approved:[topicId],
      reserve:false,repeat:true,fromReserve:!!clash,checkId:r.checkId,attempt:r.attempt,done:false};
    if(clash) l.lessons.splice(l.lessons.indexOf(clash),1,lesson);
    else l.lessons.push(lesson);
    refresh(l);
    return new Set([teacherId]);
  }
  function approve(s,l,r) {
    checkDay(s,l,r.date,r.hour,r.kind==='extension');
    const teachers=r.kind==='extension'?extend(s,l,r):move(s,l,r);
    r.status='approved';
    const text=(r.kind==='extension'?'Повторение':r.kind==='series'?'Перенос серии':'Занятие')+' · '+H.lessonTime(r.date,r.hour);
    for(const id of teachers) H.notify(s,id,l.name+' · '+text,l.id);
    H.notify(s,l.id,'Согласовано · '+text,l.id);
  }
  function amendment(s,l,request,apply=false) {
    const program=[...H.programs,...(s.templates||[]).filter(p=>p.state==='published')].find(p=>p.id===request.programId&&p.version===request.version);
    const topic=program?.topics.find(t=>t.id===request.topicId);
    assert(topic,'Каталог обновился. Выберите тему заново.');
    const preview=H.reserveTopic(l,topic,request.firstId);
    assert(!preview.error,preview.error);
    const {slots,weeks}=preview;
    if(request.slots) {
      assert(JSON.stringify(slots)===JSON.stringify(request.slots)&&JSON.stringify(weeks)===JSON.stringify(request.weeks)&&
        request.name===topic.name && request.description===topic.description && request.hours===topic.hours &&
        request.live===topic.live && request.result===topic.result,'Условия изменились. Отклоните запрос и согласуйте даты заново.');
    }
    const instructors=slots.filter(q=>q.live).map(q=>{
      checkDay(s,l,q.date,q.hour);
      return chooseTeacher(s,l,topic,q.date,q.hour,'','',l.leadTeacher);
    });
    if(!apply)return {...preview,date:slots[0].date,hour:slots[0].hour,name:topic.name,description:topic.description,
      result:topic.result,hours:topic.hours,live:topic.live,program:program.name};
    const addition={...structuredClone(topic),extra:true,sourceProgram:program.id,sourceVersion:program.version,
      amendmentId:request.id,addedAt:new Date().toISOString()};
    l.plan.topics.push(addition);
    const converted=new Map(slots.map(q=>[q.id,q]));
    let i=0;
    l.lessons=l.lessons.filter(x=>{
      const selection=converted.get(x.id);
      if(!selection)return true;
      if(!selection.live)return false;
      Object.assign(x,{reserve:false,teacherId:instructors[i++],topicId:topic.id,approved:[],fromReserve:true,amendmentId:request.id});
      return true;
    });
    for(const item of weeks){
      const w=week(l,item.start);
      w.self+=item.self;
      w.capacity=Math.max(w.capacity,item.after);
      w.topics.push({topicId:topic.id,live:0,hours:item.self,self:item.self});
    }
    refresh(l);
    for(const id of new Set(instructors))H.notify(s,id,l.name+' · новая тема «'+topic.name+'» в расписании',l.id);
    H.notify(s,l.id,'Добавлена тема «'+topic.name+'» · '+topic.hours+' ч. Первое занятие '+H.lessonTime(request.date,request.hour),l.id);
    request.status='approved';
  }
  H.scheduleAction=(s,u,a,l)=>{
    const admin=H.admin(u), own=u.role==='student'&&u.id===l?.id;
    assert((admin||own) && l?.plan && l.weeks?.length && ['offer','deal','learning'].includes(l.status),'Изменения этого расписания недоступны');
    l.requests??=[];
    if(a.type==='schedule.topic') {
      assert(typeof a.firstId==='string' && a.firstId.length>0 && a.firstId.length<=100,'Укажите первый резервный слот');
      assert(!l.requests.some(r=>r.kind==='topic'&&['pending','proposed'].includes(r.status)&&r.topicId===a.topicId),'Тема уже на согласовании');
      const request={id:H.id(),kind:'topic',status:admin?'proposed':'pending',at:new Date().toISOString(),author:u.name,
        programId:a.programId,version:a.version,topicId:a.topicId,firstId:a.firstId};
      Object.assign(request,amendment(s,l,request));
      if(!admin) request.consentedAt=request.at;
      l.requests.push(request);
      H.notify(s,admin?l.id:'admin',admin?'Предложена тема «'+request.name+'». Согласуйте даты в расписании.':
        l.name+' запрашивает тему «'+request.name+'» · '+request.hours+' ч',l.id);
      return;
    }
    if(a.type==='schedule.consent') {
      assert(own && typeof a.approve==='boolean');
      const req=l.requests.find(r=>r.kind==='topic'&&r.id===a.requestId&&r.status==='proposed');
      assert(req,'Предложение уже обработано');
      if(a.approve) {
        amendment(s,l,req);
        req.consentedAt=new Date().toISOString();
        req.status='pending';
      } else {
        req.decidedAt=new Date().toISOString();
        req.decidedBy=u.name;
        req.status='declined';
      }
      H.notify(s,'admin',l.name+(a.approve?' согласовал(а) условия. Подтвердите тему «':' отклонил(а) тему «')+req.name+'»',l.id);
      return;
    }
    if(a.type==='schedule.lead') {
      assert(admin && s.teachers.some(t=>t.id===a.teacherId) && l.lessons.some(x=>!x.reserve&&x.teacherId===a.teacherId),
        'Выберите преподавателя из команды ученика');
      l.leadTeacher=a.teacherId;
      l.plan.preferred=a.teacherId;
      transferChecks(l);
      H.notify(s,a.teacherId,'Вы назначены ведущим преподавателем · '+l.name,l.id);
      H.notify(s,l.id,'Назначен ведущий преподаватель',l.id);
      return;
    }
    if(a.type==='schedule.auto') {
      assert(admin);
      const affected=new Set();
      for(const x of l.lessons) {
        if(!x.reserve&&!x.done&&!x.teacherId&&isAfterStart(s,x.date,x.hour)) {
          const pool=candidates(s,l,byId(l,x.topicId),x.date,x.hour,x.id);
          const best=pool.find(t=>t.id===l.leadTeacher)||pool[0];
          if(best) {x.teacherId=best.id;affected.add(best.id);}
        }
      }
      assert(affected.size,'Нет новых совпадений. Выберите другое время или добавьте преподавателя.');
      if(!l.leadTeacher) l.leadTeacher=[...affected][0];
      for(const id of affected) H.notify(s,id,'В расписании новые занятия · '+l.name,l.id);
      H.notify(s,l.id,'Преподаватели назначены. Проверьте расписание.',l.id);
      return;
    }
    if(a.type==='schedule.decide') {
      assert(admin && typeof a.approve==='boolean');
      const req=l.requests.find(x=>x.id===a.requestId && x.status==='pending');
      assert(req,'Запрос уже обработан');
      if(a.approve && req.kind==='topic') {
        assert(req.consentedAt,'Требуется согласие ученика');
        amendment(s,l,req,true);
      } else if(a.approve) approve(s,l,req);
      else {
        req.status='declined';
        H.notify(s,l.id,'Изменение отклонено. Сохранили прежнее расписание.',l.id);
      }
      req.decidedAt=new Date().toISOString();
      req.decidedBy=u.name;
      return;
    }
    const {kind,date,hour}=a, extension=kind==='extension';
    assert(a.type==='schedule.request'&&['move','series','extension'].includes(kind),'Неизвестный вид изменения');
    checkDay(s,l,date,hour,extension);
    const lesson=ongoing(l,a.lessonId);
    const topic=byId(l,extension?a.topicId:lesson?.topicId);
    assert(topic && (extension||lesson),'Выберите тему или предстоящее занятие');
    const checkId=extension&&a.checkId?String(a.checkId).slice(0,120):'';
    assert(!checkId||l.checks.some(c=>c.id===checkId&&c.status==='revise'),'Эта работа уже проверена');
    assert(admin || !l.requests.some(r=>r.status==='pending'&&(extension?r.kind==='extension'&&r.topicId===topic.id:r.lessonId===lesson.id)),
      'Изменение уже на согласовании');
    const clash=l.lessons.find(x=>same(x,date,hour) && (extension || lesson!==x));
    assert(!clash||clash.reserve,'Это время уже занято у ученика');
    const request={id:H.id(),kind,status:'pending',at:new Date().toISOString(),date,hour,
      teacherId:admin&&a.teacherId?String(a.teacherId).slice(0,100):'',lessonId:extension?'':lesson.id,
      from:extension?'':lesson.date,oldHour:extension?null:lesson.hour,topicId:topic.id,
      reason:String(a.reason||'').trim().slice(0,400),checkId,attempt:checkId?l.checks.find(c=>c.id===checkId).attempts?.length:0,author:u.name};
    const immediate=own && kind==='move' && clash?.reserve && lesson.teacherId && week(l,lesson.date)===week(l,date) &&
      candidates(s,l,topic,date,hour,lesson.id).some(t=>t.id===lesson.teacherId);
    if(admin||immediate) {
      approve(s,l,request);
      request.decidedAt=request.at; request.decidedBy=u.name;
      if(immediate) H.notify(s,'admin',l.name+' перенёс занятие в резерв · '+H.lessonTime(date,hour),l.id);
    } else H.notify(s,'admin',l.name+' просит изменить расписание · '+H.lessonTime(date,hour),l.id);
    l.requests.push(request);
  };
})();
