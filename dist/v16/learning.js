;(() => {
  'use strict';
  const { H } = globalThis;
  H.studyFormats = ['Проект', 'Практическая работа', 'Портфолио', 'Демонстрация навыка', 'Экзамен'];
  // Each rubric evaluates the final deliverable. Topic exercise fixtures (dates,
  // names, data sets) must never be copied into a different capstone project.
  const rubrics = {
    data: [
      'SQL-запрос выполняется на согласованной выборке. Объяснены связи таблиц, группировка и расчёт оконной функции.',
      'Указаны период, правила учёта возвратов и число уникальных заказов. Итог проверен независимым расчётом.',
      'Для заказчика сформулированы вывод и ограничение, которое следует из данных.'
    ],
    qa: [
      'Сценарии соотнесены с требованиями к регистрации. Отдельно показаны непроверенные условия.',
      'По каждому дефекту можно повторить шаги и сравнить ожидаемый результат с фактическим.',
      'Решение о выпуске обосновано влиянием открытых рисков на пользователей.'
    ],
    frontend: [
      'По инструкции другой участник запускает проект и завершает запись.',
      'С клавиатуры доступны все поля и кнопки. При ошибке ввод сохраняется и понятно, как исправить значение.',
      'На телефоне и компьютере видны результат отправки и защита от повторной записи.'
    ],
    ux: [
      'Показано, где пользователь прерывал запись и как это установили.',
      'Для каждой правки прослеживается связь с наблюдением в исходном тесте.',
      'Повторный тест проверяет тот же сценарий. Зафиксированы результат и оставшиеся затруднения.'
    ],
    video: [
      'Сюжет понятен в пределах согласованного хронометража. Речь различима, титры читаются.',
      'Проект открывается со всеми исходниками, мастер соответствует параметрам показа.',
      'Можно сопоставить версии до и после правки и проверить, что изменился нужный фрагмент.'
    ],
    marketing: [
      'Названы аудитория, предложение, способ измерения спроса и заранее выбранный критерий остановки.',
      'Объём контактов и бюджет согласованы. Повторный расчёт отражает изменение стоимости контакта.',
      'Решение о продолжении теста следует из расчётов и оговорённых ограничений.'
    ],
    bank: [
      'Баланс учебной выписки воспроизводится по операциям, источник расхождения показан.',
      'Клиенту понятны результат сверки и границы доступной информации.',
      'В передаче коллеге обозначены нерешённый вопрос и уже выполненные проверки.'
    ],
    teaching: [
      'В начале и конце урока проверяется одно и то же умение в сопоставимых заданиях.',
      'Показано, где ученик действовал сам, а где потребовалась подсказка.',
      'Новое объяснение устраняет конкретную ошибку, эффект проверен повторным заданием.'
    ],
    hr: [
      'Обе карточки составлены по одним и тем же требованиям роли.',
      'Каждое различие подкреплено ответом кандидата. Пробелы в данных отмечены отдельно.',
      'Заказчику предложен следующий шаг с обоснованием по рабочим критериям.'
    ],
    logistics: [
      'Исходный план учитывает вместимость, время в пути и окна приёмки.',
      'После отмены рейса каждый заказ учтён один раз, перечислены возможные задержки.',
      'Разница в сроках и стоимости проверена, указано, кому сообщить об изменениях.'
    ],
    architecture: [
      'План и разрез совпадают по масштабу, отметкам и основным размерам.',
      'Маршрут пользователя показан с учётом габаритов и назначения пространства.',
      'Видно, какое замечание привело к изменению эскиза и как проверен результат.'
    ],
    tourism: [
      'Маршрут соответствует запросу, включает переезды и запас времени.',
      'Замена услуги проверена по доступности, пересчитаны длительность и итоговая цена.',
      'Показано, какие изменения предложены клиенту и какое решение он принял.'
    ],
    cook: [
      'Наставник наблюдал две подачи и подтвердил соблюдение согласованной технологии.',
      'Для обеих подач зафиксированы выход, качество и затраты, объяснены отклонения.',
      'По переданной технологической карте другая смена может воспроизвести результат.'
    ],
    farm: [
      'План сезона сверяется с журналом партий, доступными ресурсами и объёмом сбыта.',
      'Потери урожая и изменение цены рассчитаны отдельно и вместе.',
      'Показано, при каких условиях проект жизнеспособен и что менять при отклонении от плана.'
    ]
  };
  H.finalRubric = plan => {
    if (plan.finalCriteria?.trim()) return plan.finalCriteria.trim().slice(0,1600);
    const lines=Object.hasOwn(rubrics,plan.programId)?rubrics[plan.programId]:[
      'Представлен результат, согласованный в итоговом задании программы «'+plan.name+'».',
      'Ученик объясняет свои действия и самостоятельно демонстрирует ключевой этап.',
      'Результат проверен на контрольном примере, названы ограничения и следующий шаг.'
    ];
    return lines.map((text,i)=>(i+1)+'. '+text).join('\n');
  };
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
