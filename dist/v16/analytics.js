;(() => {
  'use strict';
  const H = globalThis.H, U = globalThis.U;
  const esc = v => U.esc(String(v ?? ''));
  const kinds = {module:'Короткий модуль', course:'Дополнительная программа', track:'Новый трек'};
  const stages = {new:'Заявки', booked:'Записались', offer:'Прошли интервью', deal:'Заключили сделку', learning:'Начали учиться', done:'Завершили'};
  const colors = ['#6043db','#7961e6','#9872ea','#487ae0','#2ea7bb','#129682'];
  const percent = (n,d) => d ? (100*n/d).toLocaleString('ru-RU',{maximumFractionDigits:1}) + ' %' : '—';
  const day = iso => iso?.length === 10 ? iso : H.time(iso).slice(0,10);
  const fmt = iso => iso ? esc(U.fmt(day(iso))) : '—';
  const empty = msg => '<p class="hx-empty muted small">'+msg+'</p>';
  const countStudents = rows => new Set(rows.map(r => r.l.id)).size;
  const heading = (title,note='') => '<div class="hx-head"><h3>'+title+'</h3>'+(note?'<p class="muted small">'+note+'</p>':'')+'</div>';
  const period = {tab:'funnel',days:30,closed:false,range:0,from:'',to:''};
  let details = [];
  const drill = (title,rows,context) => {
    if (!rows.length) return 'disabled';
    return 'data-hx-detail="'+(details.push({title,rows,context,org:U.s.org.id})-1)+'"';
  };
  function groups(rows,key) {
    const result = new Map();
    for (const row of rows) {
      const value = key(row);
      if (!result.has(value)) result.set(value,[]);
      result.get(value).push(row);
    }
    return [...result.entries()].sort((a,b) => b[1].length-a[1].length);
  }

  // Use the first occurrence of each transition. Keep the observation window
  // separate from the entry cohort, including deals closed after its last day.
  function journeys() {
    const byId = new Map(U.s.leads.map(l => [l.id,{l,e:Object.create(null)}]));
    const now = Date.now();
    for (const event of U.s.events || []) {
      const row = byId.get(event.leadId);
      if (!row || !Object.hasOwn(H.status,event.type)) continue;
      const at = Date.parse(event.at);
      if (!Number.isFinite(at) || at > now) continue;
      const old = row.e[event.type];
      if (!old || Date.parse(old.at)>at) row.e[event.type]=event;
    }
    return [...byId.values()].map(row => ({
      ...row,
      booked:!!(row.e.booked && (!row.e.offer || Date.parse(row.e.booked.at)<=Date.parse(row.e.offer.at))),
      won:!!(row.e.deal && row.e.offer && Date.parse(row.e.deal.at)>=Date.parse(row.e.offer.at)),
    }));
  }
  const inRange = (iso,from,to) => !!iso && day(iso)>=from && day(iso)<=to;
  function cohort(rows,from,to,closed) {
    return rows.filter(r => inRange(r.e.offer?.at,from,to) && (!closed || r.won || r.e.lost));
  }
  U.conversion = (days=180) => {
    const end = H.today();
    const set = cohort(journeys(),days?H.date(end,1-days):'',end,false);
    const deals = set.filter(r => r.won).length;
    return {interviews:set.length,deals,rate:percent(deals,set.length)};
  };

  U.conversionTrend = (count=11,span=3) => {
    const rows=journeys();
    return Array.from({length:count},(_,index)=>{
      const end=H.date(H.today(),index+1-count);
      const set=cohort(rows,H.date(end,1-span),end,false);
      return set.length?set.filter(r=>r.won).length/set.length:0;
    });
  };

  function detailModal(entry) {
    if (!entry || !H.admin(U.user) || entry.org !== U.s.org.id) return;
    const rows = [...entry.rows].sort((a,b) => String(b.at || '').localeCompare(a.at || ''));
    U.modal(entry.title, (entry.context?'<p class="small muted">'+esc(entry.context)+'</p>':'')+'<div class="hx-list">'+rows.map(({l,at,note,actor,go}) =>
      '<button class="hx-person" data-hx-go="'+esc(go || 'lead')+'" data-hx-id="'+esc(l.id)+'">'+
      U.avatar(l.name,36)+'<span><strong>'+esc(l.name)+'</strong><span class="small muted">'+
      esc(note || l.plan?.name || H.status[l.status])+(actor?' · '+esc(actor):'')+'</span></span>'+
      '<span class="small hx-when">'+fmt(at)+(at?.length>10?'<span class="muted">'+H.time(at).slice(11,16)+'</span>':'')+'</span>'+U.icon('chevron',16)+'</button>').join('')+'</div>');
  }
  const eventRows = (rows,stage,annotation) => rows.map(r => ({
    l:r.l,at:r.e[stage]?.at,actor:r.e[stage]?.actor,
    note:annotation ? annotation(r) : (stage === 'offer' ? 'Интервью проведено' : H.status[stage]),
  }));
  function metric(label,value,note,rows,tone='') {
    return '<button class="glass hx-metric '+tone+'" '+drill(label,rows)+'><span class="small">'+label+
      '</span><strong>'+value+'</strong><span class="muted small">'+note+'</span></button>';
  }
  function bar(label,data,denom,tail,shade,index=0,unit='') {
    const width = Math.min(100,100*data.length/(denom||1));
    return '<button class="hx-row" '+drill(label,data)+'><span>'+esc(label)+'</span><b>'+data.length+unit+'</b>'+
      '<span class="hx-track"><i style="--hx-bar:'+shade+';width:'+width+'%;animation-delay:'+index*35+'ms"></i></span>'+
      '<span class="small muted">'+tail+'</span></button>';
  }

  // Equal intervals avoid unequal widths for partial months. Each point opens
  // exactly the student records that contributed to it, also via keyboard.
  function trend(items,from,to,when,won,asDetail,mode='interview') {
    const days = Math.round((Date.parse(to)-Date.parse(from))/86400000)+1;
    const size = Math.max(1,Math.ceil(days/7));
    const buckets = [];
    for (let i=0;i<days;i+=size) {
      const begin = H.date(from,i), end=H.date(from,Math.min(i+size-1,days-1));
      const rows = items.filter(r => inRange(when(r),begin,end));
      const deals = rows.filter(won).length;
      const title = fmt(begin)+(begin===end?'':' – '+fmt(end));
      buckets.push({rows,deals,title,start:begin,rate:rows.length ? deals*100/rows.length : null});
    }
    const n = buckets.length;
    const x = i => 100*(i+.5)/n;
    const y = v => 108-v;
    const paths = [];
    let line = null;
    buckets.forEach((b,i) => {
      if (b.rate === null) {line=null; return;}
      if (!line) {line=[];paths.push(line);}
      line.push({x:x(i),y:y(b.rate)});
    });
    const gradient = 'hx-'+mode;
    const path = points => points.map(({x,y},i) => {
      if (!i) return 'M'+x+','+y;
      const prev=points[i-1],mid=(x+prev.x)/2;
      return 'C'+[mid,prev.y,mid,y,x,y].join(',');
    }).join(' ');
    const svg = '<svg aria-hidden="true" viewBox="0 0 100 116" preserveAspectRatio="none"><defs><linearGradient id="'+gradient+'" x1="0" x2="0" y1="0" y2="1">'+
      '<stop stop-color="#7856ec" stop-opacity=".32"/><stop offset="1" stop-color="#63e7dc" stop-opacity=".04"/></linearGradient></defs>'+
      [8,58,108].map(v => '<path d="M0,'+v+'H100" fill="none" stroke="#776ca9" stroke-opacity=".22" stroke-dasharray="4 5" vector-effect="non-scaling-stroke"/>').join('')+
      paths.map(segment => '<path fill="url(#'+gradient+')" d="'+path(segment)+' L'+segment.at(-1).x+',108 L'+segment[0].x+',108Z"/>'+
      '<path class="hx-trace" pathLength="1" fill="none" stroke="#7250dd" stroke-width="3" stroke-linejoin="round" vector-effect="non-scaling-stroke" d="'+path(segment)+'"/>').join('')+'</svg>';
    const legend = b => b.title + ' · '+b.deals+' из '+b.rows.length+' · '+percent(b.deals,b.rows.length);
    return '<div class="hx-trend"><div class="hx-key"><span>100 %</span><span>50 %</span><span>0 %</span></div>'+
      '<div class="hx-plot">'+svg+'<div class="hx-nodes">'+buckets.map((b,i) => '<button aria-label="'+legend(b)+'" data-hx-tip="'+legend(b)+'" '+
        drill(b.title,asDetail(b.rows))+'>'+(b.rate !== null?'<i style="top:'+100*y(b.rate)/116+'%"></i>':'')+
        '<span class="'+(i%2?'hx-odd':'')+'">'+fmt(b.start)+'</span></button>').join('')+
      '</div></div><output aria-live="polite">'+(items.length ? legend(buckets.findLast(b => b.rows.length)) : 'За выбранный период данных нет')+'</output></div>';
  }
  const dateRange = (from,to) => fmt(from)+(from.slice(0,4)!==to.slice(0,4)?' '+from.slice(0,4):'')+' – '+fmt(to)+' '+to.slice(0,4);
  const fraction = (n,d) => n+' из '+d+' · '+percent(n,d);
  const route = r => r.booked ? 'По записи' : 'Без записи';

  // The direct path skips booking. Its interviews count in completed interviews
  // and deals, never in attendance among leads with a prior booking.
  function funnelBars(created,range) {
    const items = Object.keys(stages).map(key => created.filter(r => key==='booked'?r.booked:r.e[key]));
    const context = 'По дате создания заявки · '+range;
    return '<div class="hx-bars hx-flow">'+Object.entries(stages).map(([key,label],i) => {
      const set=items[i], prev=items[i-1];
      const explain = r => key==='offer' ? route(r) : H.status[key];
      const size = created.length ? 100*set.length/created.length : 0;
      const leadCount = i ? prev.filter(r=>key==='booked'?r.booked:r.e[key]).length : set.length;
      const options = drill(label,eventRows(set,key,explain),context);
      const head = '<button class="hx-stage" '+options+'><span>'+label+'</span><strong>'+set.length+'</strong>'+
        '<span class="hx-track"><i style="--hx-bar:'+colors[i]+';width:'+size+'%;animation-delay:'+i*35+'ms"></i></span>'+
        (i && key!=='offer'?'<span class="small hx-ratio">'+fraction(leadCount,prev.length)+'</span>':'')+'</button>';
      if (key!=='offer') return head;
      const withBooking = set.filter(r=>r.booked), direct = set.filter(r=>!r.booked);
      return head+'<div class="hx-branches small">'+
        '<button '+drill('Интервью по записи',eventRows(withBooking,key,route),context)+'>'+
        '<span>'+withBooking.length+' из '+prev.length+' по записи</span><b>'+percent(withBooking.length,prev.length)+'</b></button>'+
        '<button '+drill('Интервью без записи',eventRows(direct,key,route),context)+'>'+
        '<span>'+direct.length+' без записи</span></button></div>';
    }).join('')+'</div>';
  }

  const duration = ms => {
    if (ms<1000) return 'менее 1 с';
    const sec=Math.round(ms/1000);
    if (sec<60) return sec+' с';
    if (sec<3600) return Math.floor(sec/60)+' мин'+(sec%60?' '+sec%60+' с':'');
    return Math.floor(sec/3600)+' ч'+(Math.floor(sec/60)%60?' '+Math.floor(sec/60)%60+' мин':'');
  };
  const median = values => {
    const sorted=values.sort((a,b)=>a-b),mid=Math.floor(sorted.length/2);
    return sorted.length%2?sorted[mid]:(sorted[mid-1]+sorted[mid])/2;
  };
  function workflow(interviews,rows,range,from,to) {
    const now=Date.now(), byId=new Map(rows.map(r=>[r.l.id,r]));
    const reopened=new Map(), queue=[];
    for (const e of U.s.events||[]) {
      if (e.type!=='interview' && e.type!=='study.review') continue;
      const r=byId.get(e.leadId), at=Date.parse(e.at);
      if (!r || !Number.isFinite(at) || at>now) continue;
      if (e.type==='interview' && r.e.offer && at>Date.parse(r.e.offer.at)) {
        const old=reopened.get(r.l.id);
        if (!old || at<Date.parse(old.at)) reopened.set(r.l.id,e);
      }
      if (e.type==='study.review' && inRange(e.at,from,to) && Number.isFinite(e.queueMs) && e.queueMs>=0)
        queue.push({l:r.l,actor:e.actor,at:e.at,value:e.queueMs,note:duration(e.queueMs)});
    }
    const context='По первому завершённому интервью · '+range;
    const elapsed=interviews.flatMap(r=>{
      const ms=Date.parse(r.e.offer.at)-Date.parse(r.e.interview?.at);
      return ms>=0?[{l:r.l,at:r.e.offer.at,value:ms,note:duration(ms)}]:[];
    });
    const edits=interviews.flatMap(r=>{
      const n=r.e.offer.manualEdits;
      return Number.isSafeInteger(n)&&n>=0?[{l:r.l,at:r.e.offer.at,value:n,note:'Правок · '+n}]:[];
    });
    const repeats=interviews.filter(r=>reopened.has(r.l.id)).map(r=>{
      const {at,actor}=reopened.get(r.l.id);
      return {l:r.l,at,actor,note:'Повторное интервью · предложение от '+fmt(r.e.offer.at)};
    });
    const measure=(label,sample,format,note=context)=>{
      const n=sample.length,detail=drill(label,sample,note);
      return '<button class="hx-pair" '+detail+'><span>'+label+'</span><span><b>'+
        (n?format(median(sample.map(r=>r.value))):'—')+'</b><span class="small muted">'+
        (n?'Замеров · '+n:'Нет замеров')+'</span></span></button>';
    };
    return '<details class="hx-work"><summary>Как проходит работа</summary><div class="hx-list">'+
      '<p class="small muted">'+context+'. Для времени и числа правок показаны медианы.</p>'+
      measure('От начала интервью до предложения',elapsed,duration)+
      measure('Ручные правки плана',edits,n=>n.toLocaleString('ru-RU'))+
      '<button class="hx-pair" '+drill('Повторно открывали интервью',repeats,context)+'>'+
      '<span>Вернулись к интервью после предложения</span><b>'+fraction(repeats.length,interviews.length)+'</b></button>'+
      '<p class="muted small">По дате проверки · '+range+'. Учитываем переходы из очереди преподавателя.</p>'+
      measure('От открытия очереди до просмотра ответа',queue,duration,'По дате проверки · '+range)+'</div></details>';
  }
  function funnel(rows,from,to) {
    const raw = cohort(rows,from,to,false);
    const interviews = cohort(rows,from,to,period.closed);
    const won = interviews.filter(r => r.won);
    const lost = interviews.filter(r => r.e.lost && !r.won);
    const pending = raw.filter(r => !r.won && !r.e.lost);
    const created = rows.filter(r => inRange(r.e.new?.at,from,to) && (!period.closed || r.e.deal || r.e.lost));
    const started = created.filter(r => r.e.learning);
    const done = started.filter(r => r.e.done);
    const dropped = created.filter(r => r.e.lost && !r.e.deal);
    const detailsFor = set => eventRows(set,'offer',r => r.won ? 'Сделка · '+fmt(r.e.deal.at) :
      r.e.lost ? (r.l.reason || 'Отказ') : 'Ожидаем решения');
    const rangeLabel = dateRange(from,to);
    const conversion = percent(won.length,interviews.length);
    const length = Math.round((Date.parse(to)-Date.parse(from))/86400000)+1;
    const prior = period.days && interviews.length ? cohort(rows,H.date(from,-length),H.date(from,-1),period.closed) : [];
    let comparison='';
    if (prior.length) {
      const previous=prior.filter(r=>r.won).length;
      const change=100*(won.length/interviews.length-previous/prior.length);
      const text=change.toLocaleString('ru-RU',{maximumFractionDigits:1,signDisplay:'exceptZero'})+' п. п.';
      const range=fmt(H.date(from,-length))+' – '+fmt(H.date(from,-1));
      comparison='<button class="hx-compare small" '+drill('Интервью · '+range,detailsFor(prior))+
        '><span class="tag '+(change>0?'green':change<0?'amber':'')+'">'+text+'</span><span>'+range+' · '+percent(previous,prior.length)+'</span></button>';
    }
    return '<div class="glass hx-hero"><div class="hx-kpi"><h3>Сделки после интервью</h3><span class="muted small">По дате первого завершённого интервью · '+rangeLabel+'</span><button class="hx-num" '+
      drill('Результаты интервью',detailsFor(interviews),'По дате первого завершённого интервью · '+rangeLabel)+'>'+conversion+'</button><p>'+
      'Сделки · '+won.length+'<br>Завершённые интервью · '+interviews.length+'</p>'+comparison+'<label class="hx-check"><input data-hx-closed type="checkbox" '+
      (period.closed?'checked':'')+'>Исключить открытые заявки</label></div>'+
      trend(interviews,from,to,r=>r.e.offer.at,r=>r.won,detailsFor)+'</div>'+
      '<div class="hx-metrics">'+metric('Сделки',won.length,'после интервью',eventRows(won,'deal'),'hx-ok')+
      metric('Отказы',lost.length,'после интервью',eventRows(lost,'lost',r => r.e.lost?.detail || r.l.reason || 'Причина не указана'))+
      metric('Ожидают решения',pending.length,period.closed?'вне расчёта':'в расчёте',detailsFor(pending))+'</div>'+
      '<div class="grid2"><section class="glass stack">'+heading('Воронка','По дате создания заявки · '+rangeLabel)+
      funnelBars(created,rangeLabel)+workflow(interviews,rows,rangeLabel,from,to)+'</section>'+
      '<div class="stack"><section class="glass stack">'+heading('Результаты программ',done.length+' из '+started.length+' завершили обучение · '+percent(done.length,started.length))+
      (started.length ? '<div class="hx-list">'+groups(started,r => r.l.plan?.name || 'Без названия').map(([name,set])=>{
        const passed = set.filter(r=>r.e.done).length;
        return '<button class="hx-pair" '+drill(name,eventRows(set,'learning',r => r.e.done ? 'Программа завершена' : H.status[r.l.status]))+
          '><span>'+esc(name)+'</span><span>'+passed+' из '+set.length+' · '+percent(passed,set.length)+'</span></button>';
      }).join('')+'</div>' : empty('Никто из этой группы ещё не начал учиться.'))+'</section>'+
      '<section class="glass stack">'+heading('Причины потерь','По заявкам этого периода до сделки.')+
      (dropped.length ? '<div class="hx-list">'+groups(dropped,r => r.e.lost?.detail || r.l.reason || 'Не указана').map(([label,set]) =>
        '<button class="hx-pair" '+drill(label,eventRows(set,'lost'))+'><span>'+esc(label)+'</span><span>'+set.length+' · '+percent(set.length,dropped.length)+'</span></button>').join('')+
        '</div>' : empty('Нет отказов до сделки.'))+'</section></div></div>'+
      '<p class="small muted">Конверсия и график учитывают первое завершённое интервью по каждой заявке в выбранном периоде. Сделка может состояться позднее. Воронка, завершения и потери сгруппированы по дате создания заявки. Открытые заявки ещё не дошли до сделки или отказа.</p>';
  }

  function capacity() {
    const start = H.date(H.today(),period.range);
    const end = H.date(start,6);
    const slots = [], overdue = [], draft = [], gaps = [];
    const bookings = U.s.leads.flatMap(l => l.lessons || []);
    const teacherIds = new Set(U.s.teachers.map(t => t.id));
    const subjects = new Map(U.programs().map(p => [p.id,p.name]));
    const upcoming = new Map();
    for (const l of U.s.leads) {
      if (l.status === 'lost') continue;
      const validPlan = l.plan?.topics?.length && l.plan.start && l.plan.end && l.plan.slots?.length;
      const pending = validPlan && !l.lessons?.length && ['offer','interview','deal'].includes(l.status);
      const lessons = pending ? H.schedule(l.plan,U.s.teachers,bookings,l.id).lessons : (l.lessons || []);
      if (l.status==='learning') for (const w of l.weeks || []) {
        if (w.end>=H.today()) continue;
        const recorded=(l.selfStudy || []).find(r=>r.start===w.start)?.hours || 0;
        const hours=w.self-recorded;
        if (hours>0) overdue.push({l,at:w.end,hours,go:'study',note:'Самостоятельная работа · '+hours+' ч'});
      }
      for (const x of lessons) {
        if (x.reserve || (l.status === 'done' && !x.done)) continue;
        const topic = l.plan?.topics?.find(t=>t.id===x.topicId);
        const row = {l, x, at:x.date, go:pending ? 'interview' : 'schedule',
          subject:subjects.get(topic?.programId) || l.plan?.name || 'Без направления',
          note:x.hour+':00 · '+(topic?.name || 'Занятие')+(pending?' · проект':'')};
        if (!pending && x.date < H.today() && !x.done && l.status === 'learning') overdue.push(row);
        if (!teacherIds.has(x.teacherId) && !x.done) gaps.push(row);
        if (x.date<start || x.date>end) continue;
        if (pending) {
          if (!x.teacherId) draft.push(row);
        } else {
          slots.push(row);
          if (!upcoming.has(l.id)) upcoming.set(l.id,[]);
          upcoming.get(l.id).push(row);
        }
      }
    }
    const open = slots.filter(r => !teacherIds.has(r.x.teacherId) && !r.x.done);
    const unstaffed = [...upcoming.values()].filter(set => set.every(r=>!teacherIds.has(r.x.teacherId))).map(set=>set[0]);
    const assigned = slots.filter(r => teacherIds.has(r.x.teacherId));
    const needs = [...open,...draft];
    const team = U.s.teachers.map(t => {
      const set = assigned.filter(r=>r.x.teacherId === t.id);
      const total = new Set(t.slots).size;
      const done = set.filter(r=>r.x.done).length;
      return {t,set,total,done,load:total?set.length/total:0};
    }).sort((a,b)=>b.load-a.load);
    return '<div class="between"><div class="row"><strong>'+fmt(start)+' – '+fmt(end)+'</strong><span class="small muted">МСК</span></div>'+
      '<div class="row"><button class="btn sm" data-hx-range="'+(period.range-7)+'">Ранее</button><button class="btn sm" data-hx-range="0">Сегодня</button>'+
      '<button class="btn sm" data-hx-range="'+(period.range+7)+'">Позже</button></div></div>'+
      '<div class="hx-metrics">'+metric('Назначено',assigned.length+' ч',countStudents(assigned)+' уч. · '+assigned.filter(r=>r.x.done).length+' ч проведено',assigned)+
      metric('Нужно назначить',open.length+' ч',unstaffed.length+' уч. без преподавателя',open,open.length?'hx-alert':'hx-ok')+
      metric('Дефицит в проектах',draft.length+' ч',countStudents(draft)+' уч. на согласовании',draft,draft.length?'hx-alert':'')+'</div>'+
      '<div class="grid2"><section class="glass stack">'+heading('Загрузка команды','Часы занятий относительно доступных окон на неделю. Резерв исключён.')+
      (team.length ? '<div class="hx-list">'+team.map(({t,set,total,done,load})=>'<button class="hx-team" '+drill(t.name,set)+'>'+
        U.avatar(t.name,38)+'<span><strong>'+esc(t.name)+'</strong><span class="hx-track"><i style="width:'+Math.min(100,100*load)+'%;--hx-bar:'+(load>1?'#d18434':'#7862e7')+'"></i></span>'+
        '<span class="small muted">'+done+' ч проведено · '+countStudents(set)+' уч.</span></span>'+
        '<span><b>'+percent(set.length,total)+'</b><span class="small muted">'+set.length+' из '+total+' ч</span></span></button>').join('')+'</div>' :
        empty('Добавьте преподавателей и укажите доступные часы.'))+'</section>'+
      '<div class="stack"><section class="glass stack">'+heading('Дефицит по направлениям','Без назначения в расписании и в проектах интервью.')+
      (needs.length ? '<div class="hx-bars">'+groups(needs,r=>r.subject).map(([name,set],i)=>bar(name,set,needs.length,countStudents(set)+' уч.','#d99044',i,' ч')).join('')+
      '</div>' : empty('Для всех занятий этой недели есть преподаватели.'))+
      (unstaffed.length ? '<button class="btn sm" '+drill('Без преподавателя',unstaffed)+'>Ученики без назначения · '+unstaffed.length+'</button>' : '')+
      '</section><section class="glass stack">'+heading('Отставание на сегодня','Занятия без отчётов и невыполненные часы самостоятельной работы за прошедшие недели.')+
      (overdue.length ? '<div class="hx-list">'+groups(overdue,r=>r.l.id).map(([,set])=>
        '<button class="hx-pair" '+drill(set[0].l.name,set)+'><span>'+esc(set[0].l.name)+'</span><span class="tag amber">'+set.reduce((n,r)=>n+(r.hours||1),0)+' ч</span></button>').join('')+'</div>' :
        empty('Просроченных часов нет.'))+'</section></div></div>'+
      (gaps.length?'<section class="glass stack">'+heading('Все часы без назначения','За весь срок активных маршрутов и проектов расписания.')+
        '<div class="hx-list">'+groups(gaps,r=>r.subject).map(([name,set])=>
        '<button class="hx-pair" '+drill(name,set)+'><span>'+esc(name)+'</span><span>'+countStudents(set)+' уч. · '+set.length+' ч</span></button>'
      ).join('')+'</div></section>':'');
  }

  const status = o => o.dealAt ? 'Сделка' : o.declinedAt ? 'Отказ' : o.acceptedAt ? 'Принято' : 'Ожидает ответа';
  function sales(from,to) {
    const rows = U.s.offers.filter(o => inRange(o.created,from,to) && U.lead(o.leadId));
    const agreed = rows.filter(o=>o.acceptedAt);
    const sold = rows.filter(o=>o.dealAt);
    const salesRows = set => set.map(o=>({l:U.lead(o.leadId),note:o.name+' · '+status(o),at:o.created,actor:o.author}));
    function salesTable(list) {
      return '<div class="hx-list">'+list.map(([label,set])=>{
        const yes = set.filter(o=>o.acceptedAt).length, deals=set.filter(o=>o.dealAt).length;
        return '<button class="hx-pair" '+drill(label,salesRows(set))+'><span>'+esc(label)+'<span class="muted small">'+set.length+' предложено · '+yes+' принято · '+deals+' сделок</span></span><b>'+
          percent(deals,set.length)+'</b></button>';
      }).join('')+'</div>';
    }
    const declined = rows.filter(o=>o.declinedAt);
    const waiting = rows.filter(o=>!o.acceptedAt&&!o.declinedAt);
    return '<section class="glass hx-hero"><div class="hx-kpi"><h3>Конверсия предложений</h3><button class="hx-num" '+drill('Дополнительные сделки',salesRows(sold))+'>'+
      percent(sold.length,rows.length)+'</button><p>Доля сделок среди предложений, сделанных за период.</p></div>'+
      trend(rows,from,to,o=>o.created,o=>o.dealAt,salesRows,'offers')+'</section>'+
      '<div class="hx-metrics">'+metric('Предложено',rows.length,'Учеников · '+new Set(rows.map(o=>o.leadId)).size,salesRows(rows))+
      metric('Принято',agreed.length,percent(agreed.length,rows.length)+' от предложенных',salesRows(agreed))+
      metric('Сделки',sold.length,percent(sold.length,agreed.length)+' от принятых',salesRows(sold),'hx-ok')+'</div>'+
      '<div class="grid2"><section class="glass stack">'+heading('По объёму программы')+
      salesTable(Object.entries(kinds).map(([kind,label])=>[label,rows.filter(o=>o.kind===kind)]))+
      heading('Как выбрали программу')+salesTable([['Рекомендация ХОД',rows.filter(o=>o.source==='auto')],['Вручную',rows.filter(o=>o.source!=='auto')]])+'</section>'+
      '<section class="glass stack">'+heading('Программы и материалы')+(rows.length?salesTable(groups(rows,o=>o.name)):empty('Пока нет дополнительных предложений.'))+
      '<div class="row"><button class="btn sm" '+drill('Без ответа',salesRows(waiting))+'>Без ответа · '+waiting.length+'</button>'+
      '<button class="btn sm" '+drill('Отказы',salesRows(declined))+'>Отказы · '+declined.length+'</button></div></section></div>';
  }

  U.analytics = () => {
    details=[];
    if (!H.admin(U.user)) return empty('Аналитика доступна руководителю и администратору.');
    const end = period.days===-1 ? period.to : H.today();
    const rows = journeys();
    const start = period.days===-1 ? period.from : period.days ? H.date(end,1-period.days) : [
      end,...rows.map(r=>r.e.new?.at || r.e.offer?.at).filter(Boolean).map(day),...U.s.offers.map(o=>day(o.created))
    ].sort()[0];
    return '<div class="stack hx"><div class="between"><div class="tabs">'+Object.entries({
      funnel:'Воронка',capacity:'Команда',sales:'Допродажи'
    }).map(([id,label])=>'<button data-hx-tab="'+id+'" class="'+(period.tab===id?'active':'')+'" aria-pressed="'+(period.tab===id)+'">'+label+'</button>').join('')+
      '</div>'+(period.tab!=='capacity' ? '<div class="row"><button class="btn sm" data-hx-dates-open aria-label="Выбрать даты">'+U.icon('calendar',15)+dateRange(start,end)+'</button><select aria-label="Период аналитики" data-hx-days>'+
        [[30,'30 дней'],[90,'90 дней'],[180,'180 дней'],[365,'365 дней'],[0,'Всё время'],[-1,'Свой период']].map(([value,label])=>
          '<option value="'+value+'" '+(period.days===value?'selected':'')+'>'+label+'</option>').join('')+'</select></div>':'')+'</div>'+
      (period.tab==='capacity'?capacity():period.tab==='sales'?sales(start,end):funnel(rows,start,end))+'</div>';
  };

  function dateDialog() {
    const today=H.today();
    const panel=U.modal('Свой период','<form class="stack" data-hx-dates><div class="grid2">'+
      '<label>С даты<input type="date" min="2000-01-01" max="'+today+'" name="from" value="'+(period.from||H.date(today,-29))+'" required></label>'+
      '<label>По дату<input type="date" min="2000-01-01" max="'+today+'" name="to" value="'+(period.to||today)+'" required></label></div>'+
      '<p class="small muted">Обе даты входят в период. Сделки учитываются и после его окончания.</p>'+
      '<button type="submit" class="btn primary">Применить</button></form>');
    panel.querySelector('[data-hx-dates]').addEventListener('submit',e=>{
      e.preventDefault();
      const {from,to}=Object.fromEntries(new FormData(e.target));
      if (!H.validDate(from) || !H.validDate(to) || from>to || to>today) {
        U.toast('Проверьте границы периода');return;
      }
      Object.assign(period,{days:-1,from,to});
      U.close(); U.render();
    });
  }

  // A recommendation is a draft until a staff member explicitly offers it.
  // Acceptance and closing a deal are separate, auditable transitions.
  U.offers = l => {
    if (!l) return '';
    const list=(U.s.offers || []).filter(o=>o.leadId===l.id).sort((a,b)=>b.created.localeCompare(a.created));
    const admin=H.admin(U.user);
    const student=U.user.role==='student' && U.user.id===l.id;
    const assigned=U.user.role==='teacher' && (l.leadTeacher===U.user.id || l.lessons.some(x=>x.teacherId===U.user.id));
    const canCreate=(admin || assigned) && ['offer','deal','learning','done'].includes(l.status);
    if (!list.length && !canCreate) return '';
    const options=canCreate?H.recommend(U.s,l):[];
    const choice = (source,label,symbol) => '<button type="button" class="btn sm" data-hx-create="'+source+'" data-hx-id="'+esc(l.id)+'">'+U.icon(symbol,16)+label+'</button>';
    return '<section class="glass stack hx-offers"><div class="between"><h3>Дополнительные программы</h3>'+
      (canCreate?'<div class="row">'+(options.length?choice('auto','Рекомендации · '+options.length,'sparkles'):'')+
        choice('manual','Своё предложение','plus')+'</div>':'')+'</div>'+
      (list.length ? list.map(o=>{
        const final = o.dealAt || o.declinedAt;
        const act = (type,label,primary='') => '<button type="button" class="btn sm '+primary+'" data-hx-response="'+type+'" data-hx-id="'+esc(l.id)+
          '" data-hx-offer="'+esc(o.id)+'">'+label+'</button>';
        const steps = [[o.created, o.source === 'auto' ? 'Рекомендация ХОД' : 'Предложено',o.author],
          [o.acceptedAt,'Принято',o.answeredBy],[o.declinedAt,'Отказ',o.answeredBy],[o.dealAt,'Сделка',o.closedBy]].filter(([time])=>time);
        return '<article class="hx-offer"><div class="between"><strong>'+esc(o.name)+'</strong><span class="tag '+(o.dealAt || o.acceptedAt?'green':o.declinedAt?'':'amber')+'">'+status(o)+'</span></div>'+
          '<div class="small muted">'+esc(kinds[o.kind])+(o.hours?' · '+esc(o.hours)+' ч':'')+'</div><p>'+esc(o.reason)+'</p>'+
          '<div class="hx-history small muted">'+steps.map(([at,n,a])=>'<span>'+fmt(at)+' · '+n+(a?' · '+esc(a):'')+'</span>').join('')+'</div>'+
          (!final && !o.acceptedAt && (admin || student) ? '<div class="row">'+
            act('accept',student?'Принять':'Ученик согласился','primary')+act('decline',student?'Отказаться':'Ученик отказался')+'</div>' :
            !final && o.acceptedAt && admin ? act('deal','Подтвердить сделку','primary'):'')+'</article>';
      }).join('') : empty('Выберите подходящее продолжение обучения. Ученик увидит только отправленные предложения.'))+
      '</section>';
  };

  function newOffer(l,source) {
    const auto=source==='auto';
    const options=H.recommend(U.s,l);
    const fields = auto ? '<label>Продолжение программы<select name="choice">'+Object.entries(kinds).map(([kind,label])=>{
      const list = options.map((o,i)=>o.kind===kind?'<option value="'+i+'">'+esc(o.name)+' · '+o.hours+' ч</option>':'').join('');
      return list ? '<optgroup label="'+label+'">'+list+'</optgroup>' : '';
    }).join('')+'</select></label><div class="hx-summary" aria-live="polite"></div>' :
      '<label>Тип предложения<select name="kind">'+Object.entries(kinds).map(([k,label])=>'<option value="'+k+'">'+label+'</option>').join('')+'</select></label>'+
      '<div class="hx-inputs"><label>Название<input name="name" maxlength="140" required></label><label>Часы<input type="number" name="hours" step="1" min="1" max="3000" required></label></div>'+
      '<label>Как это поможет ученику<textarea name="reason" maxlength="800" rows="4" required></textarea></label>';
    const body = U.modal(auto?'Рекомендации ХОД':'Своё предложение','<form class="stack" data-hx-form><div class="small muted">'+esc(l.name)+
      (l.goal?' · '+esc(l.goal):'')+'</div>'+fields+
      '<p class="muted small">Предложение появится в кабинете ученика. Текущая программа и расписание сохранятся.</p>'+
      '<button class="btn primary" type="submit">'+U.icon('send')+'Отправить ученику</button></form>');
    const form=body.querySelector('[data-hx-form]');
    if (auto) {
      const choice=form.elements.choice;
      const preview=()=>{
        const item=options[choice.value];
        form.querySelector('.hx-summary').innerHTML='<span class="tag">'+esc(kinds[item.kind])+'</span><h3>'+esc(item.name)+
          ' · '+item.hours+' ч</h3><p>'+esc(item.reason)+'</p>';
      };
      choice.addEventListener('change',preview);
      preview();
    }
    form.addEventListener('submit',async e=>{
      e.preventDefault();
      const submit=form.querySelector('[type="submit"]');
      if (submit.disabled) return;
      const data=Object.fromEntries(new FormData(form));
      const item=auto?options[data.choice]:{...data,hours:Number(data.hours)};
      submit.disabled=true;
      try {
        await U.send({type:'offer.create',leadId:l.id,source,kind:item.kind,name:item.name,hours:item.hours,...(!auto?{reason:item.reason}:{})});
        U.close();
        U.toast('Предложение отправлено');
      } catch {submit.disabled=false;}
    });
  }
  function confirmResponse(el) {
    const type=el.dataset.hxResponse;
    const offer=U.s.offers.find(o=>o.id===el.dataset.hxOffer);
    if (!offer) return;
    const label={accept:'Принять предложение',decline:'Подтвердить отказ',deal:'Подтвердить сделку'}[type];
    const note=type==='deal' ? 'Сделка будет учтена в аналитике дополнительных программ.' :
      'Ответ сохранится в истории предложений. Текущий учебный план останется без изменений.';
    const body=U.modal(label,'<div class="stack"><strong>'+esc(offer.name)+'</strong><p>'+note+
      '</p><button data-hx-confirm type="button" class="btn primary">'+label+'</button></div>');
    const submit=body.querySelector('[data-hx-confirm]');
    submit.addEventListener('click',async()=>{
      submit.disabled=true;
      try {
        await U.send({type:'offer.'+type,leadId:el.dataset.hxId,offerId:offer.id});
        U.close();
        U.toast('Сохранено');
      } catch {submit.disabled=false;}
    });
  }
  document.addEventListener('click',e=>{
    if (e.target.closest('.metric[data-go="analytics"]')) Object.assign(period,{tab:'funnel',days:30,closed:false});
  },true);
  document.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if (!b) return;
    const d=b.dataset;
    if (d.hxDetail!==undefined) detailModal(details[+d.hxDetail]);
    else if (d.hxDatesOpen!==undefined) dateDialog();
    else if (d.hxTab) {period.tab=d.hxTab;U.render();}
    else if (d.hxRange!==undefined) {period.range=+d.hxRange;U.render();}
    else if (d.hxGo) U.go(d.hxGo,d.hxId);
    else if (d.hxCreate) newOffer(U.lead(d.hxId),d.hxCreate);
    else if (d.hxResponse) confirmResponse(b);
  });
  document.addEventListener('change',e=>{
    if (e.target.matches('[data-hx-days]')) {
      if (+e.target.value===-1) {e.target.value=period.days;dateDialog();}
      else {period.days=+e.target.value;U.render();}
    }
    else if (e.target.matches('[data-hx-closed]')) {period.closed=e.target.checked;U.render();}
  });
  for (const event of ['pointerover','focusin']) document.addEventListener(event,e=>{
    const b=e.target.closest('[data-hx-tip]');
    if (b) b.closest('.hx-trend').querySelector('output').textContent=b.dataset.hxTip;
  });
})();
