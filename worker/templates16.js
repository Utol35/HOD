;(() => {
  'use strict';
  const {assert} = H;
  function text(value,limit=1200) {
    if (value==null) return '';
    assert(typeof value==='string' && value.length<=limit,'Проверьте длину поля. Допустимо до '+limit+' знаков.');
    return value.trim();
  }
  const integer = (value,min,max)=>Number.isSafeInteger(value) && value>=min && value<=max;
  const states = ['draft','review','returned'];
  const teacherHas = (s,u,baseId)=>s.teachers.some(t=>t.id===u.id&&t.programs.includes(baseId));
  function build(input,id,version,base) {
    assert(input && text(input.name,150),'Укажите название программы');
    assert(integer(input.weekly,1,84),'Проверьте число часов в неделю');
    assert(Array.isArray(input.topics) && input.topics.length<=60,'В одной программе может быть до 60 тем');
    const previous = new Map();
    const topics = input.topics.map((t,i)=>{
      assert(t && text(t.id,160) && !previous.has(t.id),'Проверьте идентификаторы тем');
      const name=text(t.name,200);
      const parts=t.parts;
      assert(Array.isArray(parts) && parts.length===7 && parts.every(n=>integer(n,0,500)) && parts[0]>0,
        'Для каждой темы укажите хотя бы один час с преподавателем');
      const hours=parts.reduce((n,v)=>n+v,0);
      assert(hours<=500,'Слишком большой объём темы «'+name+'»');
      assert(['base','practice','tech'].includes(t.kind),'Проверьте тип навыка');
      assert(Array.isArray(t.requires) && t.requires.length<=60 && t.requires.every(dep=>previous.has(dep) && (t.extra || !previous.get(dep).extra)),
        'Для «'+name+'» нужны предыдущие темы. Обязательные темы могут зависеть только от обязательных.');
      // Each publication gets distinct topic IDs. Identical outcomes can transfer
      // through the explicit competency check without aliasing old progress.
      const topic = {
        id:id+'-v'+version+'-'+(i+1),programId:base.id,
        name,kind:t.kind,level:t.extra?'Специализация':t.kind==='base'?'Основы':'Практика',
        hours,live:parts[0],parts:[...parts],extra:!!t.extra,
        requires:[...new Set(t.requires.map(dep=>previous.get(dep).id))],
        description:text(t.description),task:text(t.task),criteria:text(t.criteria),result:text(t.result,500)
      };
      // A title alone must never make a local topic interchangeable with a HOD skill.
      const match = base.topics.find(b=>['name','kind','task','criteria','result'].every(k=>b[k]===topic[k]));
      topic.skill=match?.skill || name+' · '+id.slice(0,8)+'/'+version;
      topic.shared=match?.shared || [];
      previous.set(t.id,topic);
      return topic;
    });
    return {id,version,name:text(input.name,150),baseId:base.id,field:base.field,terms:base.terms,weekly:input.weekly,
      goal:text(input.goal),entry:text(input.entry),audience:text(input.audience),final:text(input.final),topics};
  }
  function complete(p) {
    assert(p.goal && p.audience && p.entry && p.final,'Опишите цель, аудиторию, условия старта и итоговую работу.');
    assert(p.topics.some(t=>!t.extra),'Добавьте обязательную тему');
    const names=new Set();
    for (const [index,t] of p.topics.entries()) {
      assert(t.name&&t.description&&t.result&&t.task&&t.criteria,'Заполните все поля темы № '+(index+1));
      const name=t.name.toLowerCase();
      assert(!names.has(name),'Две темы с названием «'+t.name+'». Уточните названия.');
      names.add(name);
    }
  }

  H.templatesAction = (s,u,a)=>{
    const admin=H.admin(u);
    assert(admin||u.role==='teacher','Работа с программами доступна преподавателям и администраторам');
    const list=s.templates;
    if (a.type==='template.period') {
      assert(admin,'Настройки проверки доступны администратору');
      const p=[...H.programs,...list.filter(t=>t.state==='published')].find(t=>t.id===a.id&&t.version===a.version);
      const topic=p?.topics.find(t=>t.id===a.topicId);
      assert(topic && integer(a.months,1,120),'Выберите опубликованную тему и срок от 1 до 120 месяцев');
      // Expiry is recorded on each human approval. Changing a default is prospective.
      const periods=s.org.skillMonths ||= {};
      periods[topic.id]=a.months;
      return {id:p.id};
    }
    const draft=list.find(p=>p.id===a.id && states.includes(p.state));
    const live=list.find(p=>p.id===a.id && p.state==='published');
    const latest=draft || live;
    const own=latest?.authorId===u.id;
    const now=new Date().toISOString();
    if (a.type==='template.save') {
      assert(!a.id || (own && latest.version===a.version && latest.state!=='review'),'Обновите программу перед изменением');
      const base=H.programs.find(p=>p.id===a.program?.baseId);
      assert(base && (admin||teacherHas(s,u,base.id)),'Выберите направление из профиля преподавателя');
      assert(!live || live.baseId===base.id,'Для смены направления создайте новую программу');
      const id=latest?.id || H.id();
      const program=build(a.program,id,(live?.version || 0)+1,base);
      const entry={...program,authorId:u.id,author:u.name,updated:now,state:'draft',note:draft?.note||''};
      if (draft) list.splice(list.indexOf(draft),1,entry);
      else list.unshift(entry);
      return {id};
    }
    assert(draft && a.version===draft.version,'Черновик уже изменён. Обновите список.');
    if (a.type==='template.discard') {
      assert(own && draft.state!=='review');
      list.splice(list.indexOf(draft),1);
    } else if (a.type==='template.submit') {
      assert(own && !admin && !live && draft.state!=='review');
      assert(teacherHas(s,u,draft.baseId),'Направление недоступно');
      complete(draft);
      Object.assign(draft,{updated:now,state:'review'});
      H.notify(s,'admin','На согласовании программа «'+draft.name+'» от '+u.name);
    } else if (a.type==='template.return') {
      assert(admin && draft.state==='review');
      const note=text(a.note,600);
      assert(note,'Укажите, что нужно доработать');
      Object.assign(draft,{state:'returned',note,updated:now});
      H.notify(s,draft.authorId,'Программа «'+draft.name+'» возвращена на доработку. '+note);
    } else if (a.type==='template.publish') {
      const approval=admin && draft.state==='review';
      assert(approval || (own && draft.state!=='review' && (admin || (live && teacherHas(s,u,draft.baseId)))),
        'Первую публикацию преподавателя утверждает администратор');
      complete(draft);
      if (live) live.state='archived';
      Object.assign(draft,{state:'published',updated:now,publishedBy:u.id,note:''});
      if (approval) H.notify(s,draft.authorId,'Опубликована программа «'+draft.name+'»');
    } else assert(false,'Неизвестное действие с программой');
    return {id:draft.id};
  };
})();
