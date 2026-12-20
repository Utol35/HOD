;(() => {
  'use strict';
  const {H,U} = globalThis;
  const esc = v=>U.esc(String(v??''));
  const icon = (name,size=17)=>U.icon(name,size);
  const fmt = s=>s?U.fmt(String(s).slice(0,10)):'';
  const longDate = s=>s?new Date(s).toLocaleDateString('ru-RU',{timeZone:'Europe/Moscow',day:'numeric',month:'long',year:'numeric'}):'';
  const schedule = l=>'<button class="btn sm" data-go="schedule" data-id="'+esc(l.id)+'">'+icon('calendar')+' Расписание</button>';
  const mentor = id=>U.s.teachers.find(t=>t.id===id)?.name || 'Подбираем преподавателя';
  const when = item=>fmt(item.date)+' · '+String(item.hour).padStart(2,'0')+':00–'+String(item.hour+1).padStart(2,'0')+':00 мск';
  const blank = text=>'<p class="st-blank muted">'+esc(text)+'</p>';
  const tag = (text,tone='')=>'<span class="tag '+tone+'">'+esc(text)+'</span>';
  const line = (label,value)=>value?'<div class="st-line"><span>'+esc(label)+'</span><p>'+esc(value)+'</p></div>':'';
  const button = (action,label,id='',symbol='',cls='')=>'<button type="button" class="btn sm '+cls+'" data-study="'+action+'" data-key="'+esc(id)+'">'+(symbol?icon(symbol):'')+esc(label)+'</button>';
  const link = (url,title)=>typeof url==='string' && /^https:\/\//i.test(url)?'<a href="'+esc(url)+'" class="btn sm" target="_blank" rel="noopener noreferrer">'+esc(title)+'</a>':'';
  const tabs = {map:'Маршрут',weeks:'План недели',checks:'Проверки',materials:'Материалы',journal:'Дневник',skills:'Навыки'};
  const statusText = {assigned:'Ждёт ответа',submitted:'На проверке',revise:'Доработка',passed:'Подтверждено'};
  const kinds = {topic:'Проверка темы',diagnostic:'Диагностика',final:'Итоговая аттестация'};
  const monthLabels = {base:'Фундаментальные знания',practice:'Практический навык',tech:'Технология'};
  let state = {tab:'map',key:''};

  function context(l) {
    const {user} = U;
    const summary = H.studySummary(l);
    const student = user.role==='student' && l.id===user.id;
    const teacher = user.role==='teacher';
    const lead = teacher && l.leadTeacher===user.id;
    const active = l.status==='learning';
    const topic = id=>summary.topics.find(t=>t.id===id);
    const owns = t=>teacher && summary.lectures.some(e=>e.teacherId===user.id && e.topicId===t.id);
    return {l,user,student,teacher,lead,active,topic,owns,admin:H.admin(user),...summary};
  }
  const submissionLabel = work=> {
    const again = !!work.attempts.length;
    if (work.kind==='final' && work.format==='Проект') return again?'Исправить проект':'Сдать проект';
    return again?'Исправить работу':'Сдать работу';
  };
  function nextAction(c,final) {
    const {l,teacher,active,student,next,topic,completed,user,ready,lead}=c;
    const cert=l.certificate;
    if (cert) return '<span class="st-badge">'+icon('award',24)+'</span><h3>Сертификат ХОД</h3>'+
      '<p class="muted small">Результат подтвердил преподаватель · '+longDate(cert.at)+'</p>'+button('certificate','Открыть сертификат','','file','primary');
    const current=next && topic(next.topicId);
    if (current) {
      const options=H.studyChoices(l,next);
      const approved=options.filter(x=>next.approved?.includes(x.topic.id));
      const mine=teacher && next.teacherId===user.id;
      const blocked=next.repeat?[]:(current.requires||[]).filter(x=>!completed.has(x));
      const waiting=!next.chosen && approved.length>1;
      // Older plans might contain an approval for an alternative not yet moved
      // into this slot. Only show an assignment when it matches the timetable.
      const unsynced=next.approved?.length && (next.approved.length!==approved.length ||
        (approved.length===1 && approved[0].topic.id!==current.id));
      const approval=!next.chosen && !waiting && (unsynced || (!approved.length && (options.length>1 || (options.length===1&&blocked.length))));
      const assigned=!blocked.length && !waiting && !approval && next.teacherId;
      const canReport=active && mine && assigned;
      const already=U.s.demo || Date.now()>=Date.parse(next.date+'T00:00:00+03:00')+(next.hour+1)*3600000;
      const hint=waiting?(student?'Выберите одну из предложенных тем.':'Тему выбирает ученик. Дождитесь его решения.'):
        approval?(mine?'Назначьте одну тему или предложите ученику несколько на выбор.':'Тему назначит преподаватель или предложит варианты на выбор.'):
        blocked.length?'Сначала подтвердите навыки по темам «'+blocked.map(id=>topic(id)?.name).join('», «')+'».':
        canReport&&!already?'Отчёт откроется после занятия.':'';
      return '<div class="between">'+tag(next.repeat?'Повторение':'Ближайшее занятие')+'<span class="small">'+when(next)+'</span></div>'+
        '<h3>'+esc(waiting?'На выбор · '+approved.length:current.name)+'</h3><div class="row small muted">'+esc(mentor(next.teacherId))+
        (assigned?tag(next.chosen?'Тема выбрана':'Назначено','green'):'')+'</div>'+
        (hint?'<p class="small">'+esc(hint)+'</p>':'')+'<div class="row">'+link(next.meeting,'Подключиться')+
        (active && mine && (options.length>1 || (approval && options.length))?button('approve',next.approved?.length?'Изменить варианты':'Предложить темы',next.id,'book',approval?'primary':''):'')+
        (active && student && waiting?button('choose','Выбрать тему',next.id,'check','primary'):'')+
        (canReport && already?button('report','Итоги занятия',next.id,'edit','primary'):'')+
        (active && !next.teacherId?tag('Нет назначения','amber'):'')+'</div>';
    }
    const resubmit=final && ['assigned','revise'].includes(final.status);
    const repeat=final && c.lectures.find(e=>e.repeat && e.checkId===final.id && !e.done);
    const canSubmit=active && student && resubmit && !repeat && ready;
    const canReview=active && lead && ready && final?.status==='submitted' && final.teacherId===user.id;
    const last=final?.attempts.at(-1);
    const hint=!ready?(c.selfRemaining?'Осталось отметить '+c.selfRemaining+' ч самостоятельной работы.':'Подтвердите обязательные навыки и завершите все проверки тем.'):
      !final?'Обязательные темы подтверждены. Формат итоговой работы определяет ведущий преподаватель.':
      resubmit?'Сдать до '+longDate(final.deadline)+' · '+mentor(final.teacherId):'Решение принимает '+mentor(final.teacherId)+'.';
    const action=!ready && c.selfRemaining?button('tab','Перейти к часам','weeks','clock'):
      state.tab==='checks'?'':
      canSubmit?button('submit',submissionLabel(final),final.id,'edit','primary'):
      canReview?button('review','Проверить ответ',final.id,'check','primary'):
      lead && active && ready && !final?button('final','Назначить работу','','plus','primary'):button('tab','К проверкам','checks','file');
    return '<div class="between"><span class="st-badge">'+icon('award',22)+'</span>'+
      (final?tag(statusText[final.status],final.status==='revise'?'amber':''):'')+'</div>'+
      '<h3>'+(final?esc(final.format):'Итоговая аттестация')+'</h3><p class="small muted">'+esc(hint)+'</p>'+
      (resubmit&&last?.comment?'<div class="st-note small">'+esc(last.comment)+'</div>':'')+'<div class="row">'+action+'</div>';
  }

  function head(c) {
    const {l,topics,completed,taught,hours,planned}=c;
    const passed=topics.filter(t=>completed.has(t.id)).length;
    const pct=Math.min(100,Math.floor(hours*100/Math.max(planned,1)));
    const final=l.checks.find(x=>x.kind==='final');
    const status=l.certificate?'Сертификат выдан':final?statusText[final.status]:c.ready?'Можно назначить':'Впереди';
    return '<div class="st-top"><section class="glass st-overview"><div class="between"><div class="row">'+tag(l.status==='done'?'Завершено':'Программа · v'+(l.plan.version||1),l.status==='done'?'green':'')+'<span class="small muted">'+fmt(l.plan.start)+' – '+fmt(l.plan.end)+'</span></div>'+schedule(l)+'</div>'+
      '<div class="st-main"><div class="st-ring" aria-hidden="true" style="--amount:'+pct+'%"><b>'+hours+' ч</b></div><div class="st-title"><h2>'+esc(l.plan.name)+'</h2><span class="small">'+esc(l.name)+' · '+hours+' из '+planned+' ч</span><p class="small muted">'+esc(l.goal)+'</p></div></div>'+
      '<div class="st-counts"><div><b>'+taught.length+' ч</b><span>С преподавателем</span></div><div><b>'+c.self+' ч</b><span>Самостоятельно</span></div><div><b>'+passed+' из '+topics.length+'</b><span>Навыки</span></div></div>'+
      '<div class="between st-outcome"><span>Итоговая аттестация</span>'+tag(status,l.certificate?'green':final?.status==='revise'?'amber':'')+'</div></section>'+
      '<section class="glass st-next">'+nextAction(c,final)+'</section></div>';
  }
  function attention(c) {
    if (!c.active) return '';
    const repeat = c.teacher && c.lectures.find(x=>x.repeat && !x.done && x.teacherId===c.user.id && x.id!==c.next?.id);
    if (repeat) return '<div class="st-attention between"><span>'+icon('refresh')+'Повторение · '+when(repeat)+'</span>'+button('report','Итоги повторения',repeat.id)+'</div>';
    const need = c.l.checks.filter(check=>check.kind!=='final' || c.next || c.admin).filter(check=>c.student?['assigned','revise'].includes(check.status):c.teacher?
      check.teacherId===c.user.id && check.status==='submitted':check.status==='revise');
    const unreviewed = c.student && c.taught.filter(e=>!c.l.feedback.some(f=>f.lessonId===e.id)).length;
    const waiting = c.topics.find(t=>c.owns(t) && !c.completed.has(t.id) && c.taught.some(e=>e.topicId===t.id) &&
      !c.l.checks.some(x=>x.topicId===t.id) && c.taught.filter(e=>e.topicId===t.id).length>=t.live);
    if (need.length===1 && c.student && !c.l.lessons.some(e=>e.repeat && !e.done && e.checkId===need[0].id)) {
      const item=need[0];
      return '<div class="st-attention between"><span>'+icon('file')+esc(c.topic(item.topicId)?.name || 'Итоговая работа')+'</span>'+button('submit',submissionLabel(item),item.id,'edit','primary')+'</div>';
    }
    if (need.length===1 && c.teacher) return '<div class="st-attention between"><span>'+icon('file')+esc(c.topic(need[0].topicId)?.name||'Итоговая работа')+'</span>'+button('review','Проверить ответ',need[0].id)+'</div>';
    if (need.length) return '<div class="st-attention between"><span>'+icon('file')+esc(c.student?'Сдать работы':c.teacher?'Проверить работы':'Согласовать повторение')+' · '+need.length+'</span>'+button('tab','Открыть','checks')+'</div>';
    if (waiting) return '<div class="st-attention between"><span>'+icon('check')+'Пора проверить тему «'+esc(waiting.name)+'»</span>'+button('assign','Назначить работу',waiting.id)+'</div>';
    if (unreviewed && c.next) return '<div class="st-attention between"><span>'+icon('star')+'Поделитесь впечатлениями о занятии</span>'+button('tab','Оставить отзыв','journal')+'</div>';
    return '';
  }

  function map(c) {
    const {l,topics,active,completed,taught,owns,next,deps,topic}=c;
    const credit = c.credited.length?'<div class="st-review"><b>Зачтено из предыдущих программ</b><div class="row">'+
      c.credited.map(t=>tag(t.name||t.skill,'green')).join('')+'</div><span class="muted small">Эти часы не входят в текущую нагрузку.</span></div>':'';
    const rows = topics.map(t=>{
      const check = l.checks.find(x=>x.topicId===t.id);
      const ok = completed.has(t.id);
      const current = next?.topicId===t.id;
      const n = taught.filter(e=>e.topicId===t.id && !e.repeat).length;
      const prerequisite = t.requires.filter(id=>!completed.has(id));
      const assign = active && owns(t) && !ok && !check;
      return '<details class="st-topic '+(ok?'st-complete':current?'st-current':'')+'"><summary>'+
        '<span class="st-node">'+(ok?icon('check'):current?icon('book'):!deps(t)?icon('shield',14):'')+'</span>'+
        '<span class="st-tn"><strong>'+esc(t.name)+'</strong><span class="muted small">'+esc(t.extra?'Дополнительно':'Обязательно')+' · '+t.hours+' ч · С преподавателем '+n+' из '+t.live+' ч</span></span>'+
        '<span class="st-state">'+(ok?tag('Освоено','green'):check?tag(statusText[check.status],'amber'):current?tag('Ближайшая'):!deps(t)?'<span class="muted small">Позже</span>':'')+'</span>'+icon('chevron')+'</summary>'+
        '<div class="st-inside"><p>'+esc(t.description)+'</p>'+line('Результат',t.result)+line('Критерии',t.criteria)+
        (prerequisite.length?line('До начала',prerequisite.map(id=>topic(id)?.name).join(' · ')):'')+
        '<div class="row">'+(assign && n && deps(t)?button('assign','Назначить работу',t.id,'plus','primary'):'')+
        (assign && !n?button('diagnostic','Проверить начальный уровень',t.id,'check'):'')+
        (check?button('tab','Перейти к работе','checks','file'):'')+
        (active && owns(t)?button('material','Добавить материал',t.id,'book'):'')+
        (c.admin && active?button('period','Срок навыка',t.id,'clock'):'')+'</div></div></details>';
    }).join('');
    const teachers = [...new Set([l.leadTeacher,...c.lectures.map(e=>e.teacherId)].filter(Boolean))];
    const teamLog = c.student ? '' : [...(l.coordination||[])].reverse().map(note=>'<div class="st-unit"><span class="small muted">'+fmt(note.at)+' · '+esc(mentor(note.teacherId))+' для '+esc(mentor(note.recipient))+'</span><p class="st-text">'+esc(note.text)+'</p></div>').join('');
    const contact = id=>c.active&&c.teacher&&id!==c.user.id&&(c.lead||id===l.leadTeacher)?
      button('coordinate','Написать',id,'send'):'';
    return '<div class="between"><h3>Карта программы</h3><span class="small muted">Темы открываются по мере подтверждения навыков</span></div>'+credit+'<div class="st-tree">'+rows+'</div>'+
      (teachers.length?'<div class="st-team">'+teachers.map(id=>'<div class="row">'+U.avatar(mentor(id),34)+'<div><strong>'+esc(mentor(id))+'</strong><p class="small muted">'+(id===l.leadTeacher?'Ведущий преподаватель':'Преподаватель')+'</p></div>'+contact(id)+'</div>').join('')+'</div>':'')+
      (teamLog?'<details class="st-week"><summary>Обсуждение команды'+icon('chevron')+'</summary>'+teamLog+'</details>':'');
  }

  function weeks(c) {
    const {l}=c;
    const list=(l.weeks||[]).filter(w=>w.hours || w.self || w.live || w.reserve);
    const current=list.find(w=>w.end>=H.today())||list.at(-1);
    const charts=U.scheduleChart && l.weeks?.length?'<details class="st-week"><summary><strong>План, факт и прогноз</strong>'+icon('chart')+icon('chevron')+'</summary><div class="st-unit">'+U.scheduleChart(l.plan,l,l)+'</div></details>':'';
    return '<div class="between"><h3>Недельная нагрузка</h3>'+schedule(l)+'</div>'+charts+list.map(w=>{
      const done = l.selfStudy?.find(x=>x.start===w.start)?.hours||0;
      const lectures = c.lectures.filter(x=>x.date>=w.start&&x.date<=w.end);
      const missing = w.self-done;
      return '<details class="st-week" '+(current===w?'open':'')+'><summary><strong>'+fmt(w.start)+' – '+fmt(w.end)+'</strong>'+
        '<span class="muted small">'+lectures.length+' ч с преподавателем · '+done+' из '+w.self+' ч самостоятельно</span>'+
        (w.reserve?tag('Резерв '+w.reserve+' ч'):'')+(missing>0&&w.end<H.today()?tag('Осталось '+missing+' ч','amber'):'')+icon('chevron')+'</summary>'+
        '<div class="st-unit">'+lectures.map(x=>'<div class="between"><span>'+esc(c.topic(x.topicId)?.name)+'</span><span class="muted small">'+when(x)+(x.done?' · Проведено':'')+'</span></div>').join('')+
        (w.self?'<div class="between"><strong>Самостоятельно до '+fmt(w.end)+'</strong>'+(U.selfWeek?.(c,w)??'')+'</div>'+
        (w.topics||[]).filter(x=>x.self).map(x=>'<div class="st-week-task"><b>'+esc(c.topic(x.topicId)?.name)+' · '+x.self+' ч</b><p class="muted small">'+esc(c.topic(x.topicId)?.task)+'</p></div>').join(''):'')+'</div></details>';
    }).join('')+(!list.length?blank('Нагрузка появится после согласования расписания.'):'');
  }
  function checks(c) {
    const {l,active,user,teacher,student}=c;
    const sorted = [...l.checks].sort((a,b)=>Number(a.status==='passed')-Number(b.status==='passed') || b.at.localeCompare(a.at));
    const eligible = c.topics.filter(t=>c.owns(t) && !c.completed.has(t.id) && !l.checks.some(x=>x.topicId===t.id));
    const start = active && teacher && eligible.length ? button('newcheck','Назначить работу','','plus','primary') : '';
    const final = active && c.lead && c.ready && !l.checks.some(x=>x.kind==='final') ? button('final','Итоговая аттестация','','award','primary'):'';
    return '<div class="between"><h3>Проверочные работы</h3><div class="row">'+start+final+'</div></div>'+
      (!sorted.length?blank('Здесь появятся задания, ответы и решения преподавателя.'):'')+sorted.map(x=>{
        const submitted = x.status==='submitted';
        const revise = x.status==='revise';
        const own = active && teacher && user.id===x.teacherId;
        const repeat = l.lessons.find(e=>e.repeat && e.checkId===x.id && !e.done);
        const overdue = ['assigned','revise'].includes(x.status) && x.deadline<H.today();
        return '<div class="st-work"><div class="between"><span class="muted small">'+esc(kinds[x.kind])+' · '+esc(x.format)+'</span>'+tag(statusText[x.status],x.status==='passed'?'green':revise?'amber':'')+'</div>'+
          '<h3>'+esc(c.topic(x.topicId)?.name||l.plan.name)+'</h3><p class="muted small">'+esc(mentor(x.teacherId))+' · до '+longDate(x.deadline)+'</p>'+(overdue?'<div>'+tag('Срок истёк, работа открыта','amber')+'</div>':'')+
          '<div class="st-unit">'+line('Задание',x.task)+line('Критерии',x.criteria)+'</div>'+
          x.attempts.map((attempt,i)=>'<details class="st-attempt" '+(i===x.attempts.length-1 && x.status!=='passed'?'open':'')+'><summary>Попытка '+(i+1)+' · '+fmt(attempt.at)+' · '+esc(!attempt.reviewedAt?'На проверке':attempt.pass?'Принято':'Нужна доработка')+icon('chevron')+'</summary>'+
            '<div class="st-unit">'+(attempt.task!==x.task?line('Задание',attempt.task)+line('Критерии',attempt.criteria):'')+
            line('Ответ',attempt.answer)+link(attempt.url,'Открыть работу')+
            line(attempt.reviewer+' · '+fmt(attempt.reviewedAt),attempt.comment)+'</div></details>').join('')+
          (repeat?'<p class="small">Перед пересдачей — занятие для повторения '+when(repeat)+'</p>':
            revise?'<p class="small">Разберите замечания, повторите практику и сдайте новую версию. Для занятия с преподавателем используйте резерв в расписании.</p>':'')+
          '<div class="row">'+(revise||repeat?schedule(l):'')+(repeat?.teacherId===user.id?button('report','Итоги повторения',repeat.id,'edit','primary'):'')+(own&&submitted&&(x.kind!=='final'||c.ready)?button('review','Проверить ответ',x.id,'check','primary'):'')+
          (own&&revise?button('reassign','Обновить задание',x.id,'edit'):'')+
          (active&&student&&!repeat&&(x.kind!=='final'||c.ready)&&(x.status==='assigned'||revise)?button('submit',submissionLabel(x),x.id,'send','primary'):'')+'</div></div>';
      }).join('');
  }
  function materials(c) {
    const {l,topics,active,user}=c;
    return '<div class="between"><h3>Материалы курса</h3><span class="small muted">Доступ сохраняется после выпуска</span></div>'+topics.map(t=>{
      const files = (l.materials||[]).filter(m=>m.topicId===t.id);
      const homework=l.reports.filter(r=>r.topicId===t.id && r.homework);
      return '<details class="st-week" '+(t.id===c.next?.topicId?'open':'')+'><summary><strong>'+esc(t.name)+'</strong><span class="small muted">Практика'+(files.length?' · Материалы '+files.length:'')+'</span>'+icon('chevron')+'</summary><div class="st-unit">'+
        line('Что разобрать',t.description)+line('Практика',t.task)+line('Как проверить себя',t.criteria)+
        homework.map(r=>line('Домашняя работа · '+fmt(r.at),r.homework)).join('')+
        files.map(m=>'<div class="st-work"><strong>'+esc(m.title)+'</strong><p class="small muted">'+esc(mentor(m.teacherId))+' · '+fmt(m.at)+'</p><p class="st-text">'+esc(m.text)+'</p><div class="row">'+link(m.url,'Перейти к материалу')+
          (active&&m.teacherId===user.id?button('editmaterial','Изменить',m.id,'edit'):'')+'</div></div>').join('')+
        (active&&c.owns(t)?'<div class="row">'+button('material','Добавить материал',t.id,'plus')+'</div>':'')+'</div></details>';
    }).join('');
  }
  function nextMentor(c,lesson) {
    if (!lesson) return '';
    const next=c.lectures[c.lectures.indexOf(lesson)+1];
    const finalText='Ведущий преподаватель · '+mentor(c.l.leadTeacher);
    return '<div class="st-handoff">'+icon(next?'calendar':'award')+'<div><span class="small muted">'+
      (next?'Далее по плану · '+when(next):'Итоговая аттестация')+'</span><b>'+
      esc(next?c.topic(next.topicId)?.name+' · '+mentor(next.teacherId):finalText)+'</b></div></div>';
  }
  function journal(c) {
    const {l,active,user,teacher,admin,student}=c;
    const reviews = (teacher?U.s.leads.flatMap(x=>x.feedback||[]).filter(f=>f.teacherId===user.id):l.feedback);
    const fields=Object.entries(H.studyFields);
    const overview=reviews.length && !student?'<div class="st-review"><strong>'+(teacher?'Все мои занятия':'Отзывы ученика')+' · '+reviews.length+'</strong><p class="small muted">Самый частый ответ по каждому вопросу</p><div class="st-answers">'+
      fields.map(([key,opts])=>{
        const counts=opts.slice(1).map(label=>[label,reviews.filter(f=>f[key]===label).length]).sort((a,b)=>b[1]-a[1]);
        const most=counts.filter(x=>x[1]===counts[0][1] && x[1]>0);
        return '<div><span class="muted small">'+opts[0]+'</span><strong>'+esc(most.map(([label,n])=>label+' · '+n).join(', ')||'Пока нет ответов')+'</strong></div>';
      }).join('')+'</div></div>':'';
    return '<div class="between"><h3>Дневник занятий</h3>'+(student||admin?button('family','Сводка для родителей','','users'):'')+'</div>'+overview+(!l.reports.length?blank('После первого занятия здесь появятся итоги и обратная связь.'):'')+[...l.reports].reverse().map(r=>{
      const feedback=l.feedback.find(f=>f.lessonId===r.lessonId);
      const lesson=l.lessons.find(e=>e.id===r.lessonId);
      return '<article class="st-work"><div class="between"><h3>'+esc(c.topic(r.topicId)?.name)+'</h3><span class="muted small">'+esc(lesson?when(lesson):fmt(r.at))+'</span></div>'+
        '<span class="small muted">'+esc(mentor(r.teacherId))+'</span><div class="st-unit">'+
        line('Что получилось',r.success)+line('Что закрепить',r.difficulty)+line('Вовлечённость',r.engagement)+line('Самостоятельность',r.autonomy)+
        line('Следующий шаг',r.next)+line('Домашняя работа',r.homework)+nextMentor(c,lesson)+
        (admin||teacher&&user.id===r.teacherId?line('Только администратору',r.privateNote):'')+'</div>'+
        (teacher && active && r.teacherId===user.id?'<div>'+button('report','Изменить отчёт',r.lessonId,'edit')+'</div>':'')+
        (feedback?'<div class="st-review"><b>Отзыв ученика</b><div class="row">'+fields.map(([key])=>tag(feedback[key])).join('')+'</div><p class="st-text">'+esc(feedback.text)+'</p></div>':
          student?'<div>'+button('feedback','Оставить отзыв',r.lessonId,'star','primary')+'</div>':'')+'</article>';
    }).join('');
  }
  function skills(c) {
    const rows=c.l.skills||[];
    return '<h3>Подтверждённые навыки</h3><p class="small muted">Срок действует только при зачёте навыка в новой программе. Освоенные часы и сертификат сохраняются.</p>'+
      (!rows.length?blank('Здесь будут навыки, которые подтвердит преподаватель.'):'')+
      [...rows].reverse().map(x=>'<div class="st-skill between"><div><strong>'+esc(x.name||x.skill)+'</strong><p class="muted small">'+esc(monthLabels[x.kind]||'Навык')+' · '+esc(mentor(x.teacherId))+' · '+longDate(x.at)+'</p></div>'+
        (x.until>=H.today()?tag('Зачёт до '+longDate(x.until),'green'):tag('Нужна повторная проверка','amber'))+'</div>').join('');
  }
  function certificate(cert) {
    const logo = /^(?:https:\/\/|data:image\/(?:png|jpe?g|webp);base64,|\/[^/])/i.test(cert.logo||'')?cert.logo:'/mark.svg';
    return '<article class="st-cert"><div class="between"><b class="st-brand"><img src="/mark.svg" alt=""> ХОД</b><b class="st-school">'+(logo!=='/mark.svg'?'<img src="'+esc(logo)+'" alt="">':'')+esc(cert.org)+'</b></div>'+
      (U.s.demo?'<span class="tag amber">Демонстрационный образец</span>':'')+
      '<div class="st-seal">'+icon('award',44)+'</div><h2>Сертификат</h2><div class="st-person">'+esc(cert.student)+'</div><p>Успешно завершена программа</p>'+
      '<h3>'+esc(cert.program)+'</h3><p>'+esc(cert.hours)+' ч · '+esc(cert.format)+'</p><p class="small">'+esc(cert.skills.join(' · '))+'</p>'+
      '<div class="st-cert-end between"><span>Результат подтвердил(а)<br><b>'+esc(cert.teacher)+'</b></span><span>'+longDate(cert.at)+'</span></div>'+
      '<span class="st-serial">№ '+esc(cert.id)+'</span></article>';
  }
  U.study = function(l) {
    if (!l?.plan || !['learning','done'].includes(l.status)) {
      const available=U.s.leads.filter(x=>['learning','done'].includes(x.status));
      return '<div class="glass stack"><h3>Индивидуальное обучение</h3>'+(!available.length?
        blank('Программа откроется после начала обучения.')+ (l?schedule(l):''):
        available.map(x=>'<button class="st-person-row between" data-go="study" data-id="'+esc(x.id)+'"><span class="row">'+U.avatar(x.name,36)+esc(x.name)+'</span>'+esc(x.plan.name)+icon('chevron')+'</button>').join(''))+'</div>';
    }
    const c=context(l);
    const key=l.id+'|'+U.user.id+'|'+U.user.role;
    if (key!==state.key) state={tab:'map',key};
    const sections={map,weeks,checks,materials,journal,skills};
    const tab=state.tab;
    const needs=c.l.checks.filter(x=>x.status!=='passed').length;
    return '<div class="st-root stack" data-study-id="'+esc(l.id)+'">'+head(c)+
      '<section class="glass stack st-content"><div class="tabs" role="group" aria-label="Разделы программы">'+
      Object.entries(tabs).map(([name,title])=>'<button data-study="tab" class="'+(name===tab?'active':'')+'" aria-pressed="'+(name===tab)+'" data-key="'+name+'">'+esc(title)+(name==='checks'&&needs?' · '+needs:'')+'</button>').join('')+'</div>'+
      (tab==='map'?attention(c):'')+'<div class="stack st-section">'+sections[tab](c)+'</div></section></div>';
  };

  const text = (name,label,value='',required=false,rows=2,max=900,type='')=>'<label>'+esc(label)+(required?' *':'')+
    (type?'<input name="'+name+'" type="'+type+'" value="'+esc(value)+'"':'<textarea name="'+name+'" rows="'+rows+'"')+
    ' maxlength="'+max+'" '+(required?'required':'')+'>'+(type?'':esc(value)+'</textarea>')+'</label>';
  const selector = (name,label,values,selected)=>'<label>'+esc(label)+'<select name="'+name+'" required>'+values.map(value=>'<option '+(selected===value?'selected':'')+'>'+esc(value)+'</option>').join('')+'</select></label>';
  const sizeField = (name,label,min,max,value)=>'<label>'+esc(label)+'<input type="number" required name="'+name+'" min="'+min+'" max="'+max+'" step="1" value="'+value+'"></label>';
  function form(c,title,fields,action,payload,submit,options={}) {
    const box=U.modal(title,'<form class="stack st-form">'+fields+'<div class="row"><button class="btn primary" type="submit">'+esc(submit)+'</button></div></form>',!!options.wide);
    const node=box.querySelector('.st-form');
    node.addEventListener('submit',async ev=>{
      ev.preventDefault();
      const btn=node.querySelector('[type="submit"]');
      if (btn.disabled) return;
      const data=new FormData(node);
      const values=Object.fromEntries(data);
      if (action==='approve') values.options=data.getAll('options');
      if (action==='review') values.pass=values.pass==='yes';
      for(const k of ['months','hours']) if(k in values) values[k]=Number(values[k]);
      btn.disabled=true;
      try {
        const previous=state.tab;
        if (options.tab) state.tab=options.tab;
        try {
          await U.send({type:'study.'+action,leadId:c.l.id,...payload,...values});
        } catch(error) {state.tab=previous;throw error;}
        U.close();
        U.toast(options.message||'Сохранено');
      } catch {btn.disabled=false;}
    });
    return node;
  }

  function taskForm(c,kind,t,previous) {
    const final=kind==='final';
    const methods=H.studyFormats;
    const program=U.programs().find(p=>p.id===c.l.plan.programId);
    const autoFormat=final ? (/экзамен|егэ|огэ/i.test(c.l.goal)?'Экзамен':/портфолио/i.test(c.l.goal)?'Портфолио':/демонстрац/i.test(c.l.goal)?'Демонстрация навыка':'Проект'):'Практическая работа';
    const task=previous?.task || (final?(c.l.plan.final||program?.final||c.l.goal):t.task);
    const criteria=previous?.criteria || (final?H.finalRubric(c.l.plan):t.criteria);
    // Accelerated demos can finish lessons after today's date.
    const lastLesson=c.taught.filter(item=>final || item.topicId===t?.id).at(-1);
    const base=lastLesson?.date>H.today()?lastLesson.date:H.today();
    const deadline=previous?.deadline>base?previous.deadline:
      final && c.l.plan.end>base?c.l.plan.end:H.date(base,final?7:3);
    const payload={topicId:t?.id||'',kind};
    const node=form(c,kinds[kind],'<h3>'+esc(final?c.l.plan.name:t.name)+'</h3>'+
      (kind==='diagnostic'?'<p class="muted small">Отдельное задание на проверку входного уровня. Успешная диагностика сохранит навык и не изменит согласованные часы.</p>':'')+
      (previous?line('Последний комментарий',previous.attempts.at(-1)?.comment):'')+
      '<div class="grid2">'+selector('format','Формат',methods,previous?.format||autoFormat)+
      text('deadline','Сдать до',deadline,true,1,10,'date')+'</div>'+
      (U.s.integrations?.ai?'<div><button class="btn sm" type="button" data-stdraft>'+icon('sparkles')+' Предложить черновик</button></div>':'')+
      text('task','Задание',task,true,4,3200)+text('criteria','Критерии',criteria,true,3,1600)+
      '<p class="small muted">Перед отправкой проверьте задание и критерии. Решение по работе принимает преподаватель.</p>',
      'assign',payload,'Утвердить и отправить',{tab:'checks',wide:true,message:'Работа назначена'});
    node.querySelector('[data-stdraft]')?.addEventListener('click',async ev=>{
      const btn=ev.currentTarget;
      btn.disabled=true;
      try {
        const result=await U.send({type:'study.draft',leadId:c.l.id,...payload,format:node.elements.format.value},{render:false});
        if (!result?.draft) return;
        const area=node.elements.task;
        const saved=area.value;
        area.value=result.draft;
        let undo=node.querySelector('[data-undo-task]');
        if (!undo) {
          undo=document.createElement('button');
          undo.type='button';
          undo.className='btn sm';
          undo.dataset.undoTask='1';
          undo.textContent='Вернуть мой текст';
          btn.after(undo);
        }
        undo.onclick=()=>{area.value=saved;undo.remove();};
      } catch {} finally {btn.disabled=false;}
    });
  }
  // The home queue and the learning page resolve the exact same attempt.
  U.reviewAttempt = function(leadId,id,attemptAt) {
    const l=U.lead(leadId);
    const check=l?.checks.find(x=>x.id===id);
    const last=check?.attempts.at(-1);
    if (!l || l.status!=='learning' || U.user.role!=='teacher' || check?.teacherId!==U.user.id ||
        check.status!=='submitted' || !last || last.reviewedAt || last.at!==attemptAt) {
      U.toast('Попытка уже изменена. Обновите очередь работ.');
      return;
    }
    const c=context(l);
    const previous=check.attempts.at(-2);
    const action='review';
    const final=check.kind==='final';
    if (final && (!c.lead || !c.ready)) {
      U.toast('Сначала завершите занятия, отметьте часы и подтвердите обязательные навыки.');
      return;
    }
    const help=U.s.integrations?.ai?
      '<details class="st-privacy"><summary>Подсказка для преподавателя</summary><div class="stack"><p class="small muted">Вставьте обезличенный фрагмент ответа. В OpenAI уйдут только введённый фрагмент, задание и критерии. Ссылки на работы помощник не открывает.</p>'+
      '<label>Фрагмент без личных данных<textarea rows="3" maxlength="1400" data-excerpt></textarea></label><button class="btn sm" type="button" data-analyse>'+icon('sparkles')+' Предложить разбор</button><p class="st-text small" role="status" data-suggestion></p></div></details>':'';
    const reviewForm=form(c,final?'Итоговая аттестация':'Проверка работы',
      '<div class="between"><strong>'+esc(l.name)+'</strong>'+tag('Попытка '+check.attempts.length)+'</div>'+
      '<p class="small muted">'+esc(final?l.plan.name:c.topic(check.topicId)?.name)+' · '+esc(check.format)+'</p>'+
      line('Задание',last.task||check.task)+line('Критерии',last.criteria||check.criteria)+
      (previous?'<details class="st-privacy"><summary>Предыдущая попытка</summary><div class="st-unit">'+
        line('Ответ',previous.answer)+link(previous.url,'Открыть прошлую версию')+'</div></details>'+
        line('Что исправить',previous.comment):'')+
      line('Ответ ученика',last.answer)+link(last.url,'Открыть работу')+help+
      text('comment','Разбор и следующий шаг','',true,3,1600)+
      '<div class="stack"><label class="st-option"><input name="pass" value="no" type="radio" required><span>Вернуть на доработку</span></label>'+
      '<label class="st-option"><input name="pass" value="yes" type="radio" required><span>'+(final?'Подтвердить результат и выдать сертификат · '+c.hours+' ч':'Принять работу и подтвердить навык')+'</span></label></div>'+
      '<span class="muted small">Ваше решение и комментарий сохранятся в истории проверки.</span>',
      action,{checkId:id,attemptAt:last.at},'Зафиксировать решение',{message:'Решение записано',wide:true});
    reviewForm.querySelector('[data-analyse]')?.addEventListener('click',async ev=>{
      const btn=ev.currentTarget;
      const excerpt=reviewForm.querySelector('[data-excerpt]').value.trim();
      const result=reviewForm.querySelector('[data-suggestion]');
      if (!excerpt) {result.textContent='Вставьте фрагмент для разбора.';return;}
      btn.disabled=true;
      result.textContent='Готовим подсказку…';
      try {
        const data=await U.send({type:'study.draft',leadId:l.id,kind:'analysis',checkId:id,excerpt},{render:false});
        result.textContent=data.draft;
      } catch { result.textContent='Продолжите проверку вручную.'; }
      finally {btn.disabled=false;}
    });
  };
  document.addEventListener('click',ev=>{
    const trigger=ev.target.closest('[data-study]');
    if (!trigger) return;
    const leadId=document.querySelector('[data-study-id]')?.dataset.studyId;
    const l=U.lead(leadId);
    if (!l) return;
    const c=context(l);
    const {study:action,key:id}=trigger.dataset;
    const lesson=c.lectures.find(e=>e.id===id);
    const topic=c.topic(id);
    const check=l.checks.find(x=>x.id===id);
    if (action==='tab') {
      if (!Object.hasOwn(tabs,id)) return;
      state.tab=id;
      const position=window.scrollY;
      U.render();
      window.scrollTo(0,position);
      return;
    }
    if (action==='approve' || action==='choose') {
      const approve=action==='approve';
      const choices=H.studyChoices(l,lesson).filter(x=>approve||lesson.approved.includes(x.topic.id));
      const options=choices.map(({topic:t,swap},i)=>{
        const selected=approve ? (lesson.approved?.length?lesson.approved.includes(t.id):i===0) : i===0;
        return '<label class="st-option"><input type="'+(approve?'checkbox':'radio')+'" name="'+(approve?'options':'topicId')+'" value="'+esc(t.id)+'" '+(selected?'checked':'')+'><span><b>'+esc(t.name)+'</b><span class="small muted">'+esc(t.result)+'</span><small>'+(i===0&&swap.id===lesson.id?'Запланировано на этот час':'Обмен с занятием '+when(swap))+'</small></span></label>';
      }).join('');
      const chooseForm=form(c,approve?'Утвердить варианты':'Выбрать тему','<p>'+when(lesson)+' · '+esc(mentor(lesson.teacherId))+'</p><p class="muted small">Выбор изменит только порядок тем у этого преподавателя. Даты занятий и количество часов сохранятся.</p>'+
        (approve?'<p class="st-note small">Одна тема назначается сразу. Если предложить несколько, решение примет ученик.</p>':'')+
        options,action,{lessonId:id},approve?'Назначить тему':'Подтвердить выбор');
      if (approve) {
        const update=()=>{
          const count=chooseForm.querySelectorAll('[name=options]:checked').length;
          const btn=chooseForm.querySelector('[type=submit]');
          btn.disabled=!count;
          btn.textContent=count>1?'Предложить ученику':count?'Назначить тему':'Выберите тему';
        };
        chooseForm.addEventListener('change',update);
        update();
      }
      return;
    }
    if (action==='family') {
      const last=l.reports.at(-1);
      const goals=c.topics.filter(t=>c.completed.has(t.id)).map(t=>t.result||t.name);
      const tasks=l.checks.filter(x=>x.status==='assigned'||x.status==='revise');
      U.modal('Сводка для родителей','<div class="stack"><h3>'+esc(l.name)+' · '+esc(l.plan.name)+'</h3>'+
        line('Цель',l.goal)+line('Пройдено',c.hours+' из '+c.planned+' ч. Подтверждено тем — '+goals.length+' из '+c.topics.length+'.')+
        (goals.length?line('Результаты',goals.join(' · ')):'')+
        (last?'<div class="st-review"><b>Последнее занятие · '+fmt(last.at)+'</b>'+line('Что получилось',last.success)+line('Что закрепить',last.difficulty)+line('Как поддержать',last.next)+line('Домашняя работа',last.homework)+'</div>':'')+
        (c.next?line('Далее',c.topic(c.next.topicId)?.name+' · '+when(c.next)):'')+
        tasks.map(x=>line('Сдать до '+fmt(x.deadline),x.task)).join('')+
        (l.certificate?line('Завершение',longDate(l.certificate.at)+' · '+l.certificate.format):'')+'</div>',true);
      return;
    }
    if (action==='coordinate') {
      form(c,'Координация обучения','<p>'+esc(l.name)+' · для '+esc(mentor(id))+'</p><p class="small muted">Сообщение увидят преподаватели этой программы и администрация.</p>'+
        text('text','Что важно учесть на следующих занятиях?','',true,4),action,{recipient:id},'Передать коллеге',{message:'Сообщение добавлено в обсуждение команды'});
      return;
    }
    if (action==='report') {
      const old=l.reports.find(r=>r.lessonId===id);
      const engagement=['Включается в работу','Задаёт вопросы','Нужны паузы','Помогают примеры','Пока присматривается'];
      const autonomy=['С опорой на подсказки','По образцу','Самостоятельно','Объясняет решение'];
      if(old?.engagement&&!engagement.includes(old.engagement)) engagement.push(old.engagement);
      if(old?.autonomy&&!autonomy.includes(old.autonomy)) autonomy.push(old.autonomy);
      form(c,'Итоги занятия','<div><h3>'+esc(c.topic(lesson.topicId)?.name)+'</h3><p class="small muted">'+when(lesson)+
        (U.s.demo?' · Учебная демонстрация':'')+'</p></div>'+
        nextMentor(c,lesson)+text('success','Что получилось',old?.success,true)+text('difficulty','Что стоит закрепить',old?.difficulty)+
        '<div class="grid2">'+selector('engagement','Вовлечённость',engagement,old?.engagement)+selector('autonomy','Самостоятельность',autonomy,old?.autonomy)+'</div>'+
        '<div class="grid2">'+text('next','Следующий шаг',old?.next,true)+text('homework','Домашняя работа',old?.homework)+'</div>'+
        '<div class="st-privacy">'+text('privateNote','Комментарий администратору',old?.privateNote)+'<span class="small muted">Ученик и родители не увидят этот комментарий.</span></div>',
        action,{lessonId:id},old?'Сохранить исправления':'Завершить занятие',{wide:true,message:old?'Отчёт обновлён':'Занятие завершено'});
      return;
    }
    if (action==='feedback') {
      const fields=Object.entries(H.studyFields).map(([key,opts])=>'<fieldset class="st-question"><legend>'+opts[0]+'</legend><div>'+
        opts.slice(1).map(val=>'<label><input type="radio" name="'+key+'" value="'+esc(val)+'" required><span>'+esc(val)+'</span></label>').join('')+'</div></fieldset>').join('');
      form(c,'Как прошло занятие?','<p class="small muted">Отзыв увидят ваш преподаватель и администрация.</p>'+fields+text('text','Что ещё важно учесть?'),action,{lessonId:id},'Отправить отзыв',{message:'Спасибо за обратную связь'});
      return;
    }
    if (action==='newcheck') {
      const eligible=c.topics.filter(t=>c.owns(t) && !c.completed.has(t.id) && !l.checks.some(x=>x.topicId===t.id));
      const options=eligible.map(t=>{
        const learned=c.taught.some(e=>e.topicId===t.id) && c.deps(t);
        return '<div class="between"><b>'+esc(t.name)+'</b>'+button(learned?'assign':'diagnostic',learned?'Проверка':'Диагностика',t.id,'plus')+'</div>';
      }).join('');
      U.modal('Выберите тему','<div class="stack">'+options+'</div>');
      return;
    }
    if (['assign','diagnostic','final','reassign'].includes(action)) {
      if (action==='reassign') taskForm(c,check.kind,c.topic(check.topicId),check);
      else taskForm(c,action==='assign'?'topic':action,topic);
      return;
    }
    if (action==='submit') {
      const last=check.attempts.at(-1);
      const feedback=last?'<div class="st-note">'+line('Что исправить',last.comment)+
        '<p class="small muted">Ниже копия прошлого ответа. Предыдущая версия останется в истории.</p></div>':'';
      form(c,submissionLabel(check),line('Задание',check.task)+line('Критерии',check.criteria)+feedback+
        '<span class="small muted">Напишите ответ или приложите ссылку. Проверьте, что у преподавателя есть доступ.</span>'+
        text('answer','Ответ',last?.answer||'',false,5,6000)+text('url','Ссылка на работу',last?.url||'',false,1,1500,'url'),
        action,{checkId:id},'Отправить на проверку',{message:'Работа отправлена',wide:true,tab:'checks'});
      return;
    }
    if (action==='review') return U.reviewAttempt(l.id,id,check?.attempts.at(-1)?.at);
    if (action==='period') {
      const months=U.s.org.skillMonths?.[topic.id]||({base:12,practice:3,tech:1}[topic.kind]||3);
      form(c,'Срок повторной проверки','<p>'+esc(topic.name)+'</p><p class="small muted">Правило действует для следующих подтверждений этой темы во всей организации. Существующие записи сохранят свой срок.</p>'+
        sizeField('months','Срок в месяцах',1,120,months),action,{topicId:id},'Сохранить правило');
      return;
    }
    if (action==='material'||action==='editmaterial') {
      const current=action==='editmaterial'?l.materials.find(m=>m.id===id):null;
      form(c,'Материал к теме','<strong>'+esc(c.topic(current?.topicId||id)?.name)+'</strong>'+
        text('title','Название',current?.title,true,1,140,'text')+text('text','Пояснение или конспект',current?.text,false,5,3200)+
        text('url','Ссылка на материал',current?.url,false,1,1500,'url'),'material',{topicId:current?.topicId||id,materialId:current?.id},'Сохранить материал',{tab:'materials'});
      return;
    }
    if (action==='certificate') {
      const box=U.modal('Сертификат ХОД',certificate(l.certificate)+'<div class="row st-print-row"><button class="btn primary" type="button" data-st-print>'+icon('download')+' Распечатать или сохранить PDF</button></div>',true);
      box.querySelector('[data-st-print]').onclick=()=>{
        const output=box.querySelector('.st-cert').cloneNode(true);
        output.id='st-print';
        document.body.append(output);
        try {window.print();} finally {output.remove();}
      };
    }
  });
})();
