;(() => {
  'use strict';
  const {H,U} = globalThis;
  const {esc:e,icon} = U;
  const names=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
  const colors=['#6551dd','#13a69f','#de7093','#4c82e9','#bf70d5','#71ad46','#e58542','#3b9ecb','#965cf1','#3cab7f'];
  const color=(p,id)=>colors[Math.max(0,p.topics.findIndex(t=>t.id===id))%colors.length];
  const topic=(l,id)=>l.plan.topics.find(t=>t.id===id);
  const teacher=id=>U.s.teachers.find(t=>t.id===id);
  const hh=n=>String(n).padStart(2,'0')+':00';
  const range=x=>U.fmt(x.date)+' · '+hh(x.hour)+'–'+hh(x.hour+1);
  const admin=()=>H.admin(U.user);
  const editable=l=>['offer','deal','learning'].includes(l.status)&&(admin()||U.user.role==='student');
  const data=(act,l,x)=>' data-hs="'+act+'"'+(l?' data-hsl="'+e(l.id)+'"':'')+(x?' data-hsx="'+e(x.id)+'"':'');
  const btn=(act,label,l,x,style='')=>'<button type="button" class="btn '+style+'"'+data(act,l,x)+'>'+label+'</button>';
  const dot=(c,v)=>'<span class="hs-key"><i style="--hc:'+c+'"></i>'+e(v)+'</span>';
  const hrs=(value,label)=>'<div><strong>'+value+' ч</strong><span>'+e(label)+'</span></div>';
  const fullWhen=(d,h)=>names[H.weekday(d)]+' · '+U.fmt(d)+' · '+hh(h);
  const viewSchedule=l=>'<button class="btn sm" data-go="schedule" data-id="'+e(l.id)+'">Весь план</button>';
  const relevant=x=>!x.reserve&&!x.done&&!x.teacherId;
  const revisions=l=>l.checks.filter(c=>c.status==='revise'&&!l.lessons.some(x=>x.checkId===c.id && (!x.done || x.attempt===c.attempts?.length)));
  let anchor='', current='', mode='', compactReserve=true;

  // Reuse the *actual* occurrences, including exceptions and transfers, in
  // both the family proposal and the card used to confirm a deal.
  U.planWindows=(p,r)=>{
    const all=(r.lessons||[]).slice().sort(H.lessonOrder);
    if(!all.length)return '';
    const groups=[new Map(),new Map()];
    for(const x of all) {
      const key=H.weekday(x.date)*24+x.hour, map=groups[+!!x.reserve];
      map.set(key,(map.get(key)||0)+1);
    }
    const group=(map,label,kind)=>'<div class="hs-window-group"><b>'+label+'</b><div>'+
      ([...map].sort(([a],[b])=>a-b).map(([k,n])=>'<span class="tag '+kind+'">'+names[Math.floor(k/24)]+' '+hh(k%24)+' · '+n+' ч</span>').join('')||'<span class="muted">Не выбран</span>')+'</div></div>';
    const deficit=all.filter(relevant).length;
    const topics=new Map(p.topics.map(t=>[t.id,t.name]));
    const team=new Map(U.s.teachers.map(t=>[t.id,t.name]));
    const first=all.find(x=>!x.reserve&&!x.done);
    const list=all.map(x=>'<li><time>'+e(fullWhen(x.date,x.hour))+' · '+x.date.slice(0,4)+'</time><span>'+
      (x.reserve?'Резерв':e(topics.get(x.topicId)||'Занятие')+' · '+e(team.get(x.teacherId)||'Нет преподавателя'))+'</span></li>').join('');
    return '<div class="hs-window-card"><div class="between"><b>Расписание · мск</b><span class="muted">По 60 минут</span></div>'+
      group(groups[0],'Занятия','')+group(groups[1],'Резерв','amber')+
      '<div>Ведущий преподаватель · <b>'+e(team.get(r.leadTeacher)||'Ещё не назначен')+'</b></div>'+
      (first?'<div>Ближайшее занятие · '+e(fullWhen(first.date,first.hour))+'</div>':'')+
      (deficit?'<div class="hs-conflict">Нет преподавателя на '+deficit+' ч. Согласуйте замену или другое время.</div>':'')+
      '<details><summary>Все даты и преподаватели</summary><ul>'+list+'</ul></details></div>';
  };

  function linePanel(p,ws,actual,l) {
    const total=H.sum(ws,'hours'), done=actual.reduce((n,v)=>n+v,0);
    const today=H.today();
    const through=ws.findLastIndex((w,i)=>w.end<today||actual[i]>0||l?.selfStudy?.some(v=>v.start===w.start));
    const plan=[0], fact=[0];
    ws.forEach((w,i)=>{
      plan.push(plan.at(-1)+w.hours);
      if(i<=through) fact.push(fact.at(-1)+actual[i]);
    });
    // Extrapolate the pace of completed weeks only, not a partial week.
    const complete=ws.filter(w=>w.end<today).length;
    const ratio=plan[complete] ? fact[complete]/plan[complete] : 1;
    // The forecast starts at the latest *reported* total. Replacing an
    // overstatement during this week must reduce both fact and projection.
    const forecast=plan.slice(through+1).map(v=>Math.min(total,done+Math.round((v-plan[through+1])*ratio)));
    const project=l&&through>=0&&through<ws.length-1 && done<total;
    const point=(n,i)=>[i*(500/ws.length),148-n/Math.max(total,1)*144];
    const line=(arr,start,c,stroke='')=>'<polyline vector-effect="non-scaling-stroke" fill="none" stroke="'+c+'" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" '+stroke+' points="'+
      arr.map((n,i)=>point(n,i+start).join(',')).join(' ')+'"/>';
    return '<section class="hs-graph"><h4>Накопленный план</h4><div class="hs-chartcap muted">'+
      (l?'<span>Пройдено <b>'+done+' из '+total+' ч</b> · осталось '+Math.max(0,total-done)+' ч</span>':e(U.fmt(p.start))+' — '+e(U.fmt(p.end)))+
      '</div><div class="hs-axis"><div class="hs-gridline"><span>'+total+' ч</span><span>'+Math.round(total/2)+'</span><span>0</span></div>'+
      '<svg aria-label="План '+total+' ч, выполнено '+done+' ч" role="img" viewBox="0 0 500 152" preserveAspectRatio="none">'+
      '<polygon fill="#765cde12" points="'+plan.map((v,i)=>point(v,i).join(',')).join(' ')+' 500,148 0,148"/>'+
      line(plan,0,'#7754e6')+(l?line(fact,0,'#119b86'):'')+
      (project?line(forecast,through+1,'#147ac3','stroke-dasharray="4 6"'):'')+
      '</svg></div><div class="hs-axisname"><span>'+e(U.fmt(p.start))+'</span><span>'+e(U.fmt(p.end))+'</span></div>'+
      '<div class="hs-legend">'+dot('#7754e6','План')+(l?dot('#119b86','Факт')+
       (project?dot('#147ac3','Прогноз к сроку · '+forecast.at(-1)+' ч'):''):'')+'</div>'+
      (project?'<p class="small muted hs-assumption">Учитываем отмеченные часы по '+e(U.fmt(ws[through].end))+
        ' и следующие недели '+(plan[complete]?'в темпе завершённых недель.':'по плану.')+'</p>':'')+'</section>';
  }
  U.scheduleChart=(p,result,l=null)=>{
    const ws=result.weeks||[], lessons=result.lessons||[];
    if(!ws.length) return '';
    const actual=ws.map(w=>lessons.filter(x=>x.done&&!x.reserve&&H.lessonInWeek(w,x.date)).length+
      (l?.selfStudy?.find(x=>x.start===w.start)?.hours||0));
    const peak=Math.max(1,...ws.map(w=>w.hours+w.reserve));
    const bars=ws.map((w,i)=>{
      const items=lessons.filter(x=>H.lessonInWeek(w,x.date));
      const seg=(amount,c,tip,style='')=>'<button type="button" class="hs-seg '+style+'" style="--hc:'+c+';flex:'+amount+' 0 0;" aria-label="'+e(tip)+'" data-hs-tip="'+e(tip)+'"></button>';
      const list=items.filter(x=>!x.reserve).map(x=>{
        const t=p.topics.find(t=>t.id===x.topicId);
        return seg(1,color(p,x.topicId),(t?.name||'Занятие')+'\n'+range(x)+' мск'+(x.done?' · проведено':!x.teacherId&&admin()?' · нет преподавателя':''));
      }).join('');
      const self=(w.topics||[]).filter(t=>t.self).map(t=>seg(t.self,color(p,t.topicId),
        p.topics.find(q=>q.id===t.topicId)?.name+'\nСамостоятельно · '+t.self+' ч до '+U.fmt(w.end),'hs-indep')).join('');
      const free=items.filter(x=>x.reserve).map(x=>seg(1,'#f3b452','Резерв\n'+range(x)+' мск','hs-spare')).join('');
      return '<div class="hs-column" style="--bar-i:'+Math.min(10,i)+'"><div style="height:'+100*(w.hours+w.reserve)/peak+'%">'+
        list+self+free+'</div><span>'+(ws.length<=14||(i%Math.ceil(ws.length/10)===0)?i+1:'')+'</span></div>';
    }).join('');
    const total=H.sum(ws,'hours'),reserve=H.sum(ws,'reserve');
    return '<div class="hs-chartbox"><div class="hs-graphs"><section class="hs-graph"><h4>Нагрузка по неделям</h4>'+
      '<div class="hs-chartcap muted">'+total+' ч в плане · '+reserve+' ч в резерве</div>'+
      '<div class="hs-axis"><div class="hs-gridline"><span>'+peak+' ч</span><span>'+String(peak/2).replace('.',',')+'</span><span>0</span></div>'+
      '<div class="hs-bars">'+bars+'</div></div><div class="hs-legend"><span class="hs-key"><i class="hs-indep" style="--hc:#806ae3"></i>Самостоятельно</span>'+dot('#f3b452','Резерв')+'</div>'+
      '</section>'+linePanel(p,ws,actual,l)+'</div><div class="hs-legend hs-legendtopics">'+p.topics.map(t=>dot(color(p,t.id),t.name)).join('')+'</div></div>';
  };
  let tip;
  function hideTip(){if(tip){tip.remove();tip=null;}}
  function showTip(ev) {
    const target=ev.target.closest?.('[data-hs-tip]');
    if(!target)return;
    hideTip();
    tip=document.createElement('div');
    tip.className='hs-tip';
    tip.textContent=target.dataset.hsTip;
    (target.closest('dialog')||document.body).appendChild(tip);
    const r=target.getBoundingClientRect();
    tip.style.left=Math.max(6,Math.min((ev.clientX||r.left+r.width/2)-tip.offsetWidth/2,innerWidth-tip.offsetWidth-6))+'px';
    tip.style.top=Math.max(6,(r.top>tip.offsetHeight+18?r.top-tip.offsetHeight-9:r.bottom+9))+'px';
  }
  document.addEventListener('pointerover',showTip);
  document.addEventListener('focusin',showTip);
  document.addEventListener('pointerout',hideTip);
  document.addEventListener('focusout',hideTip);
  document.addEventListener('scroll',hideTip,true);

  const rowLabel=(l,x,scoped)=>x.reserve?'Резерв':scoped?(topic(l,x.topicId)?.name||'Занятие'):l.name;
  const badge=(x)=>x.reserve?'<span class="tag amber">Резерв</span>':x.done?'<span class="tag green">Проведено</span>':
    !x.teacherId?'<span class="tag red">Нет преподавателя</span>':x.repeat?'<span class="tag amber">Повторение</span>':'';
  function agenda(items,scoped) {
    let prior='';
    return items.map(({l,x})=>{
      const head=x.date!==prior?'<h4 class="hs-dayname">'+names[H.weekday(x.date)]+', '+e(U.fmt(x.date))+'</h4>':'';
      prior=x.date;
      return head+'<button class="hs-row" type="button"'+data('lesson',l,x)+' style="--hc:'+(x.reserve?'#d59539':color(l.plan,x.topicId))+'"><span>'+hh(x.hour)+'</span>'+
        '<span><b>'+e(rowLabel(l,x,scoped))+'</b><small>'+e(x.reserve?'Дополнительное окно':scoped?teacher(x.teacherId)?.name||'Не назначен':topic(l,x.topicId)?.name)+'</small></span>'+
        '<span>'+badge(x)+'</span>'+icon('chevron',15)+'</button>';
    }).join('');
  }
  function calendar(items,scoped) {
    const hours=items.map(({x})=>x.hour);
    const first=Math.min(9,...hours),last=Math.max(19,...hours);
    const dates=Array.from({length:7},(_,i)=>H.date(anchor,i));
    const today=H.today();
    const map=new Map();
    items.forEach(({l,x})=>{
      const key=x.date+'-'+x.hour;
      if(!map.has(key))map.set(key,[]);
      map.get(key).push({l,x});
    });
    return '<div class="hs-cal"><div class="hs-calgrid"><span class="hs-hour">мск</span>'+
      dates.map(d=>'<b class="hs-day'+(d===today?' is-current':'')+'">'+names[H.weekday(d)]+' <em>'+Number(d.slice(-2))+'</em></b>').join('')+
      Array.from({length:last-first+1},(_,i)=>{
        const h=first+i;
        return '<b class="hs-hour">'+hh(h)+'</b>'+dates.map(d=>{
          const all=map.get(d+'-'+h)||[];
          return '<div class="hs-cell'+(d===today?' is-current':'')+'">'+all.map(({l,x})=>{
            const t=topic(l,x.topicId);
            const title=(x.reserve?'Резерв':t?.name||'Занятие')+'\n'+range(x)+' мск\n'+l.name+(x.teacherId?' · '+teacher(x.teacherId)?.name:'');
            return '<button type="button"'+data('lesson',l,x)+' class="hs-item '+(x.reserve?'is-free':relevant(x)?'is-missing':'')+'" style="--hc:'+color(l.plan,x.topicId)+
              '" data-hs-tip="'+e(title)+'"><span>'+(x.done?icon('check',13):'')+e(rowLabel(l,x,scoped))+'</span>'+
              (!x.reserve?'<small>'+e(x.teacherId?(scoped?teacher(x.teacherId)?.name||'':t?.name||''):'Нет преподавателя')+'</small>':'')+'</button>';
          }).join('')+'</div>';
        }).join('');
      }).join('')+'</div></div>';
  }
  const canExpand=l=>editable(l)&&l.status==='learning'&&!l.checks.some(c=>c.kind==='final');
  function additionInfo(r){
    return '<div class="hs-addition stack"><div class="between"><b>'+e(r.name)+'</b><span class="tag">+'+r.hours+' ч</span></div>'+
      '<p class="small">'+e(r.description)+'</p><p class="small"><b>Результат</b> · '+e(r.result)+'</p>'+
      '<div class="hs-allocation"><b>С преподавателем · '+r.live+' ч</b><div class="row">'+
      r.slots.filter(x=>x.live).map(x=>'<span class="tag">'+e(range(x))+'</span>').join('')+'</div>'+
      (r.hours>r.live?'<b>Самостоятельно · '+(r.hours-r.live)+' ч</b><div class="row">'+
        r.weeks.filter(x=>x.self).map(w=>'<span class="tag green">'+w.self+' ч до '+e(U.fmt(w.end))+'</span>').join('')+'</div>':'')+
      '</div><p class="small muted">Из резерва уйдёт '+r.slots.length+' ч. '+
      (r.slots.length>r.live?'Для самостоятельной работы освободим '+r.slots.filter(x=>!x.live).map(x=>e(fullWhen(x.date,x.hour))).join(', ')+'. ':'')+
      'Время московское. Срок программы сохранится.</p>'+
      '<p class="small muted">Нагрузка после добавления · '+r.weeks.map(w=>e(U.fmt(w.start))+' — '+e(U.fmt(w.end))+' · '+w.after+' ч').join(' / ')+'</p></div>';
  }
  function additionRow(l,r){
    const proposed=r.status==='proposed', act=proposed?!admin():admin();
    return '<div class="hs-approval stack"><div><b>'+e(l.name)+' · расширение программы</b><p class="small muted">'+e(r.program)+' · версия '+r.version+'</p></div>'+
      additionInfo(r)+(act?'<div class="row">'+btn(proposed?'decline-topic':'reject','Отклонить',l,r,'sm')+
      btn(proposed?'consent':'accept',proposed?'Подтвердить запрос':'Добавить в программу',l,r,'sm primary')+'</div>':
      '<span class="tag">'+(proposed?'Ждём согласия ученика':'Ждём решения администратора')+'</span>')+'</div>';
  }
  function addTopicDialog(l,first) {
    const windows=H.reserveWindows(l), eligible=new Set(H.studySummary(l).completed);
    const pool=U.programs().flatMap(p=>p.topics.filter(t=>
      !topic(l,t.id)&&!eligible.has(t.id)&&t.requires.every(k=>eligible.has(k))&&
      !l.requests.some(r=>r.kind==='topic'&&r.topicId===t.id&&['pending','proposed'].includes(r.status))
    ).map(t=>({p,t}))).sort((a,b)=>Number(b.p.id===l.plan.programId)-Number(a.p.id===l.plan.programId)||
      a.p.field.localeCompare(b.p.field,'ru')||a.t.name.localeCompare(b.t.name,'ru'));
    if(!windows.length || !pool.length)return U.modal('Дополнительная тема','<p>'+(windows.length?
      'Пока нет новых тем с подтверждёнными навыками. Проверьте результаты проверочных работ.':
      'Впереди нет резервных часов. Дополнительную тему можно выбрать в следующей программе.')+'</p>');
    const box=U.modal('Дополнительная тема','<form class="stack hs-expansion">'+
      '<p class="small muted">Доступны темы из каталога без предварительных требований и с подтверждёнными навыками.</p>'+
      '<label>Поиск<input name="find" type="search" placeholder="Например, визуализация"></label>'+
      '<label>Направление и тема<select name="topic"></select></label>'+
      '<label>Первое занятие в резерве<select name="first">'+windows.map(x=>'<option value="'+e(x.id)+'" '+(first?.id===x.id?'selected':'')+'>'+e(range(x))+' мск</option>').join('')+'</select></label>'+
      '<div data-hs-preview></div><p class="small muted">'+(admin()?'Ученик увидит эти условия. После его согласия подтвердите добавление в расписании.':'Даты и программа изменятся после подтверждения администратором.')+'</p>'+
      '<p class="hs-error" role="alert"></p><button type="submit" class="btn primary">'+(admin()?'Предложить ученику':'Запросить добавление')+'</button></form>');
    const form=box.querySelector('form'),el=form.elements,send=form.querySelector('[type="submit"]');
    const preview=form.querySelector('[data-hs-preview]'),error=form.querySelector('.hs-error');
    const update=()=>{
      const entry=pool[el.topic.value];
      error.textContent='';
      const info=entry?H.reserveTopic(l,entry.t,el.first.value):{error:'Нет подходящих тем. Измените запрос.'};
      send.disabled=!!info.error;
      preview.innerHTML=info.error?'<div class="hs-shortage">'+e(info.error)+'</div>':additionInfo({...entry.t,...info});
    };
    const filter=()=>{
      const query=el.find.value.trim().toLowerCase();
      el.topic.innerHTML=pool.map(({t,p},i)=>
        [p.field,p.name,t.name,t.description].join(' ').toLowerCase().includes(query)?
        '<option value="'+i+'">'+e(p.name)+' · '+e(t.name)+' · '+t.hours+' ч</option>':'').join('');
      update();
    };
    el.find.oninput=filter;el.first.onchange=el.topic.onchange=update;
    filter();
    form.onsubmit=async ev=>{
      ev.preventDefault();
      if(send.disabled)return;
      send.disabled=true;
      const {p,t}=pool[el.topic.value];
      try {
        await U.send({type:'schedule.topic',leadId:l.id,programId:p.id,version:p.version,topicId:t.id,firstId:el.first.value});
        U.close();U.toast(admin()?'Предложение отправлено ученику':'Запрос передан администратору');
      } catch(err){error.textContent=err.message;send.disabled=false;}
    };
  }
  function changes(l) {
    const pending=(l.requests||[]).filter(r=>r.status==='pending');
    if(!editable(l))return '';
    const proposed=(l.requests||[]).filter(r=>r.status==='proposed');
    const requests=[...proposed,...pending].map(r=>r.kind==='topic'?additionRow(l,r):'<div class="between hs-approval"><div><b>'+e(l.name)+' · '+(r.kind==='extension'?'Повторение':r.kind==='series'?'Перенос серии':'Перенос')+
      '</b><p>'+e(topic(l,r.topicId)?.name)+' · '+(r.from?e(fullWhen(r.from,r.oldHour))+' на ':'')+e(fullWhen(r.date,r.hour))+'</p>'+
      (r.reason?'<p class="muted small">'+e(r.reason)+'</p>':'')+'</div>'+(admin()?'<div class="row">'+btn('reject','Отклонить',l,r,'sm')+btn('accept','Согласовать',l,r,'sm primary')+'</div>':'<span class="tag">На согласовании</span>')+'</div>').join('');
    const revise=revisions(l).filter(c=>!pending.some(r=>r.checkId===c.id)).map(c=>'<div class="between hs-approval"><div><b>Повторение · '+e(topic(l,c.topicId)?.name||'Итоговая работа')+'</b><p class="small muted">'+
      e(l.name)+' · после проверки</p></div>'+btn('repeat','Подобрать час',l,c,'sm primary')+'</div>').join('');
    return requests+revise;
  }
  const monday=d=>H.date(d,-H.weekday(d));
  U.schedule=(l)=>{
    const raw=U.s.leads.filter(q=>q.lessons?.length&&q.plan&&q.status!=='lost');
    if(U.user.role==='student') l=U.lead(U.user.id);
    const leads=l?raw.filter(q=>l.id===q.id):raw;
    const scoped=!!l;
    if(!leads.length) return '<div class="glass empty"><p>Занятия появятся после согласования программы и учебных часов.</p>'+
      (admin()?'<button class="btn" data-go="leads">К заявкам</button>':'')+'</div>';
    const all=leads.flatMap(q=>q.lessons.filter(x=>(q.status!=='done'||!x.reserve)&&
      (U.user.role!=='teacher'||scoped||x.teacherId===U.user.id)).map(x=>({x,l:q}))).sort((a,b)=>H.lessonOrder(a.x,b.x));
    const id=U.user.id+'-'+(l?.id||'');
    if(current!==id || !anchor) {
      current=id;
      const next=all.find(v=>!v.x.done&&!v.x.reserve&&v.x.date>=H.today());
      anchor=monday(scoped ? next?.x.date||all.at(-1)?.x.date||H.today() : H.today());
      mode=innerWidth<780?'agenda':'week';
      compactReserve=scoped;
    }
    const end=H.date(anchor,6);
    const items=all.filter(({x})=>x.date>=anchor&&x.date<=end);
    const visible=items.filter(({x})=>compactReserve||!x.reserve);
    const pending=leads.map(changes).join('');
    const deficit=all.filter(({x})=>relevant(x));
    const week=items.filter(({x})=>!x.reserve);
    const controls='<div class="between hs-toolbar">'+(U.user.role==='student'?'<h2>'+e(l.plan.name)+'</h2>':'<label class="hs-selection">'+icon('user')+
      '<select aria-label="Расписание ученика" data-hs-lead><option value="">Все ученики</option>'+raw.map(q=>'<option value="'+e(q.id)+'"'+(l?.id===q.id?' selected':'')+'>'+e(q.name)+' · '+e(q.plan.name)+'</option>').join('')+'</select></label>')+
      '<div class="tabs"><button type="button"'+data('week')+' class="'+(mode==='week'?'active':'')+'">Неделя</button><button type="button"'+data('agenda')+' class="'+(mode==='agenda'?'active':'')+'">Список</button></div></div>';
    const notice=(deficit.length&&admin())?'<div class="hs-shortage between"><div><b>Нужен преподаватель · '+deficit.length+' ч</b><p class="small">'+e(deficit[0].l.name)+' · '+e(topic(deficit[0].l,deficit[0].x.topicId)?.name)+' · '+e(range(deficit[0].x))+'</p></div>'+
      '<div class="row">'+btn('lesson','Подобрать время',deficit[0].l,deficit[0].x,'sm')+btn('auto','Заполнить часы',deficit[0].l,null,'sm primary')+'</div></div>':'';
    const shortcuts=week.length?week.map(({x})=>x.done).filter(Boolean).length+' из '+week.length+' ч проведено':'Нет основных встреч';
    const note=items.length-week.length;
    const weekBlock='<section class="glass stack hs-calendar"><div class="between"><div class="row hs-switch"><button class="iconbtn hs-prev" type="button" aria-label="Предыдущая неделя"'+data('prev')+'>'+icon('chevron')+'</button>'+
      '<h3>'+e(U.fmt(anchor))+' — '+e(U.fmt(end))+' '+end.slice(0,4)+'</h3><button class="iconbtn" type="button" aria-label="Следующая неделя"'+data('next')+'>'+icon('chevron')+'</button>'+
      btn('today','Сегодня',null,null,'sm')+'<label class="hs-jump" title="Выбрать дату">'+icon('calendar')+'<input type="date" value="'+anchor+'" aria-label="Перейти к дате" data-hs-date></label></div>'+
      '<div class="row small muted">'+shortcuts+'<label class="hs-check"><input type="checkbox" data-hs-reserve '+(compactReserve?'checked':'')+'>Резерв · '+note+' ч</label></div></div>'+
      (visible.length?(mode==='agenda'?'<div class="hs-list">'+agenda(visible,scoped)+'</div>':calendar(visible,scoped)):'<div class="empty"><p>На этой неделе нет выбранных занятий.</p>'+
        (all.some(v=>v.x.date>end&&!v.x.reserve)?btn('nearest','К ближайшей встрече',{id:all.find(v=>v.x.date>end&&!v.x.reserve).x.date}):'')+'</div>')+
      '<p class="muted small">Время московское · занятие длится 60 минут</p></section>';
    const panel=scoped?detail(l):'';
    const individuals=!scoped?'<section class="glass stack"><h3>Учебные маршруты</h3>'+leads.map(q=>'<div class="between hs-route"><div class="row">'+U.avatar(q.name,38)+'<div><b>'+e(q.name)+'</b><p class="small muted">'+e(q.plan.name)+' · до '+e(U.fmt(q.plan.end))+'</p></div></div>'+viewSchedule(q)+'</div>').join('')+'</section>':'';
    return '<div class="stack hs-page">'+controls+(pending?'<div class="glass stack"><h3>Изменения расписания</h3>'+pending+'</div>':'')+notice+weekBlock+panel+individuals+'</div>';
  };
  function detail(l) {
    const teachers=U.s.teachers.filter(t=>l.lessons.some(x=>x.teacherId===t.id));
    const plan=H.sum(l.weeks,'hours'), fact=l.lessons.filter(x=>x.done&&!x.reserve).length+H.sum(l.selfStudy||[],'hours');
    const moved=l.lessons.filter(x=>x.original && (x.original.date!==x.date || x.original.hour!==x.hour));
    const archive=(l.requests||[]).filter(r=>['approved','declined'].includes(r.status)).slice().reverse();
    return '<section class="glass stack"><div class="between"><div><h3>'+e(l.plan.name)+'</h3><p class="muted small">'+e(l.name)+' · '+e(U.fmt(l.plan.start))+' — '+e(U.fmt(l.plan.end))+'</p></div>'+
      '<div class="row">'+(canExpand(l)?btn('expand',icon('plus')+'Добавить тему',l):'')+(editable(l)?btn('repeat',icon('refresh')+'Повторение',l):'')+(['learning','done'].includes(l.status)?'<button class="btn primary" data-go="study" data-id="'+e(l.id)+'">К программе</button>':'')+'</div></div>'+
      '<div class="hs-kpis">'+hrs(plan,'В плане')+hrs(fact,'Выполнено')+hrs(Math.max(0,plan-fact),'Осталось')+hrs(H.sum(l.weeks,'reserve'),'Резерв')+'</div>'+
      '<p class="small muted">Свободно по нагрузке · '+Math.max(0,H.sum(l.weeks,'capacity')-plan)+' ч из '+H.sum(l.weeks,'capacity')+' ч. Перенесено · '+moved.length+' ч.</p>'+
      U.scheduleChart(l.plan,l,l)+'<div class="between hs-route"><div><h4>Ведущий преподаватель</h4><p class="small muted">'+e(teacher(l.leadTeacher)?.name||'Пока не назначен')+'</p></div>'+
      (admin()&&editable(l)&&teachers.length?btn('lead','Выбрать',l,null,'sm'):'')+'</div>'+
      '<details class="hs-history"><summary>План по неделям</summary><div class="hs-cal"><table><thead><tr><th>Неделя</th><th>Вместимость</th><th>Занятия</th><th>Самостоятельно</th><th>Резерв</th><th>Свободно</th><th>Перенесено сюда</th><th>Факт</th></tr></thead><tbody>'+
      l.weeks.map(w=>'<tr><td>'+e(U.fmt(w.start))+' — '+e(U.fmt(w.end))+'</td><td>'+w.capacity+' ч</td><td>'+w.live+' ч</td><td>'+w.self+' ч</td><td>'+w.reserve+' ч</td><td>'+(w.capacity-w.hours)+' ч</td><td>'+moved.filter(x=>H.lessonInWeek(w,x.date)).length+' ч</td><td>'+
        (l.lessons.filter(x=>x.done&&H.lessonInWeek(w,x.date)).length+(l.selfStudy?.find(q=>q.start===w.start)?.hours||0))+' ч</td></tr>').join('')+'</tbody></table></div></details>'+
      (archive.length&&U.user.role!=='teacher'?'<details class="hs-history"><summary>История изменений · '+archive.length+'</summary>'+archive.map(r=>'<div class="hs-route between"><span>'+e(r.name||topic(l,r.topicId)?.name)+' · '+e(fullWhen(r.date,r.hour))+'</span><span class="tag '+(r.status==='approved'?'green':'red')+'">'+(r.status==='approved'?'Согласовано':'Отклонено')+'</span></div>').join('')+'</details>':'')+'</section>';
  }
  function lessonDialog(l,x) {
    const instructor=teacher(x.teacherId);
    const canMeet=!!x.meeting||(!x.done&&l.status!=='done'&&(admin()||x.teacherId===U.user.id));
    const text=x.reserve?'Здесь можно провести повторение или перенести занятие.':topic(l,x.topicId)?.description;
    U.modal(x.reserve?'Резервный час':topic(l,x.topicId)?.name||'Занятие','<div class="stack">'+
      '<div class="between"><div class="row">'+icon('calendar')+e(range(x))+' мск</div>'+badge(x)+'</div>'+
      '<p class="small muted">'+e(text)+'</p><div class="row">'+U.avatar(l.name)+'<div><b>'+e(l.name)+'</b><p class="muted small">'+e(l.plan.name)+'</p></div></div>'+
      (instructor?'<div class="row">'+U.avatar(instructor.name)+'<div><b>'+e(instructor.name)+'</b><p class="muted small">'+(instructor.id===l.leadTeacher?'Ведущий преподаватель':'Преподаватель')+'</p></div></div>':'')+
      '<div class="row">'+(canMeet&&!x.reserve?btn('meeting',icon('video')+(x.meeting?'Встреча':'Ссылка на встречу'),l,x,'primary'):'')+
      (x.reserve&&canExpand(l)?btn('expand','Добавить тему',l,x):'')+
      (editable(l)&&!x.done?(x.reserve?btn('reserve','Повторить тему',l,x,'primary'):btn('move',admin()?'Время и преподаватель':'Перенести',l,x)):'')+
      (['learning','done'].includes(l.status)?'<button class="btn" data-go="study" data-id="'+e(l.id)+'">Обучение</button>':'')+
      (!U.id&&U.user.role!=='student'?viewSchedule(l):'')+'</div></div>');
  }
  function leadDialog(l) {
    const pool=U.s.teachers.filter(t=>l.lessons.some(x=>x.teacherId===t.id));
    U.modal('Ведущий преподаватель','<div class="stack"><p class="muted small">Координирует программу и следит за результатом ученика.</p>'+
      pool.map(t=>'<div class="between"><div class="row">'+U.avatar(t.name)+'<div><b>'+e(t.name)+'</b><p class="muted small">'+
      l.lessons.filter(x=>x.teacherId===t.id).length+' ч в программе</p></div></div>'+
      (l.leadTeacher===t.id?'<span class="tag green">Ведущий</span>':btn('assign','Назначить',l,t,'sm'))+'</div>').join('')+'</div>');
  }
  function changeDialog(l,lesson=null,reserve=null,check=null) {
    const extending=!lesson, p=l.plan;
    const selected=topic(l,lesson?.topicId||check?.topicId)||p.topics[0];
    const day=H.today(), start=day>p.start&&!U.s.demo?day:p.start;
    const lastDone=l.lessons.filter(x=>x.done).sort(H.lessonOrder).at(-1);
    const options=l.lessons.filter(x=>x.reserve&&(!lastDone||H.lessonOrder(x,lastDone)>0)&&x.date>=start&&(U.s.demo||x.date+'T'+hh(x.hour)>H.time()));
    const external=U.s.leads.filter(q=>q.id!==l.id&&q.status!=='lost').flatMap(q=>q.lessons);
    const first=reserve||lesson||options[0]||{date:H.date(p.end,1)>day?H.date(p.end,1):H.date(day,1),hour:17};
    const box=U.modal(extending?'Дополнительный час':'Изменить расписание',
      '<form class="stack hs-edit"><div class="stack"><p><b>'+e(l.name)+'</b> · '+e(p.name)+'</p>'+
      (extending&&!topic(l,check?.topicId)?'<label>Тема для повторения<select name="topic">'+p.topics.map(t=>'<option value="'+e(t.id)+'">'+e(t.name)+'</option>').join('')+'</select></label>':
       '<p class="small muted">'+e(selected.name)+(lesson?' · '+e(range(lesson)):'')+'</p>')+
       (lesson?'<label>Что меняем<select name="kind"><option value="move">Только это занятие</option><option value="series">Это и следующие в тот же день и час</option></select></label>':'')+
       '<div class="grid2"><label>Дата<input type="date" required name="date" min="'+start+'" max="'+(extending?H.date(p.end,90):p.end)+'" value="'+first.date+'"></label>'+
       '<label>Начало, мск<select name="hour">'+Array.from({length:24},(_,h)=>'<option value="'+h+'" '+(h===first.hour?'selected':'')+'>'+hh(h)+'</option>').join('')+'</select></label></div>'+
       (admin()?'<label>Преподаватель<select name="teacher"></select></label>':'')+
       '<p data-hs-summary class="muted small"></p><div class="hs-options"></div></div>'+
       '<label>Комментарий<input name="reason" maxlength="400" placeholder="По желанию"></label>'+
       '<p class="small muted">'+(admin()?'Согласуйте новый час с учеником. При переносе укажите ссылку на встречу заново.':
       'Разовый перенос в резерв той же недели с тем же преподавателем действует сразу. Остальные изменения вступят в силу после согласования.')+'</p>'+
       '<p class="hs-error" aria-live="polite" hidden></p><button type="submit" class="btn primary">'+(admin()?'Сохранить':'Отправить запрос')+'</button></form>');
    const form=box.querySelector('form'), el=form.elements, choices=form.querySelector('.hs-options'), summary=form.querySelector('[data-hs-summary]');
    const error=form.querySelector('.hs-error');
    function refresh() {
      error.hidden=true;
      const date=el.date.value, hour=Number(el.hour.value);
      if(!H.validDate(date))return;
      const t=el.topic?topic(l,el.topic.value):selected;
      const spare=options.find(q=>q.date===date&&q.hour===hour);
      const grade=extending?(spare?'Используем 1 ч резерва.':date>p.end?'Продление до '+e(U.fmt(date))+' · дополнительно 1 ч.':'Дополнительно 1 ч в пределах срока.'):'';
      const busy=l.lessons.some(x=>x!==lesson&&!x.reserve&&x.date===date&&x.hour===hour);
      const available=U.s.teachers.filter(tutor=>H.lessonEligible(tutor,p,t)&&tutor.slots.includes(H.slotKey(date,hour))&&
        !external.some(b=>!b.reserve&&b.teacherId===tutor.id&&b.date===date&&b.hour===hour));
      if(admin()) {
        const keep=el.teacher.value||lesson?.teacherId||l.leadTeacher;
        el.teacher.innerHTML='<option value="">Подобрать автоматически</option>'+available.map(tutor=>'<option value="'+e(tutor.id)+'" '+(tutor.id===keep?'selected':'')+'>'+e(tutor.name)+'</option>').join('');
      }
      summary.innerHTML=grade+' '+(busy?'У ученика уже есть занятие в это время.':date<=p.end&&H.lessonBlocked(p,date)?'На этот день запланирован перерыв.':admin()&&!available.length?'Нет преподавателя на этот час.':'');
      const which=lesson && lesson.date>=start?lesson.date:start;
      let suggestions=admin()?H.lessonOptions(p,t,U.s.teachers,external,l.lessons,which,lesson?.hour||17,28)
        .filter(x=>x.date<=p.end&&(extending||!lesson||x.date!==lesson.date||x.hour!==lesson.hour)):[];
      if(extending&&admin()) {
        const later=H.date(p.end,1)>day?H.date(p.end,1):day;
        const next=H.lessonOptions(p,t,U.s.teachers,external,l.lessons,later,17,28);
        suggestions=[...suggestions.filter(x=>x.reserve).slice(0,3),...next.slice(0,2),...suggestions];
      }
      if(!admin())suggestions=options.slice(0,5);
      const unique=suggestions.filter((x,i)=>suggestions.findIndex(y=>y.date===x.date&&y.hour===x.hour)===i).slice(0,5);
      choices.innerHTML=unique.length?'<span class="small muted">'+(admin()?'Свободные часы':'Резервные часы')+'</span><div class="row">'+unique.map((q,i)=>
        '<button type="button" class="btn sm" data-hs-pick="'+i+'">'+e(fullWhen(q.date,q.hour))+(q.reserve?' · резерв':q.date>p.end?' · продление':'')+(q.name?' · '+e(q.name):'')+'</button>').join('')+'</div>':'';
      choices.querySelectorAll('[data-hs-pick]').forEach(button=>button.onclick=()=>{
        const selected=unique[+button.dataset.hsPick];
        el.date.value=selected.date;el.hour.value=selected.hour;refresh();
        if(admin()) el.teacher.value=selected.teacherId;
      });
    }
    refresh();
    for(const field of [el.date,el.hour,el.topic]) if(field) field.onchange=refresh;
    form.onsubmit=async ev=>{
      ev.preventDefault();
      const action={type:'schedule.request',leadId:l.id,kind:extending?'extension':el.kind.value,date:el.date.value,hour:+el.hour.value,
        topicId:el.topic?.value||selected.id,lessonId:lesson?.id||'',checkId:check?.id||'',teacherId:el.teacher?.value||'',reason:el.reason.value};
      const send=form.querySelector('[type="submit"]');
      send.disabled=true;
      try{
        await U.send(action,{render:false});
        const approved=U.lead(l.id).requests.at(-1)?.status==='approved';
        if(approved) anchor=monday(action.date);
        U.close(); U.render(); U.toast(approved?'Расписание обновлено':'Запрос отправлен администратору');
      }catch(err){
        error.hidden=false; error.textContent=err.message;send.disabled=false;
      }
    };
  }
  document.addEventListener('change',ev=>{
    const d=ev.target.dataset;
    if(!d)return;
    if(d.hsLead!==undefined)U.go('schedule',ev.target.value);
    if(d.hsDate!==undefined&&H.validDate(ev.target.value)){anchor=monday(ev.target.value);U.render();}
    if(d.hsReserve!==undefined){compactReserve=ev.target.checked;U.render();}
  });
  document.addEventListener('click',async ev=>{
    const control=ev.target.closest('[data-hs]');
    if(!control)return;
    hideTip();
    const {hs:act,hsl:id,hsx:xid}=control.dataset;
    if(act==='prev'||act==='next'||act==='today'||act==='nearest') {
      anchor=act==='today'?monday(H.today()):act==='nearest'?monday(id):H.date(anchor,act==='prev'?-7:7);
      U.render();return;
    }
    if(act==='agenda'||act==='week'){mode=act;U.render();return;}
    const l=U.lead(id);
    if(!l) return;
    const x=l.lessons.find(q=>q.id===xid);
    if(act==='lead')return leadDialog(l);
    if(act==='lesson'&&x)return lessonDialog(l,x);
    if(act==='meeting'&&x)return U.meeting(l.id,x.id);
    if(act==='move'&&x)return changeDialog(l,x);
    if(act==='reserve'&&x)return changeDialog(l,null,x);
    if(act==='expand')return addTopicDialog(l,x);
    if(act==='repeat')return changeDialog(l,null,null,l.checks.find(c=>c.id===xid));
    const action=['consent','decline-topic'].includes(act)?{type:'schedule.consent',requestId:xid,approve:act==='consent'}:act==='assign'?{type:'schedule.lead',teacherId:xid}:act==='auto'?{type:'schedule.auto'}:
      {type:'schedule.decide',requestId:xid,approve:act==='accept'};
    try{await U.send({...action,leadId:l.id});U.close();U.toast(['reject','decline-topic'].includes(act)?'Сохранили прежнее расписание':act==='consent'?'Запрос передан администратору':'Расписание обновлено');}catch{}
  });
})();
