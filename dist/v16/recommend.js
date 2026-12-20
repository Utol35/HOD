;(() => {
  'use strict';
  const H = globalThis.H;
  const sentence = value => String(value || '').trim().replace(/[.]+$/,'') + '.';
  const normalize = value => String(value || '').trim().toLocaleLowerCase('ru');

  // Templates are considered only in their published version. A similarly
  // named topic is not evidence that a learner has acquired the competency.
  H.recommend = (s,l) => {
    const plan = l?.plan;
    if (!plan?.topics?.length || !['offer','deal','learning','done'].includes(l.status)) return [];
    const published = (s.templates || []).filter(p => p.state === 'published');
    const route = published.find(p => p.id === plan.programId && p.version === plan.version);
    const base = route?.baseId || plan.baseId || H.programs.find(p => p.id === plan.programId)?.id || plan.topics[0].programId;
    const source = H.programs.find(p => p.id === base);
    if (!source) return [];
    const seen = new Set((s.offers || []).filter(o => o.leadId === l.id).map(o => normalize(o.name)));
    const claims = (l.skills || []).filter(k => k.checkId && k.until >= H.today());
    const held = new Set(claims.map(k => k.topicId));
    const confirmed = new Set(claims.map(k => k.skill));
    const verified = t => held.has(t.id) || !!(t.skill && confirmed.has(t.skill));
    const planned = new Set(plan.topics.map(t => t.id));
    const plannedSkills = new Set(plan.topics.map(t => t.skill));
    const included = t => planned.has(t.id) || (t.skill && plannedSkills.has(t.skill)) || verified(t);
    const tokens = normalize(l.goal).match(/[а-яёa-z0-9]{4,}/gu) || [];
    const score = t => {
      const text = normalize([t.name,t.result,t.description,t.goal].join(' '));
      return tokens.filter(token => text.includes(token.slice(0,6))).length;
    };
    const options = [];
    function add(item) {
      if (seen.has(normalize(item.name))) return;
      seen.add(normalize(item.name));
      options.push(item);
    }

    // Do not imply that a scheduled prerequisite is already verified.
    for (const p of [route,source].filter(Boolean)) {
      const topics = new Map(p.topics.map(t => [t.id,t]));
      const extra = p.topics.filter(t => t.extra && !included(t)).sort((a,b) => score(b)-score(a) || a.hours-b.hours);
      for (const t of extra) {
        const required = t.requires.map(id => topics.get(id));
        if (!required.every(x => x && included(x))) continue;
        const waitFor = required.filter(x => !verified(x)).map(x => x.name);
        const title = required.map(x => x.name).join('», «');
        const why = waitFor.length ? 'Сначала нужно подтвердить освоение тем «'+waitFor.join('», «')+'». ' :
          title ? 'Можно опереться на подтверждённые темы «'+title+'». ' : 'Расширяет программу «'+p.name+'». ';
        add({kind:t.hours <= 10 ? 'module' : 'course',name:t.name,hours:t.hours,programId:p.id,version:p.version,topicId:t.id,
          reason:why+'Результат — '+sentence(t.result || t.description)});
      }
    }

    const shared = new Set(plan.topics.flatMap(t => t.shared || []));
    for (const link of (H.transitions || []).filter(t => t.from === base)) {
      const overlap = (String(link.skills).match(/[A-Z]{2,}/g) || []).filter(id => shared.has(id) && H.sharedSkills?.[id]).map(id => H.sharedSkills[id].name);
      const targets = [...H.programs,...published].filter(p => (p.baseId || p.id) === link.to).sort((a,b)=>score(b)-score(a));
      for (const target of targets) {
        const core = target.topics.filter(t => !t.extra);
        const common = core.filter(verified);
        if (common.length === core.length) continue;
        const why = common.length ? 'Преподаватель может зачесть темы «'+common.map(t => t.name).join('», «')+'» после сверки.' :
          overlap.length ? 'Преподаватель проверит общие навыки «'+overlap.join('», «')+'».' : 'Перед переходом сверим общие навыки с преподавателем.';
        add({kind:'track',name:target.name,hours:core.reduce((n,t)=>n+t.hours,0),programId:target.id,version:target.version,
          reason:'Переход из программы «'+(plan.name || source.name)+'». '+sentence(link.deliverable)+' '+why});
      }
    }
    return options;
  };
})();
