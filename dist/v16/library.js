;(() => {
  'use strict';
  const {U,H}=globalThis;
  const esc=value=>U.esc(String(value??''));
  const icon=(name,size=18)=>U.icon(name,size);
  const stateTitles={draft:'Черновик',review:'На согласовании',returned:'На доработке',published:'Опубликовано',archived:'В архиве'};
  const kindTitles={base:'Фундаментальные знания',practice:'Практический навык',tech:'Технология'};
  const pills = {draft:'',review:'amber',returned:'red',published:'green',archived:''};
  const programs=()=>[...H.programs,...U.s.templates];
  const key=p=>p.id+':'+p.version;
  const byKey=k=>programs().find(p=>key(p)===k);
  const canCreate=()=>H.admin(U.user)||U.user.role==='teacher';
  const author=p=>p.authorId===U.user.id;
  const allowed=()=>H.admin(U.user)?H.programs:H.programs.filter(p=>U.s.teachers.find(t=>t.id===U.user.id)?.programs.includes(p.id));
  const btn=(action,title,arg='',style='btn')=>'<button type="button" class="'+style+'" data-lib="'+action+'" data-lib-key="'+esc(arg)+'">'+title+'</button>';
  const badge=p=>p.state?'<span class="tag '+pills[p.state]+'">'+stateTitles[p.state]+' · v'+p.version+'</span>':'';
  const titleCase=t=>t.toLocaleLowerCase('ru').replaceAll('ё','е');
  const core=p=>p.topics.filter(t=>!t.extra);
  const sum=(arr,k='hours')=>arr.reduce((v,t)=>v+t[k],0);
  const categories=[...new Set(H.programs.map(p=>p.field))];
  const stats=p=>{
    const units=core(p),hours=sum(units);
    return '<span class="lib-stats"><span>'+icon('clock',16)+hours+' ч</span><span>'+icon('user',16)+sum(units,'live')+' ч вместе</span><span>'+icon('calendar',16)+'≈ '+Math.ceil(hours/p.weekly)+' нед.</span></span>';
  };

  // Compact subject marks, rendered as stroked paths to stay sharp under zoom.
  const marks={
    data:'M4 6C4 2 20 2 20 6S4 10 4 6V18C4 22 20 22 20 18V6M4 12C4 16 20 16 20 12',
    qa:'M12 3 4 6v6q0 5 8 9 8-4 8-9V6ZM8 12l3 3 5-6',
    frontend:'m7 7-5 5 5 5M17 7l5 5-5 5M14 4l-4 16',
    ux:'M4 3h16v18H4ZM4 9h16m-10 0v12m3-8h4m-4 3h2',
    video:'M3 5h18v14H3zm0 4h4m0-4v14m-4-4h4m10-6h4m-4-4v14m0-4h4m-11-6v6l4-3Z',
    marketing:'M3 10h5l12-6v16L8 14H3Zm5 0v4m-2 0 2 6h3l-2-5',
    bank:'M2 9h20L12 3ZM5 12v6m5-6v6m4-6v6m5-6v6M3 21h18',
    teaching:'M2 9 12 4l10 5-10 5ZM6 11v6q6 4 12 0v-6m4-2v7',
    hr:'M16 21v-3a7 6 0 0 0-14 0v3M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0m3 2h6m-3-3v6',
    logistics:'M4 17H2V5h13v12H8m7-9h4l3 5v4h-2m-5 0h1M8 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0m12 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
    architecture:'M4 21V7l9-4v18m0-11 7 2v9M2 21h20M8 9h1m-1 4h1m-1 4h1',
    tourism:'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18ZM16 8l-2 6-6 2 2-6Z',
    cook:'M6 15a5 5 0 0 1 0-10q6-6 12 0a5 5 0 0 1 0 10v6H6ZM6 17h12m-8-5v5m4-5v5',
    farm:'M12 21V12Q12 3 21 3q0 9-9 9ZM12 17Q3 17 3 8q9 0 9 9ZM7 21h10'
  };
  const hue=[252,191,310,219,35,153];
  function tile(p,index){
    const color=hue[categories.indexOf(p.field)] || 252;
    const extras=p.topics.filter(t=>t.extra);
    return `<button class="glass lib-tile" data-lib="open" data-lib-key="${esc(key(p))}" style="--lib-h:${color};--lib-delay:${Math.min(8,index)*35}ms">
      <span class="between"><span class="lib-symbol"><svg viewBox="0 0 24 24" width="25" height="25" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${marks[p.baseId]||marks.data}"/></svg></span>
      ${badge(p)||'<span class="small muted">'+esc(p.field)+'</span>'}</span>
      <strong class="lib-title">${esc(p.name)}</strong><span class="lib-desc">${esc(p.goal||'Добавьте цель обучения в черновике.')}</span>
      ${stats(p)}
      <span class="between small muted lib-foot"><span>${p.state?esc(p.author):'Основных тем · '+core(p).length+' &nbsp; Дополнительно · '+extras.length}</span>${icon('chevron',18)}</span></button>`;
  }
  let query='',field='',mode='all',owner='';
  const current=()=>U.s.org.id+'-'+U.user.id;
  function results(){
    const terms=titleCase(query).split(/\s+/).filter(Boolean);
    const list=programs().filter(p=>{
      if (field&&p.field!==field) return false;
      if (mode==='org'?!p.state||p.state==='archived':mode==='review'?p.state!=='review':mode==='all'?p.state&&p.state!=='published':!!p.state) return false;
      const text=titleCase([p.name,p.field,p.goal,p.terms,p.author,...p.topics.flatMap(t=>[t.name,t.skill,t.description])].join(' '));
      return terms.every(term=>text.includes(term));
    });
    return list.length?'<div class="lib-list">'+list.map(tile).join('')+'</div>':'<div class="glass empty">'+(query||field?'Ничего не найдено. Измените запрос или направление.':mode==='review'?'Все поступившие программы рассмотрены.':'Здесь появятся программы вашей организации. Начните с новой программы или скопируйте подходящую из ХОД.')+'</div>';
  }
  U.library=()=>{
    if (owner!==current()) {owner=current();query=field='';mode='all';}
    const reviews=U.s.templates.filter(p=>p.state==='review').length;
    const modes=[['all','Все программы'],['hod','ХОД'],['org','Организация'],...(canCreate()?[['review','На согласовании · '+reviews]]:[])];
    return `<section class="stack">
      <div class="between"><div class="tabs">${modes.map(([k,label])=>btn('mode',label,k,mode===k?'active':'')).join('')}</div>
      ${canCreate()?btn('new',icon('plus')+'Новая программа','','btn primary'):''}</div>
      <div class="lib-find">
        <label class="lib-query">${icon('search')}<input type="search" data-lib-find value="${esc(query)}" aria-label="Поиск в библиотеке" placeholder="Профессия, тема или навык"></label>
        <select aria-label="Направление" data-lib-field><option value="">Все направления</option>${categories.map(c=>'<option '+(field===c?'selected':'')+'>'+esc(c)+'</option>').join('')}</select>
      </div>
      <div data-lib-results>${results()}</div>
    </section>`;
  };
  document.addEventListener('input',e=>{
    const t=e.target;
    if (t.matches('[data-lib-find],[data-lib-field]')){
      if (t.hasAttribute('data-lib-find')) query=t.value;
      else field=t.value;
      document.querySelector('[data-lib-results]').innerHTML=results();
    }
    if (t.matches('[data-lib-edit] [name^="parts-"]')) {
      const box=t.closest('details');
      box.querySelector('[data-lib-total]').textContent=Array.from(box.querySelectorAll('[name^="parts-"]')).reduce((n,f)=>n+Number(f.value),0)+' ч';
    }
  });

  function syllabus(p,t,i){
    const depends=t.requires.map(id=>p.topics.find(q=>q.id===id)?.name).filter(Boolean);
    const months=U.s.org.skillMonths?.[t.id]||({base:12,practice:3,tech:1}[t.kind]);
    return `<details class="lib-topic">
      <summary><span class="lib-n">${String(i+1).padStart(2,'0')}</span><strong>${esc(t.name||'Без названия')}</strong><span>${t.hours} ч</span>${icon('chevron',16)}</summary>
      <div class="lib-inside stack">
        <div class="row"><span class="tag">${esc(t.level)}</span><span class="muted small">${kindTitles[t.kind]} · проверка через <span data-lib-current>${months}</span> мес.</span></div>
        <p>${esc(t.description)}</p>
        ${H.admin(U.user)&&(!p.state||p.state==='published')?`
          <details class="lib-period"><summary>Настроить срок проверки</summary>
            <p class="small muted">Настройка применяется к следующим подтверждениям навыка. Действующие записи сохраняют свои сроки.</p>
            <div class="row"><label>Срок в месяцах<input data-lib-months="${esc(t.id)}" type="number" min="1" max="120" value="${months}" required></label>
            ${btn('period','Применить',key(p),'btn sm')}</div>
          </details>`:''}
        ${depends.length?'<p class="small muted">Сначала пройдите «'+depends.map(esc).join('», «')+'».</p>':''}
        <div class="lib-budget">${t.parts.map((value,k)=>value?'<span><i style="--k:'+k+'"></i>'+H.workTypes[k]+' <b>'+value+' ч</b></span>':'').join('')}</div>
        <div class="lib-rubric"><strong>Результат</strong><p>${esc(t.result)}</p><strong>Проверочная работа</strong><p>${esc(t.task)}</p><strong>Критерии</strong><p>${esc(t.criteria)}</p></div>
      </div>
    </details>`;
  }
  function controls(p) {
    if (!canCreate()) return '';
    const k=key(p);
    const others=U.s.templates.filter(t=>t.id===p.id);
    const actions=[];
    const editable=author(p)&&['draft','returned'].includes(p.state);
    if (editable) {
      actions.push(btn('edit',icon('edit')+'Изменить',k));
      actions.push(H.admin(U.user)||p.version>1?btn('publish','Опубликовать',k,'btn primary'):btn('submit','Отправить на согласование',k,'btn primary'));
      actions.push(btn('remove','Удалить черновик',k,'btn danger'));
    }
    if (author(p)&&p.state==='published'&&!others.some(t=>t.version>p.version)) actions.push(btn('edit',icon('edit')+'Новая версия',k,'btn primary'));
    if (p.state==='review'&&H.admin(U.user)) actions.push(btn('publish','Утвердить и опубликовать',k,'btn primary'),btn('revision','На доработку',k));
    if (['published',undefined,'archived'].includes(p.state)&&allowed().some(b=>b.id===p.baseId)) actions.push(btn('copy',icon('copy')+'Создать копию',k));
    return actions.length?'<div class="row">'+actions.join('')+'</div>':'';
  }

  // Draw the dependency graph by prerequisite depth. Nodes in one column can
  // be studied independently. Both the graph and the outline open the same work.
  function skillGraph(topics){
    if (topics.length<2) return '';
    const points=new Map(),layers=[];
    for (const [i,t] of topics.entries()) {
      const prev=t.requires.map(id=>points.get(id)).filter(Boolean);
      const depth=Math.max(0,...prev.map(n=>n.depth+1));
      const node={t,i,depth,prev};
      (layers[depth]??=[]).push(node);
      points.set(t.id,node);
    }
    const rows=Math.max(...layers.map(layer=>layer.length));
    const width=layers.length*165-31,height=rows*98-10;
    const edges=[],nodes=[];
    layers.forEach((list,d)=>{
      list.forEach((n,k)=>{
        n.x=d*165+2;
        n.y=(rows-list.length)*49+k*98+2;
        for(const parent of n.prev){
          const x1=parent.x+130,y1=parent.y+42,x2=n.x,y2=n.y+42;
          const path=d===parent.depth+1?
            `M${x1} ${y1} C${x1+20} ${y1} ${x2-20} ${y2} ${x2} ${y2}`:
            `M${x1} ${y1} H${x1+15} V${height+4} H${x2-15} V${y2} H${x2}`;
          edges.push(`<path d="${path}"/>`);
        }
        const name=esc(n.t.name||'Без названия');
        nodes.push(`<button type="button" data-lib="topic" data-lib-key="${n.i}" style="left:${n.x}px;top:${n.y}px;--k:${n.i}" title="${name}">
          <span>${n.i+1} · ${n.t.hours} ч</span><strong>${name}</strong></button>`);
      });
    });
    return `<details class="lib-map"><summary>Карта навыков ${icon('chevron',16)}</summary>
      <p class="small muted">Линии показывают, какие темы нужны для следующего шага. Выберите тему, чтобы увидеть проверочную работу.</p>
      <div class="lib-pan" tabindex="0" role="region" aria-label="Зависимости тем">
        <div style="width:${width}px;height:${height+12}px">
          <svg aria-hidden="true" width="${width}" height="${height+12}" stroke="currentColor" stroke-width="2" stroke-linejoin="round" fill="none">${edges.join('')}</svg>
          ${nodes.join('')}
        </div>
      </div></details>`;
  }

  function open(p){
    const topics=core(p);
    const extras=p.topics.filter(t=>t.extra);
    const history=p.state?U.s.templates.filter(t=>t.id===p.id&&t.version!==p.version):[];
    const connections=H.transitions.filter(item=>item.from===p.baseId);
    const codes=new Set(p.topics.flatMap(t=>t.shared));
    const links=connections.filter(item=>item.skills.match(/[A-Z]+/g).some(code=>codes.has(code)));
    const projected=H.sum(topics,'hours');
    U.modal(p.name,`<div class="stack lib-details">
      <div class="row"><span class="tag">${esc(p.field)}</span>${p.state?badge(p)+'<span class="small muted">'+esc(p.author)+'</span>':'<span class="tag green">Библиотека ХОД</span>'}</div>
      <h3>${esc(p.goal)}</h3>
      ${p.note?'<div class="lib-note"><strong>Комментарий администратора</strong><p>'+esc(p.note)+'</p></div>':''}
      ${controls(p)}
      <div class="lib-overview">
        ${stats(p)}
        <div class="lib-line">${topics.map((t,i)=>'<i style="flex:'+t.hours+';--k:'+i+'" title="'+esc(t.name)+' · '+t.hours+' ч"></i>').join('')}</div>
        <p class="muted small">Ориентир на неделю · ${p.weekly} ч. В основной программе ${projected-sum(topics,'live')} ч самостоятельной работы. Срок уточняется на интервью.</p>
      </div>
      <div class="lib-rubric"><strong>Для кого</strong><p>${esc(p.audience)}</p><strong>На старте</strong><p>${esc(p.entry)}</p></div>
      ${skillGraph(topics)}
      <section><h3>Основная программа</h3>${topics.map((t,i)=>syllabus(p,t,i)).join('')}</section>
      <div class="lib-note"><strong>Итоговая работа</strong><p>${esc(p.final)}</p></div>
      ${extras.length?'<section><h3>Дополнительные модули и специализации</h3>'+extras.map((t,i)=>syllabus(p,t,i+topics.length)).join('')+'</section>':''}
      ${links.length?`<section class="stack"><h3>Смежные направления</h3>${links.map(l=>{
        const target=H.programs.find(t=>t.id===l.to);
        const shared=l.skills.match(/[A-Z]+/g).filter(k=>codes.has(k)).map(k=>H.sharedSkills[k].name);
        return '<div class="lib-related"><div class="between"><b>'+esc(target.name)+'</b>'+btn('open','Программа',key(target),'btn sm')+'</div><p class="small muted">Общие навыки · '+shared.map(esc).join(', ')+'</p><p>Переходный проект · '+l.hours+' ч</p><p>'+esc(l.deliverable)+'</p></div>';
      }).join('')}</section>`:''}
      ${history.length?'<div class="row"><strong>Другие версии</strong>'+history.map(t=>btn('open','v'+t.version+' · '+stateTitles[t.state],key(t),'btn sm')).join('')+'</div>':''}
    </div>`,true);
  }

  U.openProgram=id=>{const p=U.programs().find(t=>t.id===id);if(p)open(p)};
  let draft;
  const emptyTopic=()=>({id:H.id(),kind:'practice',parts:[1,0,0,1,0,1,0],requires:[],extra:false});
  const short=(label,k,x,n)=>`<label>${label}<input type="text" name="${k}" value="${esc(x)}" maxlength="${n}"></label>`;
  const long=(label,k,x)=>`<label>${label}<textarea name="${k}" rows="2" maxlength="1200">${esc(x)}</textarea></label>`;
  const checked=value=>value?' checked':'';
  function editTopic(t,i,expand){
    const prev=draft.topics.slice(0,i);
    return `<details class="lib-topic"${expand?' open':''}>
      <summary><span class="lib-n">${i+1}</span><strong>${esc(t.name||'Новая тема')}</strong><span data-lib-total>${t.parts.reduce((a,b)=>a+b,0)} ч</span>${icon('chevron',16)}</summary>
      <div class="stack lib-inside">
        ${short('Название темы','name-'+i,t.name,200)}
        <div class="grid2">
          <label>Тип навыка<select name="kind-${i}">${Object.entries(kindTitles).map(([value,label])=>'<option value="'+value+'" '+(value===t.kind?'selected':'')+'>'+label+'</option>').join('')}</select></label>
          <label>Блок<select name="extra-${i}"><option value="">Обязательная</option><option value="1" ${t.extra?'selected':''}>Дополнительная</option></select></label>
        </div>
        ${long('Что разберём','description-'+i,t.description)}
        ${short('Измеримый результат','result-'+i,t.result,500)}
        ${long('Проверочная работа','task-'+i,t.task)}
        ${long('Критерии освоения','criteria-'+i,t.criteria)}
        <b>Часы по видам работы</b>
        <div class="lib-parts">${H.workTypes.map((label,j)=>`<label>${label}<input name="parts-${i}-${j}" type="number" step="1" value="${t.parts[j]}" min="${j===0?1:0}" max="500" required></label>`).join('')}</div>
        ${prev.length?`<b>Предварительные темы</b><div class="lib-checks">${prev.map(q=>`<label><input type="checkbox" name="requires-${i}" value="${esc(q.id)}"${checked(t.requires.includes(q.id))}>${esc(q.name||'Без названия')}</label>`).join('')}</div>`:''}
        <div class="row">${i?btn('up','Выше',i,'btn sm'):''}${i<draft.topics.length-1?btn('down','Ниже',i,'btn sm'):''}${btn('drop',icon('trash',15)+'Удалить тему',i,'btn sm danger')}</div>
      </div></details>`;
  }
  function readEditor(){
    const form=document.querySelector('[data-lib-edit]');
    const f=new FormData(form);
    for (const key of ['name','goal','audience','entry','final','baseId']) draft[key]=f.get(key);
    draft.weekly=Number(f.get('weekly'));
    draft.topics.forEach((t,i)=>{
      for (const key of ['name','kind','description','result','task','criteria']) t[key]=f.get(key+'-'+i);
      t.extra=!!f.get('extra-'+i);
      t.requires=f.getAll('requires-'+i);
      t.parts=H.workTypes.map((_,j)=>Number(f.get('parts-'+i+'-'+j)));
    });
  }
  function editor(expanded=-1){
    const p=draft;
    const choices=allowed();
    if(!choices.length) return U.toast('Попросите администратора указать ваше направление');
    const header=p.id?(p.state==='published'?'Новая версия':'Редактор программы'):'Новая программа';
    const body=U.modal(header,`<form class="stack lib-edit" data-lib-edit novalidate>
      ${p.id&&(p.version>1||p.state==='published')?'<p class="lib-note">Изменения получат только новые ученики. Текущие маршруты останутся прежними.</p>':''}
      ${short('Название программы','name',p.name,150)}
      <div class="grid2">
        <label>Профессия<select name="baseId">${choices.filter(b=>!(p.id&&(p.version>1||p.state==='published'))||p.baseId===b.id).map(b=>'<option value="'+b.id+'" '+(b.id===p.baseId?'selected':'')+'>'+esc(b.name)+'</option>').join('')}</select></label>
        <label>Часов в неделю<input type="number" step="1" name="weekly" value="${p.weekly}" min="1" max="84" required></label>
      </div>
      ${long('Цель','goal',p.goal)}
      <div class="grid2">${long('Для кого','audience',p.audience)}${long('Условия старта','entry',p.entry)}</div>
      ${long('Итоговая работа','final',p.final)}
      <section><h3>Темы</h3><p class="small muted">Укажите зависимости от предыдущих тем. В обязательной части допускаются только обязательные зависимости.</p>
        ${p.topics.map((t,i)=>editTopic(t,i,expanded===i)).join('')}
      </section>
      <div class="between lib-save">${btn('append',icon('plus')+'Добавить тему')}<button class="btn primary" type="submit">Сохранить черновик</button></div>
    </form>`,true);
    const active=body.querySelector('details[open]');
    if (active) active.scrollIntoView({block:'start'});
  }
  function revise(action,index){
    readEditor();
    const topics=draft.topics;
    if (action==='append') {
      if(topics.length>=60) return U.toast('Достигнут предел в 60 тем');
      topics.push(emptyTopic());
      return editor(topics.length-1);
    }
    if (action==='drop') {
      if (topics.some(t=>t.requires.includes(topics[index].id))) return U.toast('Сначала снимите зависимость от темы в следующих разделах');
      topics.splice(index,1);
      return editor(Math.min(index,topics.length-1));
    }
    const to=action==='up'?index-1:index+1;
    if(to<0||to>=topics.length)return;
    if(topics[Math.max(index,to)].requires.includes(topics[Math.min(index,to)].id)) return U.toast('Порядок нарушит зависимость тем');
    [topics[index],topics[to]]=[topics[to],topics[index]];
    editor(to);
  }
  async function persist(action,p,note){
    const payload={type:'template.'+action,id:p.id,version:p.version,note};
    if(action==='save')payload.program=p;
    const before=new Set(U.s.templates.map(t=>t.id));
    const out=await U.send(payload,{render:false});
    const id=p.id||out?.id||U.s.templates.find(t=>!before.has(t.id)&&author(t))?.id;
    mode='org';field=query='';
    U.close();
    U.render();
    const messages={save:'Черновик сохранён',publish:'Программа опубликована для новых учеников',submit:'Программа на согласовании',return:'Возвращено автору',discard:'Черновик удалён'};
    U.toast(messages[action]);
    if (action==='save') {
      const saved=U.s.templates.find(t=>t.id===id&&t.state==='draft');
      if(saved)open(saved);
    }
  }
  document.addEventListener('submit',async e=>{
    if (!e.target.hasAttribute('data-lib-edit')) return;
    e.preventDefault();
    const invalid=e.target.querySelector(':invalid');
    if (invalid){
      const panel=invalid.closest('details');
      if(panel)panel.open=true;
      invalid.reportValidity();
      return;
    }
    readEditor();
    try {await persist('save',draft);} catch { /* U.send displays the failure. */ }
  });
  document.addEventListener('click',async e=>{
    const el=e.target.closest('[data-lib]');
    if (!el) return;
    const action=el.dataset.lib,k=el.dataset.libKey,p=byKey(k);
    if (action==='topic'){
      const panel=el.closest('.lib-details').querySelectorAll('.lib-topic')[Number(k)];
      if(panel){
        panel.open=true;
        panel.querySelector('summary').focus({preventScroll:true});
        panel.scrollIntoView({block:'start'});
      }
      return;
    }
    if (action==='mode') {mode=k;U.render();return;}
    if (action==='new') {
      draft={baseId:allowed()[0]?.id,weekly:6,topics:[emptyTopic()]};
      return editor();
    }
    if (['append','drop','up','down'].includes(action)) return revise(action,Number(k));
    if (!p) return U.toast('Откройте программу из обновлённого списка');
    if (action==='open') return open(p);
    if (action==='period'){
      const region=el.closest('.lib-inside');
      const input=region.querySelector('[data-lib-months]');
      if(!input.reportValidity())return;
      const months=Number(input.value);
      try {
        await U.send({type:'template.period',id:p.id,version:p.version,topicId:input.dataset.libMonths,months},{render:false});
        region.querySelector('[data-lib-current]').textContent=months;
        region.querySelector('.lib-period').open=false;
        U.toast('Срок проверки обновлён');
      } catch { /* U.send shows the error. */ }
      return;
    }
    if (action==='edit'||action==='copy'){
      draft=structuredClone(p);
      if(action==='copy'){
        delete draft.id;
        delete draft.version;
        delete draft.state;
        draft.name=(p.name+' · копия').slice(0,150);
      }
      return editor();
    }
    if (action==='revision') return U.modal('Что нужно доработать?',`<div class="stack"><label>Комментарий автору<textarea rows="4" maxlength="600" data-lib-note></textarea></label>
      <div class="row">${btn('return','Вернуть на доработку',k,'btn primary')}${btn('open','Отмена',k)}</div></div>`);
    if (action==='remove') return U.modal('Удалить черновик?',`<div class="stack"><p>${esc(p.name)} · v${p.version}</p>
      <div class="row">${btn('discard','Удалить черновик',k,'btn danger')}${btn('open','Отмена',k)}</div></div>`);
    if (['publish','submit','return','discard'].includes(action)) {
      try {await persist(action,p,document.querySelector('[data-lib-note]')?.value);}catch{/* U.send reports validation. */}
    }
  });
})();
