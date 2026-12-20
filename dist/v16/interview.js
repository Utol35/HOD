;(() => {
  'use strict';
  const esc=x=>U.esc(String(x??'')), icon=(n,s)=>U.icon(n,s);
  const priorities=['Первый проект','Новая профессия','Для работы','К экзамену','Пока ищем цель'];
  const curves={flat:'Равномерно',up:'По нарастающей',down:'Со снижением',wave:'Волнами',adapt:'Плавный старт',exam:'Отдых перед экзаменом',manual:'Вручную по неделям'};
  const days=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
  let d, queue=Promise.resolve(), moving;
  const lead=()=>U.lead(d.id);
  const program=()=>U.programs().find(p=>p.id===d.programId);
  const topicMap=()=>new Map(U.programs().flatMap(p=>p.topics.map(t=>[t.id,t])));
  const sum=(items,key='hours')=>items.reduce((n,t)=>n+t[key],0);
  const input=(field,label,value,type='text',attr='')=>`<label>${label}<input type="${type}" data-iv-field="${field}" value="${esc(value)}" ${attr}></label>`;
  const disabled=off=>off?' disabled':'';
  const button=(id,label,value='',cls='btn',off=false)=>`<button type="button" class="${cls}" data-iv="${id}" data-v="${esc(value)}"${disabled(off)}>${label}</button>`;
  const credit=(topic,l=lead())=>(l.skills||[]).find(k=>k.checkId && (k.topicId===topic.id||k.skill===topic.skill)&&k.until>=H.today());
  const period=plan=>Math.ceil(((Date.parse(plan.end)-Date.parse(plan.start))/86400000+1)/7);
  function session(l,writable) {
    const p=l.plan ? structuredClone(l.plan) : null;
    if (p) p.credited ??= [];
    const preferred=U.programs().find(x=>x.id===l.programId);
    return {writable,id:l.id,user:U.user.id,org:U.s.org.id,goal:l.goal||(writable?preferred?.goal:'')||'',interests:l.interests||'',parents:l.parents||'',child:l.child||!!l.parents,
      priority:l.priority||priorities[0],programId:l.programId||p?.programId||'',step:p ? l.step??2 : 0,plan:p,
      mode:'slots',calculated:!!l.calculated || l.step===2,full:!!p&&[...p.slots,...p.reserve].some(k=>+k.split('-')[1]<8||+k.split('-')[1]>21),saved:true,seq:0,chat:'',targets:{}};
  }
  function setProgram(id) {
    if (id===d.programId && d.plan && program()?.version===d.plan.version) return;
    const old=program();
    d.programId=id;
    const p=program();
    d.plan=null;
    if (d.goal===old?.goal || !d.goal.trim()) d.goal=p?.goal||'';
    d.calculated=false;
    d.targets={};
  }
  function newPlan() {
    const p=program();
    const core=p.topics.filter(t=>!t.extra);
    const credited=core.filter(t=>credit(t)).map(t=>t.id);
    const topics=core.filter(t=>!credited.includes(t.id)).map(t=>({...t,requires:t.requires.filter(r=>!credited.includes(r))}));
    const weekly=p.weekly||8;
    const weeks=Math.max(1,Math.ceil(sum(topics)/weekly),Math.ceil(sum(topics,'live')/4))+(d.priority==='К экзамену'?1:0);
    return {programId:p.id,name:p.name,version:p.version,topics,credited,start:H.date(H.today(),1),end:H.date(H.today(),7*weeks),
      weekly,curve:d.priority==='К экзамену'?'exam':'flat',manual:[],breaks:[],
      slots:[],reserve:[],preferred:''};
  }

  // Serialize saves so a slow chat reply cannot overwrite a newer calendar.
  function enqueue(action) {
    const owner=d;
    queue=queue.catch(()=>{}).then(()=>{
      if (U.user.id!==owner.user || U.s.org.id!==owner.org) throw Error('Роль или организация изменилась');
      return U.send(action,{render:false});
    });
    return queue;
  }
  function savedText() {
    const node=document.querySelector('.iv-save');
    if (node) node.textContent=d.error?'Проверьте данные':d.saved?'Сохранено':'Сохранение…';
  }
  async function save(type) {
    const m=d;
    clearTimeout(m.timer);
    const {id,goal,interests,parents,child,priority,programId,plan,step,calculated}=m;
    const payload={resolveTiming:!!m.resolveTiming,type:type||(plan?'plan':'goal'),leadId:id,goal,interests,parents,child,priority,programId,step,calculated,
      plan:!plan?null:{...plan,topics:plan.topics.map(({id,hours,extra,description})=>({id,hours,extra,description}))}};
    const seq=++m.seq;
    m.saved=false; m.error=false;
    try {
      await enqueue(structuredClone(payload));
      if (m.seq===seq) {m.saved=true; m.resolveTiming=false;}
      return true;
    } catch {
      if (m.seq===seq) m.error=true;
      return false;
    } finally { if (d===m) savedText(); }
  }
  function changed() {
    d.saved=false; d.error=false; d.seq++; savedText();
    clearTimeout(d.timer);
    const m=d;
    d.timer=setTimeout(()=>{ if (m===d && !m.busy) save(); },480);
  }
  function transcript(l) {
    const rows=l.messages?.length?l.messages:[{role:'system',text:'Чего вы хотите добиться? Представьте, что обучение уже закончено. Что теперь получается сделать самостоятельно?'}];
    return rows.map(m=>`<div class="iv-bubble ${m.role==='admin'?'mine':''}">
      <strong>${m.role==='admin'?'Администратор':icon('sparkles',15)+' ХОД'}</strong><p>${esc(m.text)}</p></div>`).join('');
  }
  function hintFor(l) {
    return d.writable && !d.resolveTiming && l.timingHint?.version===17 ? l.timingHint : null;
  }
  function hoursLine(keys) {
    return [...keys].sort((a,b)=>a.localeCompare(b,'en',{numeric:true})).map(k=>{
      const [day,hour]=k.split('-');
      return days[day]+' '+hour.padStart(2,'0')+':00';
    }).join(' · ')||'нет';
  }
  function hintCount(h) {
    return h ? h.slots.length+h.reserve.length+Number(!!h.weekly)+Number(!!h.clearReserve) : 0;
  }
  function combine(p,h,merge) {
    const reset=!merge && (h.slots.length||h.reserve.length);
    const slots=reset?[]:p.slots.filter(k=>!h.reserve.includes(k));
    const reserve=reset||h.clearReserve?[]:p.reserve.filter(k=>!h.slots.includes(k));
    return {slots:[...new Set([...slots,...h.slots])],reserve:[...new Set([...reserve,...h.reserve])],weekly:h.weekly||p.weekly};
  }
  function proposal(p,h) {
    const replacing=(h.slots.length||h.reserve.length)&&(p.slots.length||p.reserve.length);
    const next=combine(p,h,false);
    const show=(label,obj)=>`<div><b>${label}</b><br>Основные · ${hoursLine(obj.slots)}<br>Резерв · ${hoursLine(obj.reserve)}</div>`;
    const buttons=h.question?'':replacing?
      button('useTimes','Дополнить','merge','btn primary sm')+button('useTimes','Заменить окна','replace','btn sm'):
      button('useTimes','Применить к плану','','btn primary sm');
    return `<div class="iv-proposal">
      ${h.question?`<b>Уточните время в чате</b>`:replacing?
        show('Сейчас',p)+show('При дополнении',combine(p,h,true))+show('При замене',next):show('Предложение · МСК',next)}
      ${h.weekly?'<b>Нагрузка · '+(p.curve==='manual'?'вместо ручного плана ':p.weekly!==h.weekly?p.weekly+' → ':'')+h.weekly+' ч в неделю</b>':''}
      <div class="row">${buttons}${button('dismissTimes','Отклонить','','btn sm')}</div>
    </div>`;
  }
  // Interactive controls are also offered within the shared conversation.
  function chatWidget(l) {
    if (!d.writable) return '';
    const p=d.plan;
    if (d.step===0) {
      const last=l.messages?.filter(m=>m.role==='admin').at(-1)?.text;
      const choice=U.programs().find(x=>x.id===l.suggestion);
      return '<div class="iv-tools">'+
        (choice && d.programId!==choice.id?button('choose',icon('sparkles',15)+' '+esc(choice.name),choice.id,'btn sm'):'')+
        (last&&hintFor(l)?'<small>Условия сохранены для шага «Расписание»</small>':last?button('asGoal','Записать как цель','','btn sm'):button('prompt','Начинаем с нуля','Начинаем с нуля, пока ищем цель.','btn sm')+
          button('prompt','Есть опыт','Уже есть опыт. Хочется научиться ','btn sm'))+'</div>';
    }
    if (d.step===1) return '<div class="iv-tools">'+button('catalog',icon('plus',15)+' В основные',0,'btn sm')+
      button('catalog',icon('plus',15)+' В дополнительные',1,'btn sm')+'</div>';
    const hint=hintFor(l);
    if (hint) return proposal(p,hint);
    return '<div class="iv-tools"><small>Для подбора времени напишите, например, «Вт и чт в 18, 6 ч в неделю».</small></div>';
  }
  function scrollChat() {
    const box=document.querySelector('.iv-thread');
    if (box) box.scrollTop=box.scrollHeight;
  }
  function restoreScroll() {
    if (d.returnY!=null) globalThis.scrollTo?.(0,d.returnY);
    d.returnY=null;
  }
  function chat(l) {
    const hint=hintFor(l);
    return `<aside class="glass iv-chat ${d.chatOpen?'expanded':''}">
      <button class="iv-toggle" type="button" data-iv="toggleChat" aria-expanded="${!!d.chatOpen}"><b>${icon('sparkles',16)} Общий чат</b>
        <span>${d.chatOpen?'Свернуть':hint?.question?'Уточните время':hint?'Правки · '+hintCount(hint):'Открыть'} ${icon('chevron',15)}</span></button>
      <div class="between"><h3>Общий чат</h3><span class="muted small">${icon('eye',16)} Для всех</span></div>
      <div class="iv-thread" aria-live="polite">${transcript(l)}${chatWidget(l)}</div>
      ${d.writable?`<form class="iv-compose"><textarea maxlength="1000" rows="2" aria-label="Ответ ученика" placeholder="Запишите ответ…">${esc(d.chat)}</textarea>
      <button class="btn primary" aria-label="Отправить ответ">${icon('send')}</button></form>
      <div class="iv-notes"><small>${icon('shield',15)} Только вам</small>
        ${['Спросите, где пригодится навык. Отделите интерес ученика от ожиданий семьи.','Проверьте порядок тем и обсудите изменения трудоёмкости.','Сперва согласуйте доступное время ученика, затем подберите преподавателя.'][d.step]}</div>`:
        '<p class="muted small">Ответы записывает администратор.</p>'}
    </aside>`;
  }
  function goalForm() {
    const programs=U.programs().slice().sort((a,b)=>a.name.localeCompare(b.name,'ru'));
    const p=program();
    const suggestion=programs.find(x=>x.id===lead().suggestion);
    return `<div class="iv-section">
      ${d.stale?'<p class="iv-warn">В библиотеке обновилась программа. Проверьте актуальную версию перед пересборкой тем.</p>':''}
      <div class="between"><h2>Что хотим получить?</h2><span class="tag">Цель обучения</span></div>
      <div class="iv-choice">${priorities.map(x=>button('priority',x,x,d.priority===x?'selected':'')).join('')}</div>
      <label>Интересы ученика<input data-iv-field="interests" maxlength="600" placeholder="Увлечения, любимые задачи, опыт" value="${esc(d.interests)}"></label>
      <label class="iv-check"><input type="checkbox" data-iv-field="child"${d.child?' checked':''}> Учится ребёнок</label>
      ${d.child?input('parents','Ожидания родителей',d.parents,'text','maxlength="600" placeholder="Что для семьи будет результатом?"'):''}
      ${suggestion&&suggestion.id!==p?.id?`<div class="iv-advice between"><span>${icon('sparkles')} По ответам подходит «${esc(suggestion.name)}»</span>${button('choose','Рассмотреть',suggestion.id,'btn sm')}</div>`:''}
      <label>Направление<select data-iv-field="program"><option value="">Выберите программу</option>
        ${programs.map(x=>`<option value="${esc(x.id)}"${x.id===d.programId?' selected':''}>${esc(x.name)}${x.id==='data'?' · SQL и аналитика':''}</option>`).join('')}</select></label>
      ${p?`<div class="iv-advice stack"><div class="between"><strong>${esc(p.name)}</strong><span class="tag">${sum(p.topics.filter(t=>!t.extra))} ч · от ${Math.ceil(sum(p.topics.filter(t=>!t.extra))/p.weekly)} нед.</span></div>
        <p>${esc(p.goal)}</p><div class="muted small">Итоговая работа · ${esc(p.final)}</div>${d.goal!==p.goal?button('sample','Взять цель из программы','','btn sm'):''}</div>`:
        '<p class="small muted">Если направление пока неясно, обсудите в чате конкретные задачи, которые интересны ученику.</p>'}
      <label>Личная цель<textarea maxlength="1200" rows="3" data-iv-field="goal" placeholder="Что ученик сможет показать к концу обучения?">${esc(d.goal)}</textarea></label>
    </div>`;
  }

  function blocks(extra) {
    const topics=d.plan.topics.filter(t=>!!t.extra===extra);
    const rows=topics.map(t=>`<div class="iv-topic" data-iv-topic="${esc(t.id)}"${d.writable?' draggable="true"':''}>
      ${d.writable?icon('grip'):''}
      <button type="button" data-iv="topic" data-v="${esc(t.id)}"><span><b>${esc(t.name)}</b><small>${esc(t.level||t.skill)} · с преподавателем ${t.live} ч</small></span>
      <span>${t.hours} ч</span>${icon('chevron',16)}</button></div>`).join('');
    return `<div class="iv-block" data-iv-block="${extra?1:0}">
      <div class="between"><h3>${extra?'Дополнительные':'Обязательные'} <span class="muted">${sum(topics)} ч</span></h3>
      ${d.writable?button('catalog',icon('plus',16)+' Добавить',extra?1:0,'btn sm'):''}</div>
      ${rows || '<div class="iv-drop">Добавьте тему или перетащите её сюда</div>'}</div>`;
  }
  function splitHours() {
    const groups=[false,true].map((extra,i)=>{
      const topics=d.plan.topics.filter(t=>!!t.extra===extra), hours=sum(topics);
      return {topics,hours,label:i?'Дополнительно':'Обязательно',target:Number(d.targets[i]??hours)};
    });
    return groups;
  }
  function dependencyWarning() {
    const seen=new Set(d.plan.credited);
    const map=topicMap();
    for (const t of d.plan.topics) {
      const r=t.requires.find(id=>!seen.has(id));
      if (r) return 'Перед «'+t.name+'» добавьте или переместите «'+(map.get(r)?.name||r)+'».';
      seen.add(t.id);
    }
    if (!d.plan.topics.some(t=>!t.extra)) return 'Добавьте обязательную тему.';
    return '';
  }
  function repairOrder(commit) {
    const map=topicMap(), existing=new Map(d.plan.topics.map(t=>[t.id,t]));
    const seen=new Set(d.plan.credited), ordered=[], added=[], promoted=[];
    function visit(id,extra) {
      if (seen.has(id)) return;
      seen.add(id);
      const t=existing.get(id)||map.get(id);
      if (!t) return;
      t.requires.forEach(key=>visit(key,extra));
      if (!existing.has(id)) added.push(t.name);
      else if(t.extra && !extra) promoted.push(t.name);
      ordered.push({...t,extra});
    }
    d.plan.topics.forEach(t=>visit(t.id,!!t.extra));
    if (ordered.length>100) return U.toast('Разделите программу на несколько маршрутов, до 100 тем каждый');
    if (!commit) return U.modal('Согласовать порядок тем',`<div class="stack">
      <p>У каждого навыка сначала пройдём необходимые для него темы.</p>
      ${added.length?'<div>Потребуется добавить · '+esc(added.join(', '))+'</div>':''}
      ${promoted.length?'<div>Перенесём в обязательные · '+esc(promoted.join(', '))+'</div>':''}
      <p>Объём программы · ${sum(ordered)} ч</p>${button('repairApply','Применить порядок','','btn primary')}</div>`);
    U.close();
    d.plan.topics=ordered;
    normalize();
  }
  function matchesTargets() {
    return !!d.plan && !dependencyWarning() && splitHours().every(g=>g.hours===g.target);
  }
  function calculator() {
    const g=splitHours(), p=d.plan, issue=dependencyWarning();
    const difference=sum(g,'target')-sum(g);
    return `<section class="iv-calc stack"><h3>${icon('clock')} Объём, ч</h3>
      <div class="iv-count">
        <span></span><small>Темы</small><small>План</small>
        <b>Всего</b><b>${sum(g)}</b><b id="iv-total">${sum(g,'target')}</b>
        ${g.map((x,i)=>`<span>${x.label}</span><b>${x.hours}</b><input type="number" data-iv-field="target${i}" min="${x.topics.length}" max="${x.topics.length*500}" aria-label="План часов · ${x.label}" value="${x.target}"${disabled(!x.topics.length)}>`).join('')}
      </div>
      <div class="iv-balance small muted" aria-live="polite">${difference?'Изменение на '+difference+' ч':'С преподавателем '+sum(p.topics,'live')+' ч · самостоятельно '+(sum(p.topics)-sum(p.topics,'live'))+' ч'}</div>
      <details class="iv-holiday"><summary>Виды работы</summary><div class="iv-facts">
        ${H.workTypes.map((name,i)=>'<span>'+esc(name)+'</span><b>'+p.topics.reduce((n,t)=>n+t.parts[i],0)+' ч</b>').join('')}
      </div></details>
      ${d.writable?button('recalc',icon('refresh',16)+' Пересчитать','','btn'+(d.calculated?'':' primary'),!!issue||d.calculated):''}
      ${issue?`<div class="iv-warn stack"><p>${esc(issue)}</p>${p.topics.some(t=>!t.extra) && d.writable?button('repair','Проверить порядок','','btn sm'):''}</div>`:'<small class="iv-target-status">'+(d.calculated?'Часы совпадают. Можно выбирать расписание.':'Пересчитайте изменённые часы.')+'</small>'}
      </section>`;
  }
  function topicsForm() {
    const map=topicMap();
    const expiring=d.plan.topics.filter(t=>lead().skills?.some(k=>k.skill===t.skill && k.until<H.today()));
    return `<div class="iv-section">
      <div class="between"><h2>${esc(d.plan.name)}</h2><span class="tag">Темы программы</span></div>
      <p class="muted small">${esc(d.goal)}</p>
      ${d.plan.credited.length?`<div class="iv-advice">Учтены подтверждённые навыки. Часы повторно не включены.
        ${d.plan.credited.map(id=>`<div class="between"><strong>${esc(map.get(id)?.name)}</strong>${button('restore','Пройти снова',id,'btn sm')}</div>`).join('')}</div>`:''}
      ${expiring.length?`<p class="iv-warn">Требуется повторная проверка · ${esc(expiring.map(t=>t.name).join(', '))}</p>`:''}
      <div class="iv-columns"><div class="stack">${blocks(false)}${blocks(true)}</div>${calculator()}</div>
    </div>`;
  }
  function catalog(extra) {
    const items=U.programs().flatMap(p=>p.topics.map(t=>({p,t}))).sort((a,b)=>a.p.field.localeCompare(b.p.field,'ru') || a.t.name.localeCompare(b.t.name,'ru'));
    const parts=new Set([...d.plan.topics.map(t=>t.id),...d.plan.credited]);
    const box=U.modal(extra?'Дополнительные темы':'Обязательные темы',`<div class="stack">
      <input aria-label="Поиск тем" placeholder="Поиск по темам и направлениям" type="search">
      <div class="iv-results"></div></div>`,true);
    const search=box.querySelector('input'), list=box.querySelector('.iv-results');
    const update=()=>{
      let current='';
      list.innerHTML=items.filter(({p,t})=>[p.name,p.field,t.name,t.description,t.skill].join(' ').toLowerCase().includes(search.value.trim().toLowerCase())).map(({p,t})=>{
        const heading=current===p.field?'':'<h3>'+esc(p.field)+'</h3>';
        current=p.field;
        return heading+`<button type="button" data-iv="add" data-extra="${+extra}" data-v="${esc(t.id)}"${disabled(parts.has(t.id))}>
          <span><b>${esc(t.name)}</b><small>${esc(p.name)} · ${t.hours} ч</small></span>
          ${parts.has(t.id)?icon('check'):icon('plus')}</button>`;
      }).join('')||'<div class="empty">Нет подходящих тем</div>';
    };
    search.oninput=update;
    update(); search.focus();
  }
  function topicEditor(id) {
    const t=d.plan.topics.find(t=>t.id===id), map=topicMap();
    const parts=['Занятия','Теория','Домашняя работа','Практика','Проект','Проверка','Повторение'];
    U.modal(t.name,`<div class="stack iv-editor">
      <label>Содержание<textarea rows="4" maxlength="1800" id="iv-desc">${esc(t.description)}</textarea></label>
      <div class="iv-advice"><b>Ожидаемый результат</b><p>${esc(t.result)}</p></div>
      <p class="small"><b>Проверка</b> · ${esc(t.task)}<br><b>Критерии</b> · ${esc(t.criteria)}</p>
      ${t.requires.length?'<small>Предыдущие темы · '+esc(t.requires.map(r=>map.get(r)?.name).join(', '))+'</small>':''}
      <div class="grid2"><label>Объём, ч<input id="iv-hours" type="number" min="1" max="500" value="${t.hours}"></label>
      <label>Раздел<select id="iv-extra"><option value="0">Обязательные</option><option value="1"${t.extra?' selected':''}>Дополнительные</option></select></label></div>
      <label>Позиция в разделе<input id="iv-position" type="number" min="1" max="${d.plan.topics.length+1}" value="${d.plan.topics.filter(x=>!!x.extra===!!t.extra).findIndex(x=>x.id===id)+1}"></label>
      <small class="muted" id="iv-parts">${t.parts.map((h,i)=>h?parts[i]+' '+h+' ч':'').filter(Boolean).join(' · ')}</small>
      <div class="between">${button('remove',icon('trash',16)+' Удалить',id,'btn danger')}${button('update','Сохранить',id,'btn primary')}</div></div>`);
    document.getElementById('iv-extra').onchange=e=>{
      const extra=e.target.value==='1';
      document.getElementById('iv-position').value=d.plan.topics.filter(x=>!!x.extra===extra && x.id!==id).length+1;
    };
    document.getElementById('iv-hours').oninput=e=>{
      if (e.target.validity.valid && +e.target.value>0)
        document.getElementById('iv-parts').textContent=H.resize(map.get(id),+e.target.value).parts.map((h,i)=>h?parts[i]+' '+h+' ч':'').filter(Boolean).join(' · ');
    };
  }

  function picker(p) {
    const from=d.full?0:8, until=d.full?24:22;
    const hidden=[...p.slots,...p.reserve].filter(k=>+k.split('-')[1]<from||+k.split('-')[1]>=until).length;
    const grid=Array.from({length:until-from},(_,i)=>{
      const hour=i+from, time=String(hour).padStart(2,'0')+':00';
      return '<small>'+time+'</small>'+days.map((day,j)=>{
        const k=j+'-'+hour, cls=p.slots.includes(k)?'main':p.reserve.includes(k)?'reserve':'';
        const label=day+' '+time+(cls==='main'?' · основное':cls?' · резерв':'');
        return `<button type="button" data-iv="slot" data-v="${k}" class="${cls}" aria-pressed="${!!cls}" aria-label="${label}" title="${label}">${cls==='main'?icon('check',15):cls?icon('clock',14):''}</button>`;
      }).join('');
    }).join('');
    return `<div class="iv-block">
      <div class="between"><h3>Часы с преподавателем</h3><small class="muted">МСК · по 60 минут</small></div>
      <div class="between"><div class="iv-choice">
        ${button('mode','Основное · '+p.slots.length,'slots',d.mode==='slots'?'selected':'')}
        ${button('mode','Резерв · '+p.reserve.length,'reserve',d.mode==='reserve'?'selected yellow':'')}
      </div>${d.writable?button('clear',d.mode==='slots'?'Снять основные':'Снять резерв','','iv-link'):''}</div>
      <div class="iv-clock"><span></span>${days.map(x=>'<b>'+x+'</b>').join('')}${grid}</div>
      <div class="between">${button('expand',d.full?'Только день':'Все 24 часа'+(hidden?' · ещё '+hidden+' сл.':''),'','iv-link')}
      <small class="muted">Повтор каждую неделю</small></div>
    </div>`;
  }
  function loadControls(p) {
    return `<div class="iv-load">
      ${input('start','Начало',p.start,'date','min="'+H.today()+'"')}${input('end','Завершение',p.end,'date','min="'+p.start+'" max="'+H.date(p.start,729)+'"')}
      ${input('weekly','Часов в неделю',p.weekly,'number','min="1" max="84"'+disabled(p.curve==='manual'))}
      <label>Нагрузка<select data-iv-field="curve">${Object.entries(curves).map(([id,label])=>'<option value="'+id+'"'+(id===p.curve?' selected':'')+'>'+label+'</option>').join('')}</select></label>
    </div>
    ${p.curve==='exam'?'<div class="tag">7 дней отдыха перед экзаменом</div>':''}
    ${p.curve==='manual'?'<div class="iv-manual">'+Array.from({length:period(p)},(_,i)=>input('manual'+i,U.fmt(H.date(p.start,i*7)),p.manual[i]??p.weekly,'number','min="0" max="84"')).join('')+'</div>':''}
    <details class="iv-holiday"${d.calendar?' open':''}><summary>Каникулы и исключения · ${p.breaks.length} дн.</summary>
      <div class="row">${input('offFrom','Первый день',d.offFrom||p.start,'date','min="'+p.start+'" max="'+p.end+'"')}
        ${input('offTo','Последний день',d.offTo||d.offFrom||p.start,'date','min="'+p.start+'" max="'+p.end+'"')}
        ${button('break','Исключить','','btn sm')}${p.breaks.length?button('unbreak','Вернуть все дни','','btn sm'):''}</div>
      <div class="iv-off">${p.breaks.map(day=>button('include',U.fmt(day)+' '+icon('x',12),day,'tag')).join('')}</div>
    </details>`;
  }
  function schedule(p,preview=false) {
    const l=lead(), teachers=U.s.teachers||[];
    if (!d.writable && l.weeks?.length) return {weeks:l.weeks,lessons:l.lessons,leadTeacher:l.leadTeacher,issues:[],alternatives:[],deficit:l.lessons.filter(x=>!x.reserve&&!x.teacherId).length,missing:0};
    const bookings=U.s.leads.filter(x=>x.id!==l.id&&x.status!=='lost').flatMap(x=>x.lessons||[]);
    const result=H.schedule(p,d.writable?teachers:[],bookings,l.id);
    if(preview && d.writable) d.choices=H.scheduleChoices(p,result,teachers,bookings,l.id);
    return result;
  }
  function variations(p) {
    if(!d.writable || !d.choices?.length) return '';
    return `<div class="hs-choices">
      <h3>Как уложиться в план</h3>
      ${d.choices.map((q,i)=>{
        const title=q.kind==='end'?'Продлить до '+U.fmt(q.end):'Сохранить срок';
        const rhythm=p.curve==='manual'?'вручную':p.curve==='flat'?'по '+q.weekly+' ч':'до '+q.peak+' ч';
        const issue=q.leadConflict?'Согласуйте другого ведущего':q.deficit?'Нет преподавателя на '+q.deficit+' ч':'';
        return button('choice',`<span>${esc(title)} ${icon('chevron',15)}</span>
          <strong>${q.weeks} нед. · ${rhythm}</strong>
          <small>${q.live} ч занятий · ${q.self} ч самостоятельно · ${q.reserve} ч резерва</small>
          ${issue?`<small class="hs-conflict">${issue}</small>`:''}`,i,'hs-choice');
      }).join('')}
      <small class="muted">Выберите вариант для пересчёта. Дни и время сохранятся.</small>
    </div>`;
  }
  function summary(p,r) {
    const count=sum(p.topics), live=sum(p.topics,'live'), spare=sum(r.weeks,'reserve');
    const assigned=r.lessons.filter(x=>!x.reserve && x.teacherId);
    const staff=U.s.teachers||[];
    const team=staff.filter(t=>assigned.some(x=>x.teacherId===t.id));
    const teachers=staff.filter(t=>p.topics.some(topic=>t.programs?.includes(topic.programId)));
    const deficit=d.writable && r.deficit && !r.missing;
    const planned=sum(r.weeks);
    const status=r.fit?.shortfall?'Лимит превышен':!p.slots.length?'Нужны часы':r.missing?'Осталось '+r.missing+' ч':r.issues.length?'Проверьте план':deficit?'Нужен преподаватель':'Всё в плане';
    return `<div class="iv-side stack">
      <div class="iv-advice stack"><div class="between"><h3>Баланс часов</h3><span class="tag ${r.missing||r.issues.length||deficit?'amber':'green'}">${status}</span></div>
        <div class="iv-summary"><b>${planned} из ${count} ч</b><span class="muted small">${r.weeks.length} нед.</span></div>
        <div class="iv-meter"><i style="width:${100*sum(r.weeks,'live')/(count||1)}%"></i><i style="width:${100*sum(r.weeks,'self')/(count||1)}%"></i></div>
        <div class="iv-facts">
          <span>С преподавателем</span><b>${sum(r.weeks,'live')} / ${live} ч</b>
          <span>Самостоятельно</span><b>${sum(r.weeks,'self')} / ${count-live} ч</b>
          <span>Резерв сверх плана</span><b>+${spare} ч</b>
        </div>
        <small class="muted">Самостоятельные задания выполняются до конца недели.</small></div>
      ${r.issues.length?`<div class="iv-warn stack">
        ${r.issues.map(x=>'<b>'+esc(x)+'</b>').join('')}
        ${d.writable && r.fit?.shortfall?`<span>При текущей нагрузке до ${U.fmt(p.end)} помещается ${r.fit.capacity} из ${count} ч.</span>`:''}
        ${d.writable && !d.choices?.length && !r.fit?.shortfall?r.alternatives.map(x=>'<span>'+esc(x)+'</span>').join(''):''}
        ${d.writable && r.fit?.shortfall && !d.choices?.length?'<span>'+(p.curve==='manual'?'Измените часы по неделям или срок.':'Измените срок или недельную нагрузку.')+'</span>':''}
        ${d.writable && r.fit?.shortfall && !p.slots.length?'<span>Для расчёта вариантов отметьте основные часы.</span>':''}
        ${d.writable && r.fit?.windowShortfall && !r.fit.shortfall && p.slots.length && d.choices?.length?`<span>Доступно ${r.fit.windows} из ${live} ч с преподавателем. Отметьте дополнительные часы или продлите срок.</span>`:''}
      </div>`:''}
      ${variations(p)}
      ${deficit?`<div class="iv-warn stack">
        <b>Нет преподавателя на ${r.deficit} ч</b>
        <span>Часы распределены. Согласуйте замену или другое время отдельно.</span>
        ${r.alternatives.map(x=>'<span>'+esc(x)+'</span>').join('')}
      </div>`:''}
      ${d.writable && p.slots.length && !r.missing?`<div class="iv-block">
        <label>Ведущий преподаватель<select data-iv-field="preferred"><option value="">Подобрать автоматически</option>
          ${teachers.map(t=>'<option value="'+esc(t.id)+'"'+(p.preferred===t.id?' selected':'')+'>'+esc(t.name)+'</option>').join('')}</select></label>
        ${p.preferred && r.leadTeacher!==p.preferred?'<span class="iv-warn">Выбранный преподаватель недоступен. Согласуйте замену.</span>':''}
        ${team.map(t=>`<div class="between small"><span>${esc(t.name)} ${t.id===r.leadTeacher?'<small class="tag green">Ведущий</small>':''}</span>
          <b>${assigned.filter(x=>x.teacherId===t.id).length} ч</b></div>`).join('')}
        ${!team.length?'<small class="muted">Проверьте состав команды и доступность преподавателей.</small>':''}
      </div>`:''}
    </div>`;
  }
  function timingForm() {
    const p=d.plan, r=schedule(p,true);
    if (d.writable && (p.start<H.today() || r.lessons.some(x=>x.date===H.today() && x.hour<=Number(H.time().slice(11,13)))))
      r.issues.push('Часть окон уже прошла. Выберите более поздний старт или исключите прошедшее время.');
    const bad=r.issues.length || r.missing || p.start<H.today() || (p.preferred && p.preferred!==r.leadTeacher);
    d.blocked=!!bad;
    const planned=sum(r.weeks), total=sum(p.topics);
    d.footerStatus=planned+' / '+total+' ч · резерв '+sum(r.weeks,'reserve')+' ч';
    d.reason=bad?(r.issues[0]||'Согласуйте другого ведущего.'):r.deficit?'Нет преподавателя на '+r.deficit+' ч':'';
    return `<div class="iv-section">
      <div class="between"><h2>Ритм занятий</h2><span class="tag">${esc(p.name)}</span></div>
      ${loadControls(p)}
      <p class="muted small">Отметьте все удобные часы. В план попадут только нужные для программы занятия. Резерв останется свободным для переноса или повторения.</p>
      <div class="iv-columns iv-layout">${picker(p)}${summary(p,r)}</div>
      ${r.weeks.length&&p.slots.length&&U.scheduleChart?U.scheduleChart(p,r):''}
      ${r.weeks.length&&p.slots.length?`<details class="iv-holiday"><summary>Проверить недели · ${r.weeks.length}</summary><div class="iv-weeks">
        <table><thead><tr><th>Неделя</th><th>Занятия</th><th>Самост.</th><th>Резерв</th><th>План / лимит</th><th>Свободно</th></tr></thead><tbody>
        ${r.weeks.map(w=>`<tr><td>${U.fmt(w.start)} — ${U.fmt(w.end)}</td><td>${w.live} ч</td><td>${w.self} ч</td><td>${w.reserve} ч</td><td>${w.hours} / ${w.capacity} ч</td><td>${w.capacity-w.hours} ч</td></tr>`).join('')}</tbody></table></div></details>`:''}
    </div>`;
  }
  function page() {
    const l=lead();
    if (d.step===1) d.calculated=matchesTargets();
    const screen=[goalForm,topicsForm,timingForm][d.step]();
    const pending=d.step===2 && hintFor(l);
    const status=d.step===2?d.footerStatus:d.step===1?sum(d.plan.topics)+' ч в программе':'';
    const reason=d.step===1&&!d.calculated?(dependencyWarning()||'Пересчитайте изменённые часы.'):pending?'Проверьте правки в чате.':d.step===2?d.reason:'';
    const label=['К программе','К расписанию','Завершить интервью'][d.step];
    return `<div class="iv-nav">${['Цель','Программа','Расписание'].map((name,i)=>
      button('step','<span>'+(i<d.step?icon('check',15):i+1)+'</span>'+name,i,i===d.step?'on':i<d.step?'past':'',
        !d.writable||i>d.step+1||(i>d.step&&d.step===1&&!d.calculated))).join('')}</div>
      <fieldset class="iv-fields"${disabled(!d.writable)}>${screen}</fieldset>
      ${d.writable?`<div class="between iv-next">
        ${d.step?button('step','Назад',d.step-1):'<span></span>'}
        <div class="iv-foot-status" aria-live="polite"><b>${esc(status)}</b><small>${esc(reason)}</small><small class="iv-save muted"></small></div>
        ${pending?button('openChat','К правкам','','btn primary'):button('step',label,d.step+1,'btn primary',d.step===1&&!d.calculated||d.step===2&&d.blocked)}
      </div>`:l.status==='offer'?'<p class="iv-advice">Предложение готово. Обсудите программу и расписание с администратором.</p>':'<p class="muted small">Изменения появятся на экране, когда администратор сохранит ответы.</p>'}`;
  }
  function repaint(withChat=false) {
    const body=document.querySelector('.iv-main');
    if (!body || U.page!=='interview') return;
    if (withChat || hintFor(lead())) {
      document.querySelector('.iv-chat').outerHTML=chat(lead());
      scrollChat();
    }
    body.innerHTML=page();
    savedText();
  }
  U.interview=l=>{
    if (!l) return '<div class="glass empty">Откройте интервью из карточки ученика.</div>';
    const writable=H.admin(U.user)&&l.status==='interview';
    if (d && d.id!==l.id && U.s.org.id===d.org && !d.saved && d.writable && d.user===U.user.id && !d.busy) save();
    if (!writable || d?.id!==l.id || d.org!==U.s.org.id || d.user!==U.user.id || d.writable!==writable || (d.saved&&!d.busy&&d.step!==l.step&&l.step!=null)) {
      if (d?.timer) clearTimeout(d.timer);
      const keepChat=d?.chatOpen&&d.id===l.id&&d.org===U.s.org.id&&d.user===U.user.id;
      d=session(l,writable);
      d.chatOpen=!!keepChat;
      const topics=topicMap();
      if (d.plan && writable && (program()?.version!==d.plan.version || d.plan.topics.some(t=>!topics.has(t.id)))) {
        d.plan=null;
        d.step=0;
        d.calculated=false;
        d.stale=true;
      }
    }
    requestAnimationFrame(()=>{scrollChat();savedText()});
    return `<div class="stack iv-root">
      <header class="glass between iv-head">
        <div class="row">${U.avatar(l.name,42)}<div><h3>${esc(l.name)}</h3><small class="muted">${writable?'Совместное интервью':'Просмотр встречи'}</small></div></div>
        <div class="row">
          ${l.meeting && /^https:\/\//i.test(l.meeting)?'<a class="btn sm" rel="noopener noreferrer" target="_blank" href="'+esc(l.meeting)+'">'+icon('video')+' Войти во встречу</a>':''}
          ${writable?button('meeting',icon('video')+(l.meeting?'Изменить':'Видеосвязь'),'','btn sm')+button('invite',icon('users')+' Пригласить','','btn sm'):''}
        </div>
      </header>
      <div class="iv-body"><div class="glass iv-main">${page()}</div>${chat(l)}</div>
    </div>`;
  };

  function normalize() {
    const p=d.plan, map=topicMap();
    p.topics=p.topics.map(t=>({...t,requires:(map.get(t.id)?.requires||t.requires).filter(r=>!p.credited.includes(r))}));
    p.topics.sort((a,b)=>Number(a.extra)-Number(b.extra));
    d.targets={};
    d.calculated=matchesTargets();
    changed(); repaint();
  }
  function addTopic(id,extra,repeat=false) {
    const p=d.plan, map=topicMap(), visited=new Set();
    let added=0;
    function visit(k) {
      if (visited.has(k)||p.credited.includes(k)||p.topics.some(t=>t.id===k)) return;
      visited.add(k);
      const t=map.get(k);
      if (!t) return;
      if (!(repeat && k===id) && k!==id && credit(t)) {
        p.credited.push(k);
        return;
      }
      t.requires.forEach(visit);
      p.topics.push({...t,extra});
      added++;
    }
    const before=p.topics.length, creditedBefore=[...p.credited];
    if (repeat) p.credited=p.credited.filter(r=>r!==id);
    visit(id);
    if (p.topics.length>100) {
      p.topics.length=before;
      p.credited=creditedBefore;
      U.toast('Здесь уже 100 тем. Остальные можно добавить в следующий маршрут.');
      return;
    }
    if (repeat) {
      const t=p.topics.pop(), i=p.topics.findIndex(x=>map.get(x.id)?.requires.includes(id));
      if (i>=0 && t) p.topics.splice(i,0,t); else if (t) p.topics.push(t);
    }
    if (added>1) U.toast('Добавлены предыдущие темы · '+(added-1));
    normalize();
  }
  function move(id,extra,before) {
    const topics=d.plan.topics;
    const i=topics.findIndex(t=>t.id===id);
    if (i<0 || id===before) return;
    const [t]=topics.splice(i,1);
    t.extra=extra;
    const j=topics.findIndex(x=>x.id===before);
    topics.splice(j<0?topics.length:j,0,t);
    normalize();
  }

  // Integer proportional distribution, with a lower bound of one hour per topic.
  function distribute(items,total) {
    const targets=items.map(t=>({t,h:1}));
    for(let left=total-items.length; left>0; left--) {
      let candidate=null, max=-Infinity;
      for (const it of targets) {
        const score=it.t.hours/(it.h+.5);
        if (it.h<500 && score>max) {max=score; candidate=it;}
      }
      if (!candidate) break;
      candidate.h++;
    }
    return targets;
  }
  function recalc(confirmed=false) {
    const g=splitHours(), map=topicMap(), p=d.plan;
    if (g.some(x=>!Number.isInteger(x.target)||x.target<x.topics.length||x.target>x.topics.length*500))
      return U.toast('Укажите целые часы. На тему нужно от 1 до 500 ч.');
    if (!confirmed && g.some(x=>x.target<x.hours)) {
      U.modal('Уточнить трудоёмкость',`<div class="stack"><p>Уменьшение часов требует согласования с учеником и преподавателем. Все темы и проверки останутся в программе.</p>
      ${g.map(x=>'<p>'+x.label+' · было '+x.hours+' ч, станет '+x.target+' ч</p>').join('')}
      ${button('confirm','Подтвердить новые часы','','btn primary')}</div>`);
      return;
    }
    if (confirmed) U.close();
    for(const group of g) {
      if (group.hours===group.target) continue;
      for(const {t,h} of distribute(group.topics,group.target)) {
        const {live,parts,hours}=H.resize(map.get(t.id),h);
        Object.assign(t,{live,parts,hours});
      }
    }
    const exam=p.curve==='exam'?1:0;
    const weeks=Math.ceil(sum(p.topics)/p.weekly)+exam;
    if (!d.datesTouched && weeks>period(p) && weeks<=104 && p.curve!=='manual') {
      p.end=H.date(p.start,7*weeks-1);
      U.toast('Для нового объёма предложен срок до '+U.fmt(p.end));
    }
    d.calculated=true;
    d.targets={};
    changed(); repaint();
  }
  function syncWeeks(p) {
    if (p.curve==='manual') p.manual=Array.from({length:period(p)},(_,i)=>p.manual[i]??p.weekly);
    p.breaks=p.breaks.filter(day=>day>=p.start && day<=p.end);
    d.offFrom=''; d.offTo='';
  }
  async function step(index,confirmed=false) {
    const m=d, before=d.step;
    if (m.busy || index===before) return;
    if (index>0 && (!program() || d.goal.trim().length<4)) return U.toast('Выберите программу и уточните цель');
    if (index>1 && (!d.calculated || dependencyWarning())) return U.toast('Проверьте состав программы и пересчитайте часы');
    if (index===1 && !d.plan) {d.plan=newPlan();d.stale=false;}
    if (index===3 && hintFor(lead())) return U.toast('Проверьте правки из чата');
    if (index===3 && !confirmed) {
      const p=d.plan, r=schedule(p);
      if (r.issues.length || r.missing) return U.toast(r.issues[0]||'Проверьте доступные часы');
      U.modal('Предложение для семьи',`<div class="stack">
        <h3>${esc(p.name)} · ${sum(p.topics)} ч</h3><p>${esc(d.goal)}</p>
        <div class="iv-advice">${U.fmt(p.start)} — ${U.fmt(p.end)} · ${r.weeks.length} нед.<br>
        ${sum(r.weeks,'live')} ч с преподавателем, ${sum(r.weeks,'self')} ч самостоятельно и ${sum(r.weeks,'reserve')} ч в резерве.</div>
        ${U.planWindows(p,r)}
        <p class="small muted">После завершения интервью предложение и расписание сохранятся в карточке ученика.</p>
        ${button('finish','Сохранить предложение','','btn primary')}</div>`);
      return;
    }
    if (confirmed) U.close();
    if (index===1) d.calculated=matchesTargets();
    if (d.step!==index) {
      d.chatOpen=false;
      d.historyTop=null;
      d.returnY=null;
    }
    m.step=Math.min(index,2);
    m.busy=true;
    const panel=document.querySelector('.iv-body');
    if (panel) panel.inert=true;
    const ok=await save(index===3?'offer':index===0?'goal':'plan');
    if (panel) panel.inert=false;
    m.busy=false;
    if (!ok) m.step=before;
    if (d!==m || U.page!=='interview') return;
    if (ok && index===3) {
      U.toast('Предложение сохранено');
      U.go('lead',m.id);
      return;
    }
    repaint(true);
    document.querySelector('.iv-root')?.scrollIntoView({block:'start'});
  }

  document.addEventListener('submit',async e=>{
    if (!e.target.matches('.iv-compose')) return;
    e.preventDefault();
    if (!d?.writable || d.chatting || !d.chat.trim()) return;
    const m=d, text=d.chat.trim(), row=e.target;
    m.chatting=true;
    row.setAttribute('aria-busy','true');
    row.querySelector('button').disabled=true;
    row.querySelector('textarea').readOnly=true;
    try {
      if (!m.saved && !await save()) return;
      await enqueue({type:'chat',leadId:m.id,text});
      m.chat='';
      if (d===m) repaint(true);
    } catch { /* U.send handles the toast. */ }
    finally {
      m.chatting=false;
      row.removeAttribute('aria-busy');
      row.querySelector('button').disabled=false;
      row.querySelector('textarea').readOnly=false;
      document.querySelector('.iv-compose textarea')?.focus();
    }
  });
  document.addEventListener('keydown',e=>{
    if (e.target.matches('.iv-compose textarea') && e.key==='Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      e.target.form.requestSubmit();
    }
  });
  document.addEventListener('input',e=>{
    if (!d?.writable || U.page!=='interview') return;
    if (e.target.matches('.iv-compose textarea')) { d.chat=e.target.value; return; }
    const k=e.target.dataset.ivField;
    if (!k) return;
    if (['goal','interests','parents'].includes(k)) { d[k]=e.target.value; changed(); }
    if (k.startsWith('target')) {
      d.targets[k.at(-1)]=e.target.value;
      const g=splitHours();
      d.calculated=matchesTargets();
      document.querySelector('#iv-total').textContent=String(sum(g,'target'));
      const reason=d.calculated?'':dependencyWarning()||'Пересчитайте изменённые часы.';
      document.querySelector('.iv-balance').textContent=d.calculated?'Часы совпадают':'Изменение на '+(sum(g,'target')-sum(g))+' ч';
      const tag=document.querySelector('.iv-target-status');
      if(tag)tag.textContent=reason||'Можно выбирать расписание.';
      document.querySelector('.iv-foot-status small').textContent=reason;
      const rec=document.querySelector('[data-iv="recalc"]');
      rec.disabled=d.calculated||!!dependencyWarning();
      rec.classList.toggle('primary',!rec.disabled);
      document.querySelectorAll('[data-iv="step"][data-v="2"]').forEach(el=>el.disabled=!d.calculated);
    }
  });
  document.addEventListener('change',e=>{
    const k=e.target.dataset.ivField;
    if (!d?.writable || !k || U.page!=='interview' || ['goal','interests','parents'].includes(k) || k.startsWith('target')) return;
    const v=e.target.value, p=d.plan;
    if (k==='program') setProgram(v);
    else if (k==='child') d.child=e.target.checked;
    else if (k==='offFrom' || k==='offTo') {
      d[k]=v;
      if (k==='offFrom' && (!d.offTo||d.offTo<v)) {
        d.offTo=v;
        document.querySelector('[data-iv-field="offTo"]').value=v;
      }
      return;
    }
    else if (k==='start'||k==='end') {
      if (!H.validDate(v)||!e.target.validity.valid) return repaint();
      const duration=Math.round((Date.parse(p.end)-Date.parse(p.start))/86400000);
      if (k==='start' && (v>p.end || H.date(v,729)<p.end)) p.end=H.date(v,duration);
      p[k]=v; d.datesTouched=true; syncWeeks(p);
    } else if (k==='curve') {
      p.curve=v; syncWeeks(p);
    } else if (k==='preferred') p.preferred=v;
    else if(k==='weekly'||k.startsWith('manual')) {
      if (!v || !e.target.validity.valid) { U.toast('Проверьте недельную нагрузку'); return repaint(); }
      if (k==='weekly') p.weekly=+v;
      else p.manual[+k.slice(6)]=+v;
    }
    changed(); repaint();
  });
  document.addEventListener('click',async e=>{
    const el=e.target.closest('[data-iv]');
    if (!el || U.page!=='interview' || !d || d.busy) return;
    const op=el.dataset.iv, v=el.dataset.v, p=d.plan;
    if(op==='toggleChat'||op==='openChat'){
      const thread=document.querySelector('.iv-thread');
      if(d.chatOpen && thread) d.historyTop=thread.scrollTop;
      d.chatOpen=op==='openChat'||!d.chatOpen;
      const box=document.querySelector('.iv-chat');
      if (box) box.outerHTML=chat(lead());
      if(d.chatOpen && op==='toggleChat' && d.historyTop!=null) {
        const current=document.querySelector('.iv-thread');
        if(current) current.scrollTop=d.historyTop;
      } else scrollChat();
      if(op==='openChat' && globalThis.matchMedia?.('(max-width:1000px)').matches) {
        d.returnY=globalThis.scrollY;
        document.querySelector('.iv-chat')?.scrollIntoView({block:'center'});
      } else if(!d.chatOpen) restoreScroll();
      return;
    }
    if (!d.writable) return;
    switch(op) {
      case 'step': return step(+v);
      case 'finish': return step(3,true);
      case 'meeting': case 'invite':
        if (!d.saved && !await save()) return;
        return op==='meeting'?U.meeting(d.id):U.invite('student',d.id);
      case 'priority': d.priority=v;break;
      case 'sample': d.goal=program().goal;break;
      case 'choose':setProgram(v);break;
      case 'asGoal':d.goal=lead().messages.filter(m=>m.role==='admin').at(-1).text;break;
      case 'prompt': {
        const field=document.querySelector('.iv-compose textarea');
        if (!d.chat.trim()) d.chat=field.value=v;
        field.focus();
        return;
      }
      case 'choice': {
        const picked=d.choices?.[+v];
        if(!picked) return;
        p.end=picked.end; p.weekly=picked.weekly;
        syncWeeks(p);d.datesTouched=true;
        U.toast('План обновлён');
        break;
      }
      case 'dismissTimes':
      case 'useTimes': {
        const hint=hintFor(lead());
        if(!hint || !p || d.step!==2) return;
        if(op==='useTimes') {
          if(hint.question) return;
          Object.assign(p,combine(p,hint,v==='merge'));
          if(hint.weekly && p.curve==='manual') p.curve='flat';
          d.full=[...p.slots,...p.reserve].some(k=>+k.split('-')[1]<8 || +k.split('-')[1]>21);
        }
        d.resolveTiming=true;
        d.chatOpen=false;
        changed();repaint(true);
        restoreScroll();
        if (!await save()) U.toast('Не удалось сохранить изменения. Проверьте план и повторите попытку.');
        return;
      }
      case 'catalog':return catalog(!!+v);
      case 'topic':return topicEditor(v);
      case 'restore':return addTopic(v,false,true);
      case 'add':U.close();return addTopic(v,!!+el.dataset.extra);
      case 'remove':p.topics=p.topics.filter(t=>t.id!==v);U.close();return normalize();
      case 'update':{
        const field=document.querySelector('#iv-hours');
        if (!field.validity.valid || +field.value<1) return U.toast('Укажите от 1 до 500 часов');
        const position=+document.querySelector('#iv-position').value;
        if (!Number.isInteger(position)||position<1) return U.toast('Укажите позицию в разделе');
        const t=p.topics.find(t=>t.id===v), base=topicMap().get(v);
        const {parts,live,hours}=H.resize(base,+field.value);
        Object.assign(t,{hours,live,parts,description:document.querySelector('#iv-desc').value.trim()||base.description,
          extra:document.querySelector('#iv-extra').value==='1'});
        const before=p.topics.filter(x=>x.id!==v && !!x.extra===!!t.extra)[position-1];
        U.close();return move(v,t.extra,before?.id);
      }
      case 'repair':return repairOrder(false);
      case 'repairApply':return repairOrder(true);
      case 'recalc':return recalc();
      case 'confirm':return recalc(true);
      case 'mode':d.mode=v;return repaint();
      case 'expand':d.full=!d.full;return repaint();
      case 'slot':{
        const had=p[d.mode].includes(v);
        for (const k of ['slots','reserve']) p[k]=p[k].filter(x=>x!==v);
        if (!had) p[d.mode].push(v);
        break;
      }
      case 'clear':p[d.mode]=[];break;
      case 'break':{
        const from=d.offFrom||p.start, end=d.offTo||from;
        if (from<p.start || end>p.end || from>end) return U.toast('Проверьте даты каникул');
        const set=new Set(p.breaks);
        for(let day=from;day<=end;day=H.date(day,1)) set.add(day);
        p.breaks=[...set].sort();
        d.calendar=true;
        break;
      }
      case 'unbreak':p.breaks=[];d.calendar=true;break;
      case 'include':p.breaks=p.breaks.filter(x=>x!==v);d.calendar=true;break;
      case 'extend':p.end=H.date(p.end,7);syncWeeks(p);d.datesTouched=true;break;
      default:return;
    }
    changed();repaint();
    if (op==='slot') document.querySelector('[data-iv="slot"][data-v="'+v+'"]')?.focus({preventScroll:true});
  });
  const cleanDrag=()=>{
    document.querySelectorAll('.iv-moving,.iv-over').forEach(n=>n.classList.remove('iv-moving','iv-over'));
    moving='';
  };
  document.addEventListener('dragstart',e=>{
    const row=e.target.closest('[data-iv-topic]');
    if (!row || !d?.writable) return;
    moving=row.dataset.ivTopic;
    e.dataTransfer.setData('text/plain',moving);
    e.dataTransfer.effectAllowed='move';
    row.classList.add('iv-moving');
  });
  document.addEventListener('dragover',e=>{
    const block=e.target.closest('[data-iv-block]');
    if (!block || !moving || !d?.writable) return;
    e.preventDefault();
    document.querySelectorAll('.iv-over').forEach(n=>n.classList.remove('iv-over'));
    (e.target.closest('[data-iv-topic]')||block).classList.add('iv-over');
  });
  document.addEventListener('drop',e=>{
    const block=e.target.closest('[data-iv-block]');
    if (!block || !moving || !d?.writable) return;
    e.preventDefault();
    const row=e.target.closest('[data-iv-topic]'), id=moving;
    cleanDrag();
    if (row?.dataset.ivTopic===id) return;
    const after=row && e.clientY>row.getBoundingClientRect().top+row.offsetHeight/2;
    move(id,!!+block.dataset.ivBlock,(after?row?.nextElementSibling:row)?.dataset.ivTopic);
  });
  document.addEventListener('dragend',cleanDrag);
})();
