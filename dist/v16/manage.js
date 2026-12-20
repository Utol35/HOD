;(()=>{
 const {esc,fmt,avatar,icon,toast,$}=U,admin=()=>H.admin(U.user);
 const label=(caption,name,v='',extras='')=>`<label>${caption}<input name="${name}" value="${esc(v)}" ${extras}></label>`;
 const select=(caption,name,list,v)=>`<label>${caption}<select name="${name}">${list.map(([k,n])=>`<option value="${esc(k)}" ${v===k?'selected':''}>${esc(n)}</option>`).join('')}</select></label>`;
 const act=(action,title,id='',sym='',primary=false)=>`<button type="button" data-act="${action}" data-key="${esc(id)}" class="btn ${primary?'primary':''}">${sym?icon(sym):''}${esc(title)}</button>`;
 const link=(page,title,id='',sym='',primary=false)=>`<button data-go="${page}" data-id="${id}" class="btn ${primary?'primary':''}">${sym?icon(sym):''}${esc(title)}</button>`;
 const program=id=>U.programs().find(p=>p.id===id)?.name||'';
 const showForm=(title,html,done,button='Сохранить',wide=false)=>{
    const box=U.modal(title,`<form class="stack">${html}<button class="btn primary" type="submit">${esc(button)}</button></form>`,wide);
    const form=box.querySelector('form');form.onsubmit=async e=>{
      e.preventDefault();
      const b=form.querySelector('button[type=submit]');b.disabled=true;
      try{const fd=new FormData(form);await done(Object.fromEntries(fd),fd);if(form.isConnected)U.close()}
      catch(err){const p=document.createElement('p');p.className='formerror';form.querySelector('.formerror')?.remove();p.textContent=err.message;b.before(p)}finally{b.disabled=false}
    };return form;
 };
 function newLead(prev){
   const old=U.lead(prev);
   showForm(old?'Новый маршрут':'Новая заявка',`${label('Имя ученика','name',old?.name,'required maxlength="100" minlength="2" autocomplete="off" autofocus')}
   <div class="grid2">${label('Телефон или почта','contact',old?.contact,'maxlength="200"') }${select('Источник','source',['Рекомендация','Сайт','Телефон','Telegram','Вебинар','Повторное обращение','Другое'].map(x=>[x,x]),old?'Повторное обращение':'Сайт')}</div>
   ${select('Направление','programId',[['','Определим на интервью'],...U.programs().map(p=>[p.id,p.name])])}
   <label>Что хочет освоить ученик<textarea name="goal" rows="3" maxlength="1200" placeholder="Например, научиться собирать отчёты из базы заказов"></textarea></label>
   ${old?'<p class="muted">История ученика сохранится. Подтверждённые навыки можно будет зачесть при составлении программы.</p>':''}`,
   async v=>{const r=await U.send({type:'new',...v,previousId:prev},{render:false});U.go('lead',r.id)},'Создать заявку');
 }
 const stamp=at=>fmt(H.time(at))+' · '+H.time(at).slice(11);
 const histNames={'study.selfAdd':'Добавлены самостоятельные часы','study.selfCorrect':'Исправлены самостоятельные часы','study.selfRequest':'Запрос об исправлении часов','study.selfResolve':'Разбор учёта часов','offer.create':'Дополнительное предложение','offer.accept':'Предложение принято','offer.decline':'Предложение отклонено','offer.deal':'Дополнительная сделка',chat:'Сообщение',plan:'Состав программы',goal:'Цель интервью',join:'Вход по приглашению','study.report':'Отчёт','study.submit':'Ответ ученика','study.review':'Решение преподавателя','study.feedback':'Обратная связь','study.assign':'Задание','schedule.topic':'Дополнительная тема','schedule.consent':'Согласование темы','schedule.request':'Запрос на изменение','schedule.decide':'Решение о переносе','schedule.auto':'Назначения','schedule.lead':'Ведущий преподаватель','study.choose':'Выбор темы','study.approve':'Согласование тем','study.self':'Самостоятельная работа','integration.meeting':'Ссылка на встречу'};
 U.detail=l=>{
   if(!l)return '<div class="glass empty">Выберите ученика</div>';
   const {id,status:k,plan:p}=l;
   const opts=[],live=['learning','done'].includes(k);
   if(admin()){
    if(['new','booked'].includes(k))opts.push(act('interview','Начать интервью',id,'video',true),act('booked',k==='new'?'Назначить время':'Изменить время',id,'clock'));
    if(k==='offer')opts.push(act('deal','Подтвердить сделку',id,'check',true),act('interview','Вернуться к интервью',id,'edit'));
    if(k==='deal')opts.push(act('learning','Начать обучение',id,'book',true));
    if(k==='done')opts.push(act('new','Новый маршрут',id,'plus'));
    if(['new','booked','interview'].includes(k))opts.push(act('meeting',l.meeting?'Изменить ссылку':'Добавить видеовстречу',id,'video'));
   }
   if(k==='interview'&&U.user.role!=='teacher')opts.push(link('interview',admin()?'Продолжить интервью':'Открыть интервью',id,'sparkles',true));
   if(live)opts.push(link('study','Открыть обучение',id,'book',true));
   if(l.lessons.length)opts.push(link('schedule','Расписание',id,'calendar'));
   if(l.meeting&&!live)opts.push(`<a class="btn" href="${esc(l.meeting)}" target="_blank" rel="noopener noreferrer">${icon('video')} Подключиться</a>`);
   if(admin())opts.push(act('invite','Доступ ученика',id,'copy'));
   if(admin()&&!live&&k!=='lost')opts.push(act('lost','Зафиксировать отказ',id));
   const events=U.s.events.filter(e=>e.leadId===id).reverse();
   const mentor=U.s.teachers.find(t=>t.id===l.leadTeacher);
   return `<div class="stack">
    <section class="glass stack"><div class="between"><div class="row">${avatar(l.name,56)}<div><h2>${esc(l.name)}</h2><p class="small muted">${esc([l.contact,l.source].filter(Boolean).join(' · ')||program(l.programId))}</p></div></div>${U.status(k)}</div>
    ${k==='booked'?`<p>Интервью · ${fmt(l.when)} в ${esc(l.when.slice(11))} мск</p>`:''}
    ${l.reason?`<p>Причина отказа · ${esc(l.reason)}</p>`:''}
    ${p&&['offer','deal'].includes(k)?U.planWindows(p,l):''}
    <div class="row">${opts.join('')}</div>
    </section>
    <div class="grid2"><section class="glass stack"><h2>Цель обучения</h2><p>${esc(l.goal||'Уточните ожидания и желаемый результат на интервью.')}</p>
    ${l.interests?`<p>Интересы · ${esc(l.interests)}</p>`:''}
    ${l.parents?`<p>Ожидания родителей · ${esc(l.parents)}</p>`:''}
    ${mentor?`<div class="row">${avatar(mentor.name)}<div><strong>${esc(mentor.name)}</strong><p class="muted small">Ведущий преподаватель</p></div></div>`:''}
    ${l.requests?.some(r=>r.status==='pending')?link('schedule','Запрос на изменение времени',id,'clock'):''}
    </section>
    <section class="glass stack"><h2>${esc(p?.name||program(l.programId)||'Программа')}</h2>
    ${p?`<div class="row"><span class="tag">${H.sum(p.topics,'hours')} ч</span><span>${p.weekly} ч в неделю</span><span>${fmt(p.start)} — ${fmt(p.end)}</span></div><p class="muted small">С преподавателем ${H.sum(p.topics,'live')} ч · самостоятельно ${H.sum(p.topics,'hours')-H.sum(p.topics,'live')} ч · резерв ${l.lessons.filter(q=>q.reserve).length} ч</p>
    <details><summary>Темы программы · ${p.topics.length}</summary>${p.topics.map(t=>`<p class="list-line">${esc(t.name)} · ${t.hours} ч ${t.extra?' · дополнительно':''}</p>`).join('')}</details>`:'<p class="muted">После интервью здесь появятся темы, план занятий и срок обучения.</p>'}
    </section></div>
    ${admin()&&live?U.selfAdmin(l):''}
    ${U.offers(l)}
    ${admin()?`<details class="glass"><summary>История заявки · ${events.length}</summary>${events.map(e=>`<div class="between list-line small"><b>${esc(H.status[e.type]||histNames[e.type]||'Изменение маршрута')}</b><span>${esc(e.detail)}</span><span class="muted">${esc(e.actor)} · ${stamp(e.at)}</span></div>`).join('')}</details>`:''}
   </div>`;
 };
 U.list=students=>{
   const a=U.s.leads.filter(l=>!students||['learning','deal','done'].includes(l.status));
   const states=Object.entries(H.status).filter(([k])=>!students||['learning','deal','done'].includes(k));
   return `<section class="glass stack"><div class="between"><h2>${students?'Ученики':'Заявки'} · ${a.length}</h2><div class="row"><input style="width:195px" type="search" placeholder="Найти ученика" id="findLead"><select aria-label="Этап" id="stage"><option value="">Все этапы</option>${states.map(([k,v])=>`<option value="${k}" ${U.filter===k?'selected':''}>${v}</option>`).join('')}</select></div></div>
   <div id="leadResults">${U.table(a.filter(l=>!U.filter||l.status===U.filter))}</div></section>`;
 };
 function teacherForm(id){
   const t=U.s.teachers.find(t=>t.id===id),hours=t?.slots||Array.from({length:5},(_,d)=>Array.from({length:10},(_,i)=>d+'-'+(9+i))).flat();
   const fields=H.programs.map(p=>`<div class="between small"><label class="row"><input type="checkbox" name="programs" value="${p.id}" ${t?.programs.includes(p.id)?'checked':''}>${esc(p.name)}</label><input aria-label="Стаж по предмету" name="years-${p.id}" placeholder="лет" type="number" min="0" max="80" value="${t?.subjects[p.id]??''}" style="width:80px"></div>`).join('');
   showForm(t?'Профиль преподавателя':'Новый преподаватель',`<div class="grid2">${label('Имя','name',t?.name,'required')}${label('Общий стаж, лет','experience',t?.experience??0,'type="number" min="0" max="80" required')}</div><h3>Предметы и стаж в годах</h3><div class="subject-fields">${fields}</div>
   <h3>Свободные часы · мск</h3><div class="teacher-hours"><div></div>${['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(d=>'<b>'+d+'</b>').join('')}
   ${Array.from({length:24},(_,h)=>`<b>${h}:00</b>`+Array.from({length:7},(_,d)=>`<input type="checkbox" aria-label="День ${d+1}, ${h}:00" name="slots" value="${d}-${h}" ${hours.includes(d+'-'+h)?'checked':''}>`).join('')).join('')}</div>`,
   async(v,fd)=>{const programs=fd.getAll('programs');await U.send({type:'teacher',id,name:v.name,experience:+v.experience,programs,subjects:Object.fromEntries(programs.map(k=>[k,+(v['years-'+k]||v.experience)])),slots:fd.getAll('slots')})},'Сохранить',true);
 }
 U.team=()=>`<div class="stack">${admin()?`<div class="between"><h2>Команда · ${U.s.teachers.length}</h2>${act('teacher','Добавить преподавателя','','plus',true)}</div>`:''}
 <div class="grid2">${U.s.teachers.filter(t=>admin()||t.id===U.user.id).map(t=>{
  const lessons=U.s.leads.flatMap(l=>l.lessons.filter(x=>x.teacherId===t.id&&x.done));
  return `<section class="glass stack"><div class="row">${avatar(t.name,48)}<div><h2>${esc(t.name)}</h2><small class="muted">В ХОД с ${fmt(t.since)} ${t.since.slice(0,4)} · стаж ${t.experience} г.</small></div></div>
   <div class="row">${t.programs.map(p=>`<span class="tag">${esc(program(p))} · ${t.subjects[p]} г.</span>`).join('')}</div>
   <div class="between small"><span>Проведено занятий · <b>${lessons.length}</b></span><span>Учеников · <b>${new Set(lessons.map(q=>q.leadId)).size}</b></span></div>
   ${admin()?`<div class="row">${act('teacher','Изменить',t.id,'edit')}${act('invite','Доступ',t.id,'copy')}</div>`:''}</section>`
 }).join('')}</div></div>`;
 U.notifications=()=>`<div class="glass stack"><div class="between"><h2>События</h2>${act('read','Прочитать все','','check')}</div>${U.s.notifications.map(n=>`<button class="list-line between" data-go="${n.leadId?'lead':'library'}" data-id="${n.leadId||''}"><span>${n.read?'':'● '}${esc(n.text)}</span><small class="muted">${stamp(n.at)}</small></button>`).join('')||'<p class="empty">Новых событий нет</p>'}</div>`;
 U.settings=()=>`<div class="stack"><section class="glass stack"><div class="between"><h2>${esc(U.s.org.name)} <span class="tag">ХОД 17</span></h2>${act('space','Организации','','layers')}</div>
 <p class="muted">${U.s.demo?'Демонстрационные данные изолированы. Используйте вымышленные контакты.':'Индивидуальное обучение · московское время'}</p>
 <div class="row">${act('role','Мой кабинет','','user')}${U.user.role==='owner'?act('org','Название и логотип','','edit'):''}${U.user.role==='owner'?act('backup','Экспорт данных','','download'):''}
 <a href="/v15" class="btn" target="_blank" rel="noopener">Открыть версию 15</a></div></section>
 ${U.user.role==='owner'?`<section class="glass stack"><div class="between"><h2>Администраторы</h2>${act('staff','Добавить','','plus')}</div>${U.s.staff.filter(p=>p.role==='admin').map(p=>`<div class="between list-line">${esc(p.name)} ${p.id==='admin'?'<span class="tag">Деморежим</span>':act('invite','Доступ',p.id,'copy')}</div>`).join('')}</section>`:''}
 ${U.integrations()}</div>`;
 U.invite=async(role,id)=>{
    U.modal('Доступ к кабинету',`<div class="stack"><p>Ссылка действует сутки и открывает кабинет один раз. Передайте её лично. После входа доступ сохранится в том же браузере или аккаунте.</p><div class="row">${act('issue','Создать ссылку',id,'copy',true)}${act('revoke','Отозвать доступ',id,'shield')}</div></div>`);
 };
 function switcher(){
   const list=U.users.slice().sort((a,b)=>Number(b.role==='student'&&U.lead(b.id)?.status==='learning')-Number(a.role==='student'&&U.lead(a.id)?.status==='learning'));
   const card=p=>`<button class="person" data-act="view" data-key="${p.id}">${avatar(p.name,35)}<span><strong>${esc(p.name)}</strong> <small class="muted">${H.roles[p.role]} ${p.role==='student'? ' · '+esc([U.lead(p.id)?.plan?.name,H.status[U.lead(p.id)?.status]].filter(Boolean).join(' · ')||'Маршрут'):''}</small></span>${p.id===U.user.id?icon('check'):''}</button>`;
   const dialog=U.modal(U.sandbox?'Выберите кабинет':'Мои кабинеты',`<div class="stack">
   ${U.sandbox?'<p class="small muted">Деморежим · роли связаны общей учебной историей.</p><input type="search" aria-label="Найти кабинет" placeholder="Имя, роль или программа" id="chooseRole">':''}
   ${['owner','admin','teacher','student'].map(r=>list.filter(p=>p.role===r).map(card).join('')).join('')}
   ${act('space','Организации','','layers')}</div>`);
   const input=dialog.querySelector('#chooseRole');
   if(input)input.oninput=()=>dialog.querySelectorAll('.person').forEach(el=>{el.style.display=el.textContent.toLowerCase().includes(input.value.trim().toLowerCase())?'':'none'});
 }
 function spaces(){
   const who=U.s.org.name;
   U.modal('Организации',`<div class="stack"><p>${esc(who)} · ${H.roles[U.user.role]}</p>
   ${U.choices.filter(m=>m.org!==U.s.org.id||m.user_id!==U.member).map((m,i)=>act('change',m.name||'Кабинет '+(i+1)+' · '+m.org.slice(0,6),m.org+':'+m.user_id,'layers')).join('')}
   ${U.account?act('createOrg','Создать организацию','','plus',true):'<a href="/signin-with-chatgpt?return_to=%2F" class="btn primary" target="_top">Войти через ChatGPT</a><p class="small muted">Войдите, чтобы создать отдельную рабочую организацию и заходить с разных устройств.</p>'}
   ${!U.s.demo?act('openDemo','Новое демопространство','','sparkles'):''}
   ${U.account?'<a class="btn" href="/signout-with-chatgpt?return_to=%2F" target="_top">Выйти из аккаунта</a>':''}</div>`)
 }
 function search(){
   const b=U.modal('Быстрый поиск','<input type="search" id="globalSearch" autofocus placeholder="Ученик, программа или преподаватель"><div id="matches"></div>');
   const update=()=>{
    const q=$('#globalSearch').value.toLocaleLowerCase().trim();
    const results=[...U.s.leads.map(l=>[l.name,'lead',l.id,H.status[l.status]]),...U.programs().map(p=>[p.name,'library',p.id,p.field]),...(admin()?U.s.teachers.map(t=>[t.name,'team',t.id,'Преподаватель']):[])].filter(([n])=>n.toLocaleLowerCase().includes(q)).slice(0,16);
    $('#matches').innerHTML=results.map(([name,page,id,n])=>`<button class="between list-line" data-go="${page}" data-id="${id}">${esc(name)} <small class="muted">${esc(n)}</small></button>`).join('')||'<p class="empty">Совпадений нет</p>'
   };b.querySelector('input').oninput=update;update()
 }
 const actions={
  nav:()=>document.body.classList.toggle('nav-open'),search,new:newLead,teacher:teacherForm,role:switcher,space:spaces,
  invite:id=>U.invite('',id),meeting:id=>U.meeting(id),
  async issue(id){const r=await U.send({type:'invite',id},{render:false});const url=location.origin+'/#join/'+U.s.org.id+'/'+r.token;U.modal('Одноразовая ссылка',`<div class="stack"><input readonly id="inviteURL" value="${esc(url)}">${act('copy','Скопировать','','copy',true)}</div>`);$('#inviteURL').select()},
  async copy(){try{await navigator.clipboard.writeText($('#inviteURL').value);toast('Ссылка скопирована')}catch{$('#inviteURL').select();toast('Выделено для копирования')}},
  revoke:id=>showForm('Отозвать доступ','<p>Все активные приглашения и подключения этого пользователя к кабинету будут отозваны.</p>',()=>U.send({type:'revoke',id}),'Отозвать'),
  async view(id){await U.send({type:'open',view:id},{render:false});U.go('home')},
  async change(key){const [org,member]=key.split(':');await U.send({type:'open',org,member,view:member},{render:false});U.go('home')},
  async openDemo(){await U.send({type:'openDemo',view:''},{render:false});U.go('home')},
  createOrg:()=>showForm('Новая организация',label('Название','name','','required')+label('Ваше имя','owner','','required'),async v=>{await U.send({type:'createOrg',...v,view:''},{render:false});U.go('home')},'Создать'),
  staff:()=>showForm('Новый администратор',label('Имя и фамилия','name','','required'),v=>U.send({type:'staff',...v})),
  org:()=>showForm('Название и логотип',label('Название','name',U.s.org.name,'required')+'<label>Логотип на сертификате<input type="file" name="img" accept="image/png,image/jpeg,image/webp"></label>',async v=>{
    let logo=U.s.org.logo;if(v.img.size){const img=await createImageBitmap(v.img);const c=document.createElement('canvas');const k=Math.min(180/img.width,110/img.height);c.width=img.width*k;c.height=img.height*k;c.getContext('2d').drawImage(img,0,0,c.width,c.height);logo=c.toDataURL('image/webp',.8)}
    await U.send({type:'org',name:v.name,logo})
  }),
  backup:()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(U.s,null,2)],{type:'application/json'}));a.download='HOD-'+H.today()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)},
  booked:id=>showForm('Когда провести интервью?',label('Дата и время · мск','when',U.lead(id).when||H.date(H.today(),1)+'T12:00','type="datetime-local" required'),v=>U.send({type:'booked',leadId:id,...v}),'Записать'),
  lost:id=>showForm('Зафиксировать отказ',label('Причина','reason','','required'),v=>U.send({type:'lost',leadId:id,...v}),'Закрыть заявку'),
  async interview(id){await U.send({type:'interview',leadId:id},{render:false});U.go('interview',id)},
  deal:id=>U.send({type:'deal',leadId:id}),learning:id=>U.send({type:'learning',leadId:id}),read:()=>U.send({type:'read'})
 };
 document.addEventListener('click',e=>{
  const b=e.target.closest('[data-act],[data-go]');if(!b||b.disabled)return;
  const {go,act,key,filter,id}=b.dataset;
  if(go){U.filter=filter||'';U.go(go,id);
    if(go==='library'&&id)U.openProgram?.(id);
    if(go==='team'&&id&&admin())teacherForm(id);
    return}
  if(Object.hasOwn(actions,act))Promise.resolve(actions[act](key||'')).catch(()=>{})
 });
 document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();search()}if(e.key==='Escape')document.body.classList.remove('nav-open')});
 document.addEventListener('input',e=>{
  if(!['findLead','stage'].includes(e.target.id))return;
  const q=$('#findLead').value.toLowerCase();U.filter=$('#stage').value;
  $('#leadResults').innerHTML=U.table(U.s.leads.filter(l=>(U.page!=='students'||['learning','deal','done'].includes(l.status))&&(!U.filter||l.status===U.filter)&&[l.name,l.contact,l.plan?.name].join(' ').toLowerCase().includes(q)));
 });
})();
