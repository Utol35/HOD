;(() => {
  'use strict';
  const { H } = globalThis;
  H.studyFormats = ['Проект', 'Практическая работа', 'Портфолио', 'Демонстрация навыка', 'Экзамен'];
  H.studyFields = {
    interest: ['Интерес','Захватило','Было интересно','Трудно увлечься'],
    clarity: ['Понятность','Всё понятно','Есть вопросы','Нужен другой пример'],
    load: ['Нагрузка','В самый раз','Легко','Слишком много'],
    comfort: ['Комфорт','Комфортно','Нужно время','Было некомфортно']
  };
  H.skillUntil = (at, kind, months) => {
    const date = new Date(String(at).slice(0,10) + 'T00:00:00Z');
    const day = date.getUTCDate();
    date.setUTCDate(1);
    date.setUTCMonth(date.getUTCMonth() + (months || ({base:12,practice:3,tech:1}[kind] || 3)));
    const last = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth()+1, 0)).getUTCDate();
    date.setUTCDate(Math.min(last, day));
    return date.toISOString().slice(0,10);
  };

  H.studySummary = l => {
    const topics = l.plan?.topics || [];
    const credited = (l.plan?.credited || []).map(id=>
      l.plan.creditedTopics?.find(t=>t.id===id) ||
      l.skills?.find(t=>t.topicId===id) ||
      H.programs.flatMap(p=>p.topics).find(t=>t.id===id)).filter(Boolean);
    const completed = new Set(l.plan?.credited || []);
    for (const c of l.checks || []) {
      if (c.kind !== 'final' && c.status === 'passed') completed.add(c.topicId);
    }
    const lectures = (l.lessons || []).filter(e=>!e.reserve).sort((a,b)=>a.date.localeCompare(b.date) || a.hour-b.hour);
    const taught = lectures.filter(e=>e.done);
    const self = (l.selfStudy || []).reduce((n,x)=>n+x.hours,0);
    const hours = self + taught.length;
    const selfRemaining = (l.weeks || []).reduce((n,w)=>n+Math.max(0,w.self-((l.selfStudy || []).find(x=>x.start===w.start)?.hours||0)),0);
    const planned = topics.reduce((n,t)=>n+t.hours,0) + lectures.filter(e=>e.repeat).length;
    const deps = t => (t.requires || []).every(id=>completed.has(id));
    const missing = topics.filter(t=>!t.extra && !completed.has(t.id));
    const next = lectures.find(e=>!e.done);
    // Verified outcomes and delivery of all scheduled sessions are both required.
    const ready = !selfRemaining && !!topics.length && !missing.length && !next && !!taught.length &&
      !topics.some(t=>!t.extra && taught.filter(e=>e.topicId===t.id && !e.repeat).length<t.live) &&
      !(l.checks || []).some(c=>c.kind!=='final' && c.status!=='passed');
    return {topics, credited, completed, lectures, taught, self, selfRemaining, hours, planned, deps, missing, next, ready};
  };

  // Exchange only uncommitted hours taught by the same specialist. Never touch
  // reserve, remedial or reported hours, or move a prerequisite behind its use.
  H.studyChoices = (l, slot) => {
    const {topics, lectures, deps, next} = H.studySummary(l);
    if (!slot || next?.id!==slot.id || slot.chosen) return [];
    const topic = id=>topics.find(t=>t.id===id);
    const original = topic(slot.topicId);
    if (!original) return [];
    if (slot.repeat) return [{topic:original, swap:slot}];
    const options = deps(original) ? [{topic:original, swap:slot}] : [];
    const tried = new Set([original.id]);
    const index = lectures.indexOf(next);
    for (let i=index+1;i<lectures.length;i++) {
      const other = lectures[i];
      if (tried.has(other.topicId) || other.teacherId!==slot.teacherId || other.repeat ||
          other.done || other.chosen || other.approved?.length) continue;
      const candidate = topic(other.topicId);
      if (!candidate || !deps(candidate)) continue;
      tried.add(candidate.id);
      if (lectures.slice(index+1,i).some(e=>topic(e.topicId)?.requires?.includes(original.id))) continue;
      options.push({topic:candidate, swap:other});
    }
    return options;
  };
})();
