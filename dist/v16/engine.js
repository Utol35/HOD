;(() => {
  'use strict';
  const {H} = globalThis;
  const validDate = s => typeof s === 'string' && /^20\d\d-\d\d-\d\d$/.test(s) &&
    Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0,10) === s;
  const allowedSlot = k => typeof k === 'string' && /^[0-6]-(?:[0-9]|1[0-9]|2[0-3])$/.test(k);
  const slotKey = (date,hour) => H.weekday(date) + '-' + hour;
  const cmp = (a,b) => a.date.localeCompare(b.date) || a.hour - b.hour;
  const inWeek = (w,date) => w.start <= date && w.end >= date;
  const eligible = (t,p,topic) => t.programs.includes(topic.programId || p.programId);
  const blocked = (p,date) => (p.breaks || []).includes(date) ||
    (p.curve === 'exam' && date > H.date(p.end,-7));
  const fullTime = (date,hour) => date + ' · ' + String(hour).padStart(2,'0') + ':00';
  const signed = (date,hour,id) => date + '|' + hour + '|' + id;
  const busyKeys = bookings => new Set(bookings.filter(b=>b.teacherId && !b.reserve)
    .map(b=>signed(b.date,b.hour,b.teacherId)));
  const countDays = (a,b) => Math.round((Date.parse(b)-Date.parse(a))/86400000)+1;
  const curves = {
    flat: () => 1,
    up: x => .6+.8*x,
    down: x => 1.4-.8*x,
    wave: (x,i) => [1,1.3,1,.7][i%4],
    adapt: x => .55+.65*Math.min(1,x*2),
    exam: x => .8+.55*x-.55*Math.max(0,5*x-4),
    manual: () => 1
  };
  function setCapacities(p,weeks) {
    const active = weeks.filter(w=>w.days);
    const shape = active.map((_,i)=>curves[p.curve || 'flat'](active.length===1 ? .5 : i/(active.length-1),i));
    const mean = shape.reduce((a,b)=>a+b,0) / (active.length || 1);
    let exact = 0;
    weeks.forEach((w,i)=>{
      let quantity = 0;
      if (w.days) {
        const old = Math.round(exact);
        exact += p.weekly*shape[active.indexOf(w)]/mean;
        quantity = p.curve==='manual' ? (p.manual[i] || 0) : Math.round(exact)-old;
      }
      w.capacity = Math.min(84,quantity,12*w.days);
    });
  }
  // Within one week choose an ordered subsequence of the learner's slots.
  // Minimise uncovered hours first, then favour the requested teacher, then earlier hours.
  function assign(p,sessions,windows,teachers,busy,load) {
    const n=sessions.length, m=windows.length;
    if (!n) return [];
    const options = windows.map(({date,hour}) => teachers.filter(t=>
      t.slots.includes(slotKey(date,hour)) && !busy.has(signed(date,hour,t.id))));
    const rank = (a,b) => Number(b.id===p.preferred)-Number(a.id===p.preferred)
      || (load.get(a.id)||0)-(load.get(b.id)||0) || b.experience-a.experience;
    const score = Array.from({length:n+1},()=>new Float64Array(m+1));
    const pick = Array.from({length:n},()=>Array(m));
    for(let i=n-1;i>=0;i--) {
      score[i][m]=Infinity;
      for(let j=m-1;j>=0;j--) {
        const best = options[j].filter(t=>eligible(t,p,sessions[i])).sort(rank)[0];
        const cost = score[i+1][j+1]+(!best ? 100000 : p.preferred && best.id!==p.preferred ? 250 : 0);
        if (cost<=score[i][j+1]) {
          score[i][j]=cost;
          pick[i][j]=best?.id || '';
        } else score[i][j]=score[i][j+1];
      }
    }
    const items=[];
    for(let j=0;j<m&&items.length<n;j++) {
      const id=pick[items.length][j];
      if (id===undefined) continue;
      const topic=sessions[items.length];
      items.push({...windows[j],teacherId:id,topicId:topic.id});
      if(id) load.set(id,(load.get(id)||0)+1);
    }
    return items;
  }
  // Find near-term, non-conflicting windows, including ones outside the original
  // availability. They are suggestions only, never automatic reservations.
  function optionsFor(p,topic,teachers,bookings,lessons,from,hour=12,days=28) {
    const busy=busyKeys(bookings), used=new Set(lessons.filter(b=>!b.reserve).map(b=>signed(b.date,b.hour,'')));
    const pool=teachers.filter(t=>eligible(t,p,topic)), choices=[];
    const now=H.time(), today=now.slice(0,10), currentHour=Number(now.slice(11,13));
    const reserves=new Set(lessons.filter(b=>b.reserve).map(b=>signed(b.date,b.hour,'')));
    for(let d=0;d<days;d++){
      const date=H.date(from,d);
      if (date<=p.end && blocked(p,date)) continue;
      for (let h=0;h<24;h++) {
        if(date===today && h<=currentHour) continue;
        const key=signed(date,h,'');
        if (used.has(key)) continue;
        const teacher=pool.find(t=>t.slots.includes(slotKey(date,h))&&!busy.has(signed(date,h,t.id)));
        if(teacher) choices.push({date,hour:h,teacherId:teacher.id,name:teacher.name,reserve:reserves.has(key),
          authorized:p.slots.includes(slotKey(date,h))||reserves.has(key),distance:d*24+Math.abs(h-hour)});
      }
      if(choices.length>=12 && d>=6) break;
    }
    return choices.sort((a,b)=>a.distance-b.distance);
  }
  function schedule(p,teachers=[],bookings=[],leadId='',probe=false) {
    const out={lessons:[],weeks:[],issues:[],missing:0,deficit:0,alternatives:[],leadTeacher:''};
    const {issues,weeks,lessons,alternatives}=out;
    if (!p?.topics?.length || !Array.isArray(p.topics)) {
      issues.push('Выберите темы программы.'); return out;
    }
    const seen=new Set(), units=[];
    for(const t of p.topics) {
      if(!t?.id || seen.has(t.id) || !Number.isInteger(t.hours) || t.hours<1 || t.hours>1000 ||
        !Number.isInteger(t.live) || t.live<1 || t.live>t.hours || units.length+t.hours>10000) {
        issues.push('Проверьте часы и повторы тем. У каждой темы должно быть занятие с преподавателем.'); return out;
      }
      if(!Array.isArray(t.requires)||!t.requires.every(k=>seen.has(k))) {
        issues.push('Сначала добавьте и поставьте выше необходимые темы для «'+t.name+'».'); return out;
      }
      seen.add(t.id);
      for(let i=0;i<t.hours;i++) units.push({topic:t,live:Math.ceil((i+1)*t.live/t.hours)>Math.ceil(i*t.live/t.hours)});
    }
    out.missing=units.length;
    if(!validDate(p.start)||!validDate(p.end)||p.end<p.start||countDays(p.start,p.end)>730)
      issues.push('Выберите срок от 1 до 730 дней.');
    if(!Number.isInteger(p.weekly)||p.weekly<1||p.weekly>84) issues.push('Укажите от 1 до 84 часов в неделю.');
    if(!Object.hasOwn(curves,p.curve || 'flat') || (p.curve==='manual'&&
      (!Array.isArray(p.manual)||p.manual.length>105||!p.manual.every(v=>Number.isInteger(v)&&v>=0&&v<=84))))
      issues.push('Проверьте профиль нагрузки и часы каждой недели.');
    if(p.breaks!=null&&(!Array.isArray(p.breaks)||p.breaks.length>730||!p.breaks.every(validDate))) issues.push('Проверьте даты перерывов.');
    const windows=[...(Array.isArray(p.slots)?p.slots:[]),...(Array.isArray(p.reserve)?p.reserve:[])];
    if(!Array.isArray(p.slots)) issues.push('Выберите основные часы на календаре.');
    if((p.reserve!=null&&!Array.isArray(p.reserve))||windows.length>168||!windows.every(allowedSlot)||new Set(windows).size!==windows.length)
      issues.push('Основные и резервные слоты не должны пересекаться.');
    if (issues.length) return out;
    const available=[], spare=[], regular=new Set(p.slots), reserve=new Set(p.reserve);
    const now=H.time(), today=now.slice(0,10), currentHour=Number(now.slice(11,13));
    for(let i=0,date=p.start;date<=p.end;date=H.date(p.start,++i)) {
      if(i%7===0) {
        weeks.push({start:date,end:H.date(date,6)<p.end?H.date(date,6):p.end,
          days:0,hours:0,live:0,self:0,reserve:0,capacity:0,topics:[]});
        available.push([]);spare.push([]);
      }
      if(blocked(p,date)) continue;
      weeks.at(-1).days++;
      const day=H.weekday(date);
      for(let hour=0;hour<24;hour++) {
        if(p.start===today && date===today && hour<=currentHour) continue;
        const key=day+'-'+hour;
        if(regular.has(key)) available.at(-1).push({date,hour});
        if(reserve.has(key)) spare.at(-1).push({date,hour});
      }
    }
    if(spare.reduce((n,week)=>n+week.length,0)+units.filter(x=>x.live).length>1500) {
      issues.push('Слишком много встреч. Сократите резерв или разделите маршрут на этапы до 1500 встреч.'); return out;
    }
    setCapacities(p,weeks);
    const capacity=weeks.reduce((a,b)=>a+b.capacity,0);
    // Bounds from the deadline backwards keep enough live windows for future
    // dependencies. Inside the bounds distribute work along the chosen curve.
    let cursor=units.length;
    const required=[];
    for(let i=weeks.length-1;i>=0;i--) {
      required[i]=cursor;
      let free=available[i].length;
      for(let take=0;cursor&&take<weeks[i].capacity;take++) {
        if(units[cursor-1].live && free--<=0) break;
        cursor--;
      }
    }
    // A zero cursor means the ordered units can fit before the deadline. A
    // preview probe needs no identifiers, calendar mutations or teacher search.
    if(probe) return cursor===0;
    const windowsTotal=available.reduce((n,list,i)=>n+Math.min(list.length,weeks[i].capacity),0);
    const liveTotal=units.filter(x=>x.live).length;
    out.fit={capacity,windows:windowsTotal,shortfall:Math.max(0,units.length-capacity),
      windowShortfall:Math.max(0,liveTotal-windowsTotal)};
    const previous=bookings.filter(b=>!leadId||b.leadId!==leadId);
    const busy=busyKeys(previous), load=new Map();
    let consumed=0,sumCapacity=0;
    const unassigned=[];
    for(let i=0;i<weeks.length;i++) {
      const w=weeks[i], planned=[];
      sumCapacity+=w.capacity;
      const target=Math.max(required[i],Math.round(units.length*sumCapacity/(capacity||1)));
      while (consumed<target && consumed<units.length && w.hours<w.capacity) {
        const {topic,live}=units[consumed];
        if(live && planned.length>=available[i].length) break;
        let entry=w.topics.at(-1);
        if(entry?.topicId!==topic.id) {
          entry={topicId:topic.id,hours:0,live:0,self:0};
          w.topics.push(entry);
        }
        if(live) {planned.push(topic); w.live++;entry.live++;}
        else {w.self++;entry.self++;}
        w.hours++;entry.hours++;consumed++;
      }
      const add=(item,isReserve)=>lessons.push({id:H.id(),leadId,topicId:'',teacherId:'',reserve:isReserve,done:false,approved:[],...item});
      for(const assigned of assign(p,planned,available[i],teachers,busy,load)) {
        add(assigned,false);
        if(!assigned.teacherId) unassigned.push(lessons.at(-1));
      }
      if(w.capacity) for(const window of spare[i]) {add(window,true);w.reserve++;}
    }
    // A weekly independent task may exchange places with an uncovered hour
    // of the *same* topic. Keep both weekly totals and topic ordering intact.
    if(unassigned.length && teachers.length) {
      const byWeek=weeks.map(w=>lessons.filter(x=>!x.reserve && inWeek(w,x.date)));
      // Each successful pass fills a new hour. Keep the optional refinement
      // bounded for long plans where no specialist covers any of the windows.
      let refinementBudget=100000;
      const order=new Map(p.topics.map((t,i)=>[t.id,i]));
      for(const missing of unassigned) {
        if(refinementBudget<=0) break;
        if(missing.teacherId)continue;
        const t=p.topics[order.get(missing.topicId)];
        const pool=teachers.filter(person=>eligible(person,p,t));
        if(!pool.length)continue;
        const index=weeks.findIndex(w=>inWeek(w,missing.date));
        const candidates=weeks.map((w,i)=>({i,w,part:w.topics.find(k=>k.topicId===t.id)}))
          .filter(({i,part})=>i!==index && part?.self && byWeek[i].length<available[i].length)
          .sort((a,b)=>Math.abs(index-a.i)-Math.abs(index-b.i));
        for (const {i,w,part} of candidates) {
          refinementBudget-=Math.max(1,byWeek[i].length)*available[i].length;
          if(refinementBudget<0)break;
          if(!available[i].some(win=>pool.some(t=>t.slots.includes(slotKey(win.date,win.hour)) && !busy.has(signed(win.date,win.hour,t.id)))))continue;
          const trial=[...byWeek[i],missing].sort((a,b)=>order.get(a.topicId)-order.get(b.topicId));
          const counts=new Map(load);
          for(const x of byWeek[i]) if(x.teacherId)counts.set(x.teacherId,counts.get(x.teacherId)-1);
          const proposed=assign(p,trial.map(x=>p.topics[order.get(x.topicId)]),available[i],teachers,busy,counts);
          if(proposed.length!==trial.length || proposed.some((x,j)=>!x.teacherId&&(trial[j]===missing||trial[j].teacherId)))continue;
          const original=weeks[index].topics.find(q=>q.topicId===t.id);
          byWeek[index].splice(byWeek[index].indexOf(missing),1);
          proposed.forEach((x,j)=>Object.assign(trial[j],x));
          byWeek[i]=trial;
          load.clear();
          for(const [id,count] of counts)if(count)load.set(id,count);
          weeks[index].live--;weeks[index].self++;original.live--;original.self++;
          w.live++;w.self--;part.live++;part.self--;
          break;
        }
      }
    }
    lessons.sort(cmp);
    out.missing=units.length-consumed;
    out.deficit=unassigned.filter(x=>!x.teacherId).length;
    out.leadTeacher=(p.preferred && load.has(p.preferred) ? p.preferred : [...load].sort((a,b)=>b[1]-a[1])[0]?.[0]) || '';
    if(out.missing) {
      // A shortage in the weekly budget is independent of the number of
      // unallocated live lessons. Never silently consume backup windows.
      if(out.fit.shortfall) {
        issues.push('До срока не хватает '+out.fit.shortfall+' ч нагрузки.');
        alternatives.push('До '+p.end+' помещается '+capacity+' из '+units.length+' ч.'+
          (p.curve==='manual'?' Измените часы вручную или продлите срок.':' Измените срок или часы в неделю.'));
      } else if(!p.slots.length) {
        issues.push('Выберите основные часы на календаре.');
      } else if(out.fit.windowShortfall) {
        issues.push('Не хватает окон для занятий · '+out.fit.windowShortfall+' ч.');
        alternatives.push('Доступно '+windowsTotal+' из '+liveTotal+' ч с преподавателем. Выберите дополнительные часы или продлите срок.');
      } else {
        issues.push('Не удаётся сохранить порядок тем.');
        alternatives.push('Перераспределите основные окна между неделями или продлите срок.');
      }
    }
    if(out.deficit && !out.missing) {
      const first=unassigned.find(x=>!x.teacherId), topic=p.topics.find(t=>t.id===first.topicId);
      const options=optionsFor(p,topic,teachers,previous,lessons,first.date,first.hour);
      if(options.length) alternatives.push(...options.slice(0,3).map(opt=>topic.name+' · '+fullTime(opt.date,opt.hour)+' · '+opt.name));
      else alternatives.push('Для «'+topic.name+'» нет подходящего преподавателя в ближайшие 4 недели. Проверьте состав команды и доступность.');
    }
    return out;
  }

  // Only offer changes which actually accommodate every topic in the chosen
  // windows. Rerun the full teacher assignment for each displayed option.
  // Options change one constraint, never a slot, reserve or an existing plan.
  H.scheduleChoices=(p,r,teachers=[],bookings=[],leadId='')=>{
    if(!r.missing || !r.fit || !p.slots.length || p.start<H.today()) return [];
    const list=[], n=r.weeks.length, total=H.sum(p.topics,'hours'), live=H.sum(p.topics,'live');
    function preview(q,kind) {
      if(schedule(q,[],[],'',true)!==true) return false;
      const result=schedule(q,teachers,bookings,leadId);
      if(result.missing||result.issues.length) return false;
      list.push({kind,end:q.end,weekly:q.weekly,weeks:result.weeks.length,
        reserve:H.sum(result.weeks,'reserve'),live,self:total-live,deficit:result.deficit,
        leadConflict:!!q.preferred&&q.preferred!==result.leadTeacher,
        peak:Math.max(...result.weeks.map(w=>w.hours))});
      return true;
    }
    // Lower bounds avoid walking every week for a long course. Later probes
    // are capped to keep a pathological plan responsive while editing.
    const minWeeks=Math.max(n+1,Math.ceil(live/p.slots.length),
      p.curve==='manual'?n+Math.ceil(r.fit.shortfall/p.weekly):Math.ceil(total/p.weekly));
    const limit=Math.ceil(Math.min(730,countDays(p.start,'2099-12-31'))/7);
    for(let weeks=minWeeks,i=0;weeks<=limit && i<12;i++) {
      const end=H.date(p.start,Math.min(weeks*7,730,countDays(p.start,'2099-12-31'))-1);
      const manual=p.curve==='manual'?Array.from({length:weeks},(_,j)=>p.manual[j]??p.weekly):p.manual;
      if(preview({...p,end,manual},'end')||weeks===limit) break;
      weeks=Math.min(limit,weeks+(i<6?1:2**(i-5)));
    }
    // If the actual live windows are insufficient, a higher weekly ceiling
    // cannot fix the plan. Check this separately from teacher availability.
    if(r.fit.shortfall && p.curve!=='manual' && n*p.slots.length>=live) {
      const active=r.weeks.filter(w=>w.days).length;
      const first=Math.max(p.weekly+1,Math.ceil(total/active));
      for(let weekly=first;weekly<=84 && weekly<first+8;weekly++) {
        if(preview({...p,weekly},'weekly')) break;
      }
    }
    return list;
  };

  // Preview and validate the exact same amendment on both sides.
  // The original lessons, weekly deadlines and progress are never regenerated.
  H.reserveWindows=l=>{
    const now=H.time();
    const last=l.lessons.filter(x=>x.done&&!x.reserve).sort(cmp).at(-1);
    return l.lessons.filter(x=>x.reserve && !x.done && !blocked(l.plan,x.date) &&
      x.date+'T'+String(x.hour).padStart(2,'0')+':00'>now && (!last||cmp(x,last)>0))
      .sort(cmp);
  };
  H.reserveTopic=(l,t,firstId)=>{
    const fail=error=>({error});
    if(!t || !t.live || t.live>t.hours || l.status!=='learning' || l.certificate ||
       l.checks.some(c=>c.kind==='final'))return fail('Расширение доступно до начала итоговой аттестации.');
    if(l.plan.topics.length>=100 || l.plan.topics.some(x=>x.id===t.id) || l.plan.credited?.includes(t.id))
      return fail('Тема уже входит в маршрут или достигнут лимит тем.');
    const completed=new Set(l.checks.filter(c=>c.status==='passed'&&c.kind!=='final').map(c=>c.topicId));
    for(const key of l.plan.credited||[]) if(l.skills?.some(k=>k.checkId&&k.until>=H.today()&&
      (k.topicId===key||k.skill===l.plan.creditedTopics?.find(q=>q.id===key)?.skill)))completed.add(key);
    if(t.requires.some(key=>!completed.has(key)))return fail('Сначала подтвердите необходимые навыки у преподавателя.');
    const windows=H.reserveWindows(l);
    const start=firstId?windows.findIndex(x=>x.id===firstId):0;
    if(start<0||windows.length<=start)return fail('Указанный резерв недоступен. Выберите другой час.');
    const slots=[],weeks=[];
    let live=t.live, self=t.hours-t.live;
    for(const w of l.weeks) {
      if(!live && !self)break;
      if(!w.capacity||w.end<windows[start].date)continue;
      const free=windows.slice(start).filter(x=>inWeek(w,x.date));
      const margin=Math.max(0,w.capacity-w.hours);
      const max=Math.max(0,Math.min(84,12*(w.days||7))-w.hours);
      const n=Math.min(live,free.length,max);
      const homework=Math.min(self,max-n,margin+free.length-n);
      const released=Math.max(0,homework-margin);
      if(!n&&!homework)continue;
      for(const [index,x] of free.slice(0,n+released).entries()) {
        if(index<n && l.lessons.some(q=>!q.reserve&&!q.repeat&&t.requires.includes(q.topicId)&&cmp(q,x)>0))
          return fail('Выберите резерв после всех занятий по предыдущим темам.');
        slots.push({id:x.id,date:x.date,hour:x.hour,live:index<n});
      }
      weeks.push({start:w.start,end:w.end,live:n,self:homework,released,after:w.hours+n+homework});
      live-=n;self-=homework;
    }
    if(live||self) return fail('Недостаточно резерва. Не помещается '+(live+self)+' ч, из них с преподавателем '+live+' ч.');
    if(!slots[0]?.live || (firstId && slots[0].id!==firstId))return fail('На этой неделе достигнут предел нагрузки.');
    return {slots,weeks};
  };
  Object.assign(H,{schedule,validDate,slotKey,lessonOrder:cmp,lessonInWeek:inWeek,
    lessonEligible:eligible,lessonBlocked:blocked,lessonOptions:optionsFor,lessonTime:fullTime});
})();
