;(()=>{
const {icon,esc,avatar,fmt}=U;
const pages={
 home:['Обзор','home'],leads:['Заявки','inbox'],students:['Ученики','cap'],schedule:['Расписание','calendar'],library:['Программы','book'],team:['Преподаватели','users'],analytics:['Аналитика','chart'],notifications:['Уведомления','bell'],settings:['Настройки','settings'],lead:['Карточка ученика','user'],study:['Обучение','layers'],interview:['Интервью','video']
};
const byRole={owner:['home','leads','students','schedule','library','team','analytics'],admin:['home','leads','students','schedule','library','team','analytics'],teacher:['home','students','schedule','library','team'],student:['home','study','schedule','library']};
const statusColors={new:'',booked:'blue',interview:'amber',offer:'blue',deal:'green',learning:'green',lost:'red',done:'green'};
U.status=s=>`<span class="tag ${statusColors[s]||''}">${esc(H.status[s])}</span>`;
const program=l=>l.plan?.name||U.programs().find(p=>p.id===l.programId)?.name||'Направление не выбрано';
const today=()=>new Date(H.today()+'T12:00:00').toLocaleDateString('ru',{weekday:'long',day:'numeric',month:'long'});
function navItem(k){
 let count=k==='leads'?U.s.leads.filter(l=>l.status==='new').length:0;
 const sel=(U.page==='lead'||U.page==='interview'?(U.user.role==='teacher'?'students':U.user.role==='student'?'home':'leads'):U.page)===k;
 return `<button data-go="${k}" class="navitem ${sel?'active':''}" ${sel?'aria-current="page"':''}>${icon(pages[k][1],21)}${pages[k][0]}${count?'<span>'+count+'</span>':''}</button>`;
}
function shell(title,html,action){
 const u=U.user,admin=H.admin(u);
 const count=U.s.notifications.filter(n=>!n.read).length;
 return `<div class="layout">
 <button data-act="nav" class="navback" aria-label="Закрыть меню"></button>
 <aside id="side">
  <button class="brand" data-go="home"><span><img src="/mark.svg" alt="" width="43"></span>ХОД</button>
  <button class="org-btn" data-act="space">${U.s.org.logo?'<img alt="" src="'+esc(U.s.org.logo)+'" width="28">':icon('layers',19)}<span>${esc(U.s.org.name)}</span>${icon('chevron',16)}</button>
  <nav>${byRole[u.role].map(navItem).join('')}</nav>
  <div class="side-bottom">
   ${U.s.demo?`<button class="role-switch" data-act="role">${icon('sparkles',19)}Деморежим${icon('chevron',15)}</button>`:''}
   ${navItem('settings')}
   <button data-act="role" class="me">${avatar(u.name,42)}<span><strong>${esc(u.name)}</strong><small>${H.roles[u.role]}</small></span>${icon('chevron',17)}</button>
  </div>
 </aside>
 <main>
   <div class="top">
    <button class="iconbtn hamburger" data-act="nav" aria-label="Меню">${icon('menu',23)}</button>
    <div class="greeting">${U.page==='home'?`<h1>${esc(title)}</h1>`:`<button data-go="home">Обзор</button>${icon('chevron',16)}<h1>${esc(title)}</h1>`}</div>
    <button class="top-search" data-act="search" aria-label="Поиск">${icon('search',19)}<span>Поиск</span><kbd>${navigator.platform?.includes('Mac')?'⌘':'Ctrl'} K</kbd></button>
    <button class="iconbtn top-bell" aria-label="Уведомления" data-go="notifications">${icon('bell',22)}${count?'<i></i>':''}</button>
    ${action!==undefined?action:admin&&['home','leads','students'].includes(U.page)?`<button data-act="new" aria-label="Новая заявка" class="btn primary new-btn">${icon('plus',21)}<span>Новая заявка</span></button>`:''}
   </div>
   <div class="screen">${html}</div>
 </main></div>`;
}
function line(values,w,h,top=0) {
 const max=Math.max(1,...values),step=w/(values.length-1);
 const pts=values.map((y,i)=>[step*i,top+h-h*y/max]);
 let path='M'+pts[0].join(',');
 for(let i=1;i<pts.length;i++){
   const [x,y]=pts[i],[px,py]=pts[i-1];
   const dy=(pts[i+1]?.[1]??y)-py,dy0=y-(pts[i-2]?.[1]??py);
   const ctrl=(d,p,sign)=>Math.max(top,Math.min(top+h,p+d*sign*.16));
   path+=' C'+[px+step*.38,ctrl(dy0,py,1),x-step*.38,ctrl(dy,y,-1),x,y].join(',');
 }
 return path;
}
const onDay=at=>H.time(at).slice(0,10);
function series(type,n,window=1){
 const first=new Map();
 for(const e of U.s.events)if(e.type===type&&!first.has(e.leadId))first.set(e.leadId,onDay(e.at));
 const events=[...first];
 return Array.from({length:n},(_,i)=>{const end=H.date(H.today(),1-n+i),start=H.date(end,1-window);return new Set(events.filter(([,d])=>d>=start&&d<=end).map(x=>x[0])).size});
}
function metric(label,count,sub,iconName,color,go,values,filter=''){
 const curve=line(values,100,34,3);
 return `<button class="glass metric" style="--tint:${color}" data-go="${go}" data-filter="${filter}">
 <span class="met-label"><b class="tile-icon">${icon(iconName,21)}</b>${label}</span>
 <span class="met-row"><strong>${count}</strong><svg class="spark" viewBox="0 0 100 43" preserveAspectRatio="none"><defs><linearGradient id="grad-${iconName}" x1="0%" y1="0%" x2="0" y2="100%"><stop stop-color="${color}" stop-opacity=".27"/><stop offset="100%" stop-color="${color}" stop-opacity="0"/></linearGradient></defs><path d="${curve} L100,43 L0,43Z" fill="url(#grad-${iconName})"/><path d="${curve}" fill="none" stroke="${color}" stroke-width="2.6" stroke-linecap="round"/></svg></span>
 <span class="small muted">${sub}</span></button>`
}
let days=14;
function activity(){
 const sets=[series('new',days,3),series('offer',days,3)];
 const max=Math.max(4,Math.ceil(Math.max(...sets.flat())/4)*4),width=590,height=175;
 const lines=sets.map((values,i)=>{
  const curve=line(values,width,height*Math.max(1,...values)/max,height*(1-Math.max(1,...values)/max)+8),color=['#7050ee','#14acaa'][i];
  return `<defs><linearGradient id="fill${i}" x1="0" x2="0" y1="0" y2="1"><stop stop-color="${color}" stop-opacity=".24"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>
  <path class="area" d="${curve} L590,185 L0,185Z" fill="url(#fill${i})"/><path class="curve" d="${curve}" stroke="${color}" stroke-width="3" vector-effect="non-scaling-stroke" fill="none"/>`
 }).join('');
 const dates=sets[0].map((_,i)=>H.date(H.today(),i-days+1));
 return `<section class="glass activity">
 <div class="between"><h2>Динамика заявок</h2><select aria-label="Период" id="days">${[7,14,30].map(n=>`<option ${days===n?'selected':''} value="${n}">${n} дней</option>`).join('')}</select></div>
 <div class="legend"><span>Заявки</span><span>Интервью</span><small>За три дня к каждой дате</small></div>
 <div class="plot">${[0,1,2,3,4].map(i=>`<div class="gridline" style="top:${(8+i*height/4)/1.9}%"><span>${max-max*i/4}</span></div>`).join('')}
 <svg viewBox="0 0 590 190" preserveAspectRatio="none">${lines}</svg>
 ${dates.map((d,i)=>`<button class="plot-point" aria-label="${fmt(d)} · ${sets[0][i]} заявок · ${sets[1][i]} интервью" style="left:${100*i/(days-1)}%;width:${98/days}%">
 <span class="readout" style="${i<days/4?'left:25%':i>=days*.72?'right:25%':'left:50%;transform:translateX(-50%)'}">${fmt(d)}<br>Заявки · ${sets[0][i]}<br>Интервью · ${sets[1][i]}</span>
 ${sets.map((s,k)=>`<b style="top:${(8+height*(1-s[i]/max))/1.9}%;background:${k?'#14acaa':'var(--accent)'}"></b>`).join('')}
 </button>`).join('')}
 <div class="date-axis">${[0,1,2,3,4,5,6].map(i=>`<span>${fmt(dates[Math.round((days-1)*i/6)])}</span>`).join('')}</div></div>
 </section>`;
}
let offset=0;
function agenda(){
 const date=H.date(H.today(),offset),list=[];
 for(const l of U.s.leads){
  if(l.status==='booked'&&l.when?.startsWith(date))list.push({time:l.when.slice(11),l,label:'Интервью',c:'#8061f7'});
  if(l.status==='learning')for(const q of l.lessons)if(!q.reserve&&q.date===date&&(U.user.role!=='teacher'||q.teacherId===U.user.id)){
    list.push({time:String(q.hour).padStart(2,'0')+':00',l,label:l.plan.topics.find(t=>t.id===q.topicId)?.name||l.plan.name,c:'#12aba5',q});
  }
 }
 return `<section class="glass agenda"><div class="between"><h2>${offset===0?'Сегодня':offset===1?'Завтра':offset===-1?'Вчера':fmt(date)} <span>${list.length}</span></h2>
 <div class="agenda-nav"><button data-step="-1" aria-label="Предыдущий день">${icon('chevron',16)}</button><button data-step="1" aria-label="Следующий день">${icon('chevron',16)}</button></div></div>
 <div class="events">${list.sort((a,b)=>a.time.localeCompare(b.time)).map(({time,l,label,c,q})=>`<button data-go="${q?'study':'lead'}" data-id="${l.id}" style="--tint:${c}">
  <time>${time}</time><span><strong>${esc(l.name)}</strong><small>${esc(label)}</small></span>${icon(q?'book':'video',19)}</button>`).join('')||'<p class="empty">Нет запланированных встреч</p>'}</div>
 <button class="agenda-link" data-go="schedule">${icon('calendar',17)} Открыть расписание</button></section>`;
}
U.table=leads=>`<div class="leadtbl">${leads.length?`<div class="tblrow tblhead"><span>Ученик</span><span>Программа</span><span>Этап</span><span>Создана</span></div>`+leads.map(l=>`<button class="tblrow" data-go="lead" data-id="${l.id}"><span>${avatar(l.name,35)}<strong>${esc(l.name)}</strong></span><span>${esc(program(l))}</span><span>${U.status(l.status)}</span><span class="muted">${fmt(onDay(l.created))}</span>${icon('chevron',15)}</button>`).join(''):'<p class="empty">Заявок пока нет</p>'}</div>`;
let queueOpened;
function reviewQueue(leads,user){
 return leads.flatMap(l=>l.checks.filter(c=>c.status==='submitted'&&c.teacherId===user&&c.attempts?.length)
   .map(c=>({l,c,attempt:c.attempts.at(-1)}))).sort((a,b)=>a.attempt.at.localeCompare(b.attempt.at));
}
document.addEventListener('click',e=>{
 const row=e.target.closest('[data-review]');
 if(!row||U.user.role!=='teacher')return;
 const {lead,review:check,at}=row.dataset;
 const ms=Math.round(performance.now()-queueOpened);
 U.queueSample={lead,check,at,user:U.user.id,ms};
 U.reviewAttempt(lead,check,at);
});
document.addEventListener('visibilitychange',()=>{
 if(document.hidden)queueOpened=undefined;
 else if(U.page==='home'&&U.user.role==='teacher')queueOpened=performance.now();
});
function home(){
 const a=U.s.leads,metrics=U.conversion(30),active=a.filter(l=>l.status==='learning'),pending=a.filter(l=>l.requests.some(x=>x.status==='pending'));
 if(U.user.role==='student'){
   const l=U.lead(U.user.id);
   return ['learning','done'].includes(l?.status)?U.study(l)+U.offers(l):U.detail(l);
 }
 if(U.user.role==='teacher'){
   const work=reviewQueue(a,U.user.id);
   return `<div class="stack"><div class="grid2"><section class="glass stack queue-card"><div class="between"><h2>Работы на проверку</h2><span class="tag">${work.length}</span></div>
   ${work.length?`<div class="queue-list">${work.map(({l,c,attempt})=>{
     const title=c.kind==='final'?'Итоговая работа · '+c.format:l.plan?.topics.find(t=>t.id===c.topicId)?.name||c.format;
     return `<button class="queue-item" data-review="${esc(c.id)}" data-lead="${esc(l.id)}" data-at="${esc(attempt.at)}">
       ${avatar(l.name,38)}<span><strong>${esc(l.name)}</strong><span>${esc(title)}</span>
       <small>${fmt(H.time(attempt.at))} · ${H.time(attempt.at).slice(11)} · Попытка ${c.attempts.length}</small></span>${icon('chevron')}</button>`;
   }).join('')}</div>`:'<p class="muted">Все работы разобраны</p>'}<button data-go="library" class="btn">${icon('book')}Мои программы</button></section>${agenda()}</div><section class="glass"><h2>Мои ученики</h2>${U.table(a)}</section></div>`;
 }
 const corrections=a.filter(l=>l.selfCases?.some(r=>!r.resolvedAt));
 return `<div class="dash">
  ${corrections.length?`<section class="glass stack"><h2>Проверить часы после выпуска</h2>${corrections.map(l=>`<button class="queue-item" data-go="lead" data-id="${l.id}">${avatar(l.name,36)}<span><strong>${esc(l.name)}</strong><small>${esc(program(l))}</small></span>${icon('chevron')}</button>`).join('')}</section>`:''}
  <div class="dash-section"><h2>Показатели</h2><span class="dash-date">${icon('calendar',16)}${today()}</span></div>
  <div class="metrics">
   ${metric('Заявки',series('new',1,30)[0],'За 30 дней','inbox','#7550ed','leads',series('new',11,3))}
   ${metric('Интервью',metrics.interviews,'Проведено за 30 дней','video','#3986e5','analytics',series('offer',11,3))}
   ${metric('Конверсия',metrics.rate,metrics.deals+' сделок из '+metrics.interviews+' интервью','trend','#0ba891','analytics',U.conversionTrend(11,3))}
   ${metric('Ученики',active.length,'Сейчас в обучении','cap','#ed8562','students',series('learning',11,4),'learning')}
  </div>
  <div class="dash-mid">${activity()}${agenda()}</div>
  <section class="glass recent"><div class="between"><h2>Последние заявки</h2><button class="text-btn" data-go="leads">Все заявки ${icon('chevron',16)}</button></div>${U.table(a.slice(0,6))}</section>
  ${pending.length?`<section class="glass stack"><h2>Ждут согласования</h2>${pending.map(l=>`<button class="btn" data-go="schedule" data-id="${l.id}">Изменение расписания · ${esc(l.name)}</button>`).join('')}</section>`:''}
 </div>`;
}
U.render=()=>{
 if(U.page!=='home'||U.user.role!=='teacher')queueOpened=undefined;
 else queueOpened??=performance.now();
 const l=U.lead(U.id)||(U.user.role==='student'?U.lead(U.user.id):null);
 const screen={home,leads:()=>U.list(false),students:()=>U.list(true),lead:()=>l?U.detail(l):U.list(true),library:()=>U.library(),team:()=>U.team(),schedule:()=>U.schedule(l||undefined),study:()=>l?.plan&&['learning','done'].includes(l.status)?U.study(l)+U.offers(l):l?U.detail(l):U.list(true),analytics:()=>U.analytics(),notifications:()=>U.notifications(),settings:()=>U.settings(),interview:()=>l&&['interview','offer'].includes(l.status)&&U.user.role!=='teacher'?U.interview(l):l?U.detail(l):U.list(false)};
 if(!Object.hasOwn(screen,U.page)||(!H.admin(U.user)&&!byRole[U.user.role].includes(U.page)&&!['settings','notifications','interview','study','lead'].includes(U.page)))U.page='home';
 const title=U.page==='home'?U.user.role==='student'?'Мой маршрут':U.user.role==='teacher'?'Мой день':'Обзор':pages[U.page][0];
 document.title=title+' · ХОД';
 U.$('#root').innerHTML=shell(title,screen[U.page]());
};
document.addEventListener('change',e=>{if(e.target.id==='days'){days=+e.target.value;U.$('.activity').outerHTML=activity()}});
document.addEventListener('click',e=>{const b=e.target.closest('[data-step]');if(b&&b.closest('.agenda-nav')){offset+=+b.dataset.step;U.$('.agenda').outerHTML=agenda()}});
})();
document.addEventListener('pointermove', e=>{
 const tile=e.target.closest('.metric');
 if(!tile||e.pointerType==='touch')return;
 const box=tile.getBoundingClientRect();
 tile.style.setProperty('--shine-x',e.clientX-box.x+'px');
 tile.style.setProperty('--shine-y',e.clientY-box.y+'px');
},{passive:true});
