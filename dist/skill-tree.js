(() => {
  'use strict';

  const icons = {
    check: '<path d="m5 12 4 4L19 6"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    flag: '<path d="M5 22V3m0 1c6-5 10 5 15 0v12c-5 5-9-5-15 0"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    branch: '<circle cx="6" cy="6" r="2"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="8" r="2"/><path d="M6 8v8m2 0c5 0 10-2 10-6"/>',
    book: '<path d="M12 7v14m0-14C8 5 6 5 3 5v14c3 0 6 0 9 2m0-14c4-2 6-2 9-2v14c-3 0-6 0-9 2"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5zm9 9-9 5-9-5m18 4-9 5-9-5"/>',
    star: '<path d="m12 2 2.8 6.4 7 .6-5.3 4.6 1.6 6.9-6.1-3.7-6.1 3.7 1.6-6.9-5.3-4.6 7-.6z"/>',
    compass: '<path d="m12 2 3 7 7 3-7 3-3 7-3-7-7-3 7-3z"/><circle cx="12" cy="12" r="2"/>',
    orbit: '<circle cx="12" cy="12" r="3"/><ellipse cx="12" cy="12" rx="11" ry="4" transform="rotate(-38 12 12)"/><path d="M18 4h.01"/>',
    facets: '<path d="m12 2 9 6v8l-9 6-9-6V8zm0 0v20M3 8l9 6 9-6"/>',
    terminal: '<path d="m4 6 6 6-6 6m9 0h7"/>',
    quill: '<path d="M3 21 15 9m-9 9 1-9L18 3l3 3-6 11-9 1z"/>',
    wave: '<path d="M2 12h4l3-7 5 14 3-7h5"/>',
    arc: '<path d="M3 19h18M5 16a7 7 0 0 1 14 0M12 3v3M4 6l2 2m14-2-2 2"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>',
    request: '<path d="m3 20 18-8L3 4v6l12 2-12 2z"/>',
  };

  const names = {
    completed: 'Освоен',
    current: 'Следующий навык',
    locked: 'Закрыт',
    optional: 'Дополнительный навык',
    pending: 'На рассмотрении',
    approved: 'Одобрено',
    declined: 'Отклонено',
    cancelled: 'Отменено',
  };
  const glyphs = { completed: 'check', current: 'flag', locked: 'lock', optional: 'plus' };
  const numbers = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 });
  const currency = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 0 });
  const dateTime = new Intl.DateTimeFormat('ru-RU', { timeZone: 'Europe/Moscow', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const list = (value) => Array.isArray(value) ? value : [];
  const escape = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  const num = (value) => numbers.format(Number(value) || 0);
  const icon = (name, size = 16) => '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (icons[name] || '') + '</svg>';
  const checkedSet = (value) => new Set(list(value).filter((item) => typeof item === 'string'));
  const lessonEstimate = (hours) => Math.max(1, Math.ceil(hours / 2));
  const lessonLabel = (count) => count % 100 >= 11 && count % 100 <= 14 ? 'занятий' : count % 10 === 1 ? 'занятие' : [2, 3, 4].includes(count % 10) ? 'занятия' : 'занятий';

  function disciplineGlyph(subjectId) {
    const known = { math:'facets', informatics:'terminal', russian:'quill', literature:'quill', physics:'orbit', history:'arc', biology:'wave' };
    if (Object.hasOwn(known, subjectId)) return known[subjectId];
    const marks = ['orbit', 'facets', 'arc', 'compass', 'wave'];
    const hash = Array.from(String(subjectId)).reduce((sum, character) => sum + character.codePointAt(0), 0);
    return marks[hash % marks.length];
  }

  function cleanTopics(items) {
    const byId = new Map();
    list(items).forEach((item) => {
      if (!item || typeof item.id !== 'string' || !item.id || byId.has(item.id)) return;
      byId.set(item.id, {
        ...item,
        name: String(item.name || item.title || 'Тема'),
        subjectId: item.subjectId || 'course',
        hours: Math.max(0, Number(item.hours) || 0),
      });
    });
    return [...byId.values()];
  }

  function makeCore(group, subject, previous, checked, position) {
    const sample = group[0];
    const topicIds = group.map((topic) => topic.id);
    const complete = group.filter((topic) => checked.has(topic.id) || topic.completed).length;
    const hours = group.reduce((total, topic) => total + topic.hours, 0);
    return {
      id: 'core-' + sample.id,
      title: sample.skillName || sample.name,
      subjectId: sample.subjectId,
      subjectName: subject?.name || sample.subjectName || 'Программа',
      kind: 'core',
      position,
      topics: group,
      topicIds,
      prerequisiteId: previous?.id || null,
      hours,
      lessons: lessonEstimate(hours),
      complete,
      status: complete === group.length ? 'completed' : 'locked',
    };
  }

  function makeAddOn(topic, core, subject) {
    const anchor = core.find((node) => node.topicIds.includes(topic.id)) || core.find((node) => node.subjectId === topic.subjectId);
    if (!anchor && !subject && !topic.optional) return null;
    return {
      id: 'addon-' + topic.id,
      title: topic.name,
      subjectId: topic.subjectId,
      subjectName: subject?.name || topic.subjectName || anchor?.subjectName || 'Дополнительная дисциплина',
      kind: 'optional',
      status: 'optional',
      anchorId: anchor?.id || null,
      topics: [topic],
      topicIds: [topic.id],
      hours: topic.hours,
      lessons: lessonEstimate(topic.hours),
      price: Number(topic.price) > 0 ? Number(topic.price) : null,
    };
  }

  function build(track = {}, suppliedOptions, additionalChecked) {
    const subjectMap = new Map(list(track.subjects).map((subject) => [subject.id, subject]));
    const topics = cleanTopics(list(track.topics).length ? track.topics : list(track.subjects).flatMap((subject) =>
      list(subject.topics).map((topic) => ({ ...topic, subjectId: topic.subjectId || subject.id }))));
    const checked = checkedSet([
      ...list(track.completedTopicIds), ...list(track.checked), ...list(additionalChecked),
    ]);
    const topicIds = new Set(topics.map((topic) => topic.id));
    const required = topics.filter(topic => !topic.optional);
    const isCareer = required.some(topic => topic.careerId);
    const chunkSize = isCareer ? 1 : Math.max(1, Math.ceil(required.length / 8));
    const groups = new Map([...subjectMap.keys()].map((id) => [id, []]));
    required.forEach((topic) => {
      if (!groups.has(topic.subjectId)) groups.set(topic.subjectId, []);
      groups.get(topic.subjectId).push(topic);
    });
    const core = [];
    for (const [id, group] of groups) {
      let previous;
      let hasOpen = false;
      for (let index = 0; index < group.length; index += chunkSize) {
        const node = makeCore(group.slice(index, index + chunkSize), subjectMap.get(id), previous, checked, core.length);
        if (node.status === 'locked' && !hasOpen) {
          node.status = 'current';
          hasOpen = true;
        }
        core.push(node);
        previous = node;
      }
    }
    if (isCareer) {
      const coreByTopic = new Map(core.flatMap(node => node.topicIds.map(id => [id,node])));
      for (const node of core) {
        if (node.status === 'completed' || !node.topics[0].careerId) continue;
        const pending = list(node.topics[0].prerequisites).map(id=>coreByTopic.get(id))
          .filter(dependency=>dependency && dependency.status!=='completed');
        node.prerequisiteId = pending[0]?.id || null;
        node.status = pending.length ? 'locked' : 'current';
      }
    }
    const current = core.find((node) => node.status === 'current');

    const additions = cleanTopics(suppliedOptions == null ? topics : suppliedOptions)
      .map((topic) => makeAddOn(topic, core, subjectMap.get(topic.subjectId)))
      .filter(Boolean);
    additions.sort((left, right) => Number(topicIds.has(left.topicIds[0]) && !left.topics[0].optional) - Number(topicIds.has(right.topicIds[0]) && !right.topics[0].optional));
    const branches = new Map();
    const sideDisciplines = [];
    const subjectsWithBranch = new Set();
    additions.forEach((node) => {
      if (subjectsWithBranch.has(node.subjectId) || (node.anchorId && branches.has(node.anchorId))) return;
      if (node.anchorId) branches.set(node.anchorId, node);
      else sideDisciplines.push(node);
      subjectsWithBranch.add(node.subjectId);
    });

    const completed = core.filter((node) => node.status === 'completed').length;
    return {
      core,
      additions,
      branches,
      sideDisciplines,
      current,
      completed,
      total: core.length,
      hours: core.reduce((total, node) => total + node.hours, 0),
      all: [...core, ...additions],
    };
  }

  function nodeButton(node, selected) {
    return '<button class="hst-node hst-node-' + node.status + '" type="button" data-hst-select="' + escape(node.id) +
      '" aria-pressed="' + (selected === node.id) + '" aria-label="' + escape(node.title + ' · ' + names[node.status]) +
      '" title="' + escape(node.title) + '"><span class="hst-glyph"><span class="hst-sigil">' +
      icon(node.kind === 'optional' ? 'plus' : disciplineGlyph(node.subjectId), node.kind === 'optional' ? 13 : 23) +
      '</span>' + (node.kind === 'optional' ? '' : '<span class="hst-state-mark">' + icon(glyphs[node.status], 10) + '</span>') +
      '</span><span class="hst-node-content"><strong>' + escape(node.title) + '</strong><small>' + num(node.hours) + ' ч</small></span></button>';
  }

  function routeMarkup(view, selected, goal) {
    const lanes = new Map();
    for (const node of view.core) {
      if (!lanes.has(node.subjectId)) lanes.set(node.subjectId, []);
      lanes.get(node.subjectId).push(node);
    }
    const branches = [...lanes.values()].map((nodes, index) => '<section class="hst-lane" style="--hst-lane-hue:' + [268, 224, 309, 183, 244][index % 5] +
      '" aria-label="' + escape(nodes[0].subjectName) + '"><h3>' + escape(nodes[0].subjectName) +
      '</h3><ol class="hst-lane-steps">' + nodes.map((node) => {
        const branch = view.branches.get(node.id);
        return '<li class="hst-stop hst-stop-' + node.status + '">' + nodeButton(node, selected) +
          (branch ? '<div class="hst-detour" aria-label="Дополнительная практика">' + nodeButton(branch, selected) + '</div>' : '') + '</li>';
      }).join('') + '</ol></section>').join('');
    const sideDisciplines = view.sideDisciplines.length ? '<div class="hst-side-disciplines"><h3>Дополнительные дисциплины</h3><ul>' +
      view.sideDisciplines.map((node) => '<li><span>' + escape(node.subjectName) + '</span>' + nodeButton(node, selected) + '</li>').join('') + '</ul></div>' : '';
    return '<div class="hst-route" style="--hst-lanes:' + lanes.size + '"><div class="hst-route-label">Обязательные навыки</div>' +
      '<div class="hst-lanes">' + branches + '</div><div class="hst-goal-wrap"><div class="hst-goal">' +
      '<span class="hst-goal-icon">' + icon(view.completed === view.total ? 'check' : 'compass', 28) + '</span><div>' +
      '<span class="hst-goal-label">Главная цель</span><strong>' + escape(goal) + '</strong></div></div></div>' + sideDisciplines + '</div>';
  }

  function legend() {
    return '<ul class="hst-legend" aria-label="Обозначения">' + [
      ['completed','Освоено','check'], ['current','Доступно','flag'], ['locked','Закрыто','lock'], ['optional','Дополнительно','plus'],
    ].map(([state, name, mark]) => '<li class="hst-key hst-key-' + state + '"><span>' + icon(mark, 11) +
      '</span>' + name + '</li>').join('') + '</ul>';
  }

  function careerRoutes(view) {
    const data = window.HodCareerData;
    const role = view.core.find(node=>node.topics[0].careerId)?.topics[0].careerId;
    const program = data?.programs[role];
    if (!program) return '';
    const chosen = new Set(view.core.map(node=>node.topics[0].name));
    const alternatives = program.branches.filter(branch=>!chosen.has(branch.name));
    const transitions = data.transitions.filter(transition=>transition.from===role);
    return '<details class="hst-career-routes"><summary>Другие специализации и переходы</summary><p>'+
      escape(program.dependencies)+'</p><ul>'+alternatives.map(branch=>'<li><strong>'+escape(branch.name)+
      ' · '+branch.hours+' ч</strong><br>'+escape(branch.deliverable)+'</li>').join('')+
      transitions.map(transition=>'<li><strong>'+escape(transition.label)+' · '+transition.hours+' ч</strong><br>'+
      escape(transition.skills)+'<br>'+escape(transition.deliverable)+'</li>').join('')+'</ul></details>';
  }

  function mapPanel(view, selected, title, goal) {
    if (!view.total) {
      return '<div class="hst-map hst-map-empty"><div class="hst-map-title">' + icon('branch', 20) +
        '<h2>Карта навыков</h2></div><p>Добавьте темы программы, чтобы открыть карту навыков.</p></div>';
    }
    const progress = view.completed / view.total * 100;
    return '<section class="hst-map"><header class="hst-map-header"><div><div class="hst-map-title">' + icon('branch', 19) +
      '<h2>Карта навыков</h2></div>' + (title ? '<p class="hst-course-name">' + escape(title) + '</p>' : '') +
      '</div><div class="hst-map-progress"><span>' + icon('compass', 15) + num(view.completed) + ' из ' + num(view.total) +
      (view.total === 1 ? ' навыка' : ' навыков') + '</span><div class="hst-map-meter" role="progressbar" aria-label="Освоенные навыки" aria-valuemin="0" aria-valuemax="' +
      view.total + '" aria-valuenow="' + view.completed + '"><i style="--hst-progress:' + progress + '%"></i></div></div></header>' +
      '<div class="hst-map-scroll" tabindex="0" aria-label="Поле карты навыков">' + routeMarkup(view, selected, goal) +
      '</div>' + legend() + careerRoutes(view) + '</section>';
  }

  function topicContent(node) {
    return '<ol class="hst-topic-list">' + node.topics.map((topic) =>
      '<li><span>' + escape(topic.name) + '</span><small>' + num(topic.hours) + ' ч</small></li>').join('') + '</ol>';
  }

  function duration(node) {
    if (!node.hours) return '';
    return '<div class="hst-meta"><span>' + icon('clock') + num(node.hours) + ' ч</span><span title="Расчёт по 2 часа на занятие">' + icon('layers') + '≈ ' +
      num(node.lessons) + ' ' + lessonLabel(node.lessons) + '</span></div>';
  }

  function addonDialogMarkup(view, selected) {
    const choices = view.additions.map((node) =>
      '<option value="' + escape(node.id) + '"' + (node.id === selected ? ' selected' : '') + '>' + escape(node.subjectName) +
      ' · ' + escape(node.title) + '</option>').join('');
    if (!choices) return '';
    return '<div class="hst-more"><label>Другие дополнительные навыки<select data-hst-option>' + (selected ?
      '' : '<option value="" selected>Выберите навык</option>') + choices + '</select></label></div>';
  }

  function selectedPanel(view, node, config, requests, choice) {
    if (!node) return '<section class="hst-detail hst-detail-empty"><h3>Следующий навык</h3><p>Появится, когда будет готов учебный трек.</p></section>';
    const request = requests.find((item) => item.topicId === node.topicIds[0]);
    const prerequisite = view.core.find((item) => item.id === node.prerequisiteId && item.status !== 'completed') || view.current;
    const anchor = view.core.find((item) => item.id === node.anchorId);
    let extra = '';
    if (node.kind === 'optional') {
      extra = '<p class="hst-context">' + (anchor ? 'Дополнительная практика по направлению «' + escape(anchor.subjectName) + '». ' : '') +
        (node.price ? 'Ориентировочно ' + escape(currency.format(node.price)) + '.' : 'Стоимость уточнит менеджер.') + '</p>';
      if (node.topics[0]?.description) extra += '<p class="hst-context">' + escape(node.topics[0].description) + '</p>';
      extra += request ? '<p class="hst-request-state">' + icon('request') + escape(names[request.status] || 'Запрос отправлен') + '</p>' :
        config.onRequest ? '<button type="button" class="hst-button hst-button-purple" data-hst-request>' + icon('plus', 16) +
        'Запросить дополнительные занятия</button><p class="hst-action-status" aria-live="polite"></p>' : '';
    } else if (node.status === 'locked') {
      extra = '<p class="hst-context">' + (prerequisite ? 'Сначала освойте навык «' + escape(prerequisite.title) + '».' : 'Навык пока закрыт.') + '</p>';
    } else {
      extra = '<button type="button" class="hst-button" data-hst-learn aria-expanded="false">' +
        icon('list') + 'Посмотреть темы' +
        '</button>';
      if (choice?.nodeId === node.id) {
        extra += '<p class="hst-choice-status" role="status">' + icon('check') +
          (node.status === 'current' ? 'Выбран следующим' : 'Был выбран следующим') + '</p>';
      } else if (node.status === 'current' && config.onChoose) {
        extra += '<button type="button" class="hst-button hst-choose" data-hst-choose>' + icon('flag') +
          'Выбрать следующим</button><p class="hst-action-status" aria-live="polite"></p>';
      }
    }
    const careerTopic = node.topics[0];
    if (careerTopic?.careerId) {
      const skills = list(careerTopic.careerSkills).map(id=>window.HodCareerData?.sharedSkills[id]).filter(Boolean);
      if (careerTopic.description) extra += '<p class="hst-context">'+escape(careerTopic.description)+'</p>';
      if (skills.length) extra += '<details class="hst-career-routes"><summary>Общие навыки и критерии зачёта</summary><ul>'+
        skills.map(skill=>'<li><strong>'+escape(skill.name)+'</strong><br>'+escape(skill.assessment)+'</li>').join('')+'</ul></details>';
    }
    return '<section class="hst-detail hst-detail-' + node.status + '"><span class="hst-detail-kicker">' +
      icon(glyphs[node.status], 14) + names[node.status] + '</span><h3>' + escape(node.title) + '</h3><p class="hst-subject-name">' +
      escape(node.subjectName) + '</p>' + duration(node) + extra + (node.kind === 'core' && node.status !== 'locked' ?
      '<div class="hst-details-body" hidden>' + topicContent(node) + '</div>' : '') + '</section>';
  }

  function nextPanel(next) {
    let text = '<p class="hst-context">Следующее занятие пока не запланировано.</p>';
    if (next) {
      const date = new Date(next.startAt || '');
      text = '<strong class="hst-next-title">' + escape(next.title || 'Учебное занятие') + '</strong>' + (Number.isFinite(date.getTime()) ?
        '<p class="hst-context">' + escape(dateTime.format(date)) + ' МСК' + (next.duration ? ' · ' + num(next.duration) + ' мин' : '') + '</p>' : '');
    }
    return '<section class="hst-next"><h3>' + icon('calendar', 17) + 'Ближайшее занятие</h3>' + text + '</section>';
  }

  function renderRequests(requests, { onSchedule, onApprove, onDecline, onOpenPlan, className = '' } = {}) {
    const root = document.createElement('section');
    root.className = 'hst-manager-requests ' + className;
    const items = list(requests);
    if (!items.length) return root;
    root.innerHTML = '<h3>Запросы на дополнительные занятия</h3><ul>' + items.map((request, index) =>
      '<li><div><strong>' + escape(request.title || request.topicId) + '</strong><p>' +
      escape(request.studentName || '') + (request.studentName ? ' · ' : '') + num(request.hours) + ' ч · ' +
      escape(names[request.status] || 'Запрос') + '</p>' + (request.note ? '<p>' + escape(request.note) + '</p>' : '') +
      (request.status === 'approved' && !request.lessonId ? '<p>Можно назначить занятие из резерва трека.</p>' : '') +
      '</div>' + (request.status === 'pending' && (onSchedule || onApprove || onDecline) ? '<div class="hst-manager-actions">' +
      (onSchedule ? '<button type="button" data-hst-schedule="' + index + '">Одобрить и назначить</button>' : '') +
      (onApprove ? '<button type="button" data-hst-approve="' + index + '">Одобрить для резерва</button>' : '') +
      (onDecline ? '<button type="button" data-hst-decline="' + index + '">Отклонить</button>' : '') + '</div>' : '') +
      (request.status === 'approved' && !request.lessonId && onOpenPlan ? '<div class="hst-manager-actions"><button type="button" data-hst-open-plan="' +
        index + '">Открыть план подготовки</button></div>' : '') +
      '</li>').join('') + '</ul>';
    root.addEventListener('click', (event) => {
      const schedule = event.target.closest('[data-hst-schedule]');
      const approve = event.target.closest('[data-hst-approve]');
      const decline = event.target.closest('[data-hst-decline]');
      const openPlan = event.target.closest('[data-hst-open-plan]');
      if (schedule) onSchedule(items[Number(schedule.dataset.hstSchedule)]);
      if (approve) onApprove(items[Number(approve.dataset.hstApprove)]);
      if (decline) onDecline(items[Number(decline.dataset.hstDecline)]);
      if (openPlan) onOpenPlan(items[Number(openPlan.dataset.hstOpenPlan)]);
    });
    return root;
  }

  function render(config = {}) {
    const track = config.track || {};
    const view = build(track, config.options, config.checkedTopics);
    const role = config.role || 'student';
    const root = document.createElement('div');
    root.className = 'hst-tree hst-tree-' + (['student','parent','manager','admin'].includes(role) ? role : 'student');
    const name = config.title || track.name || track.program?.name || '';
    const goal = config.goalTitle || track.goal || name || 'Освоить учебную программу';
    const all = new Map(view.all.map((node) => [node.id, node]));
    let requests = [...list(config.requests)];
    let choice = config.choice;
    let selected = [config.selectedId, choice?.nodeId, view.current?.id, view.core.at(-1)?.id].find((id) => all.has(id));
    let pending = false;
    root.innerHTML = '<div class="hst-layout"><div class="hst-map-slot"></div><aside class="hst-rail" aria-label="Сведения о навыке"></aside></div>';
    const map = root.querySelector('.hst-map-slot');
    const rail = root.querySelector('.hst-rail');
    map.innerHTML = mapPanel(view, selected, name === goal ? '' : name, goal);
    window.requestAnimationFrame?.(() => {
      const viewport = map.querySelector('.hst-map-scroll');
      const item = map.querySelector('[data-hst-select][aria-pressed="true"]');
      if (!root.isConnected || !viewport || !item || viewport.scrollWidth <= viewport.clientWidth) return;
      const overflow = item.getBoundingClientRect().right - viewport.getBoundingClientRect().right;
      if (overflow > 0) viewport.scrollLeft += overflow + 14;
    });

    function refreshRail() {
      const item = all.get(selected);
      const visibleOptions = view.branches.size + view.sideDisciplines.length;
      const allowOptions = view.additions.length > visibleOptions && (config.onRequest || role === 'manager' || role === 'admin');
      rail.innerHTML = selectedPanel(view, item, config, requests, choice) + (config.hideNextLesson ? '' : nextPanel(config.nextLesson)) +
        (allowOptions ? addonDialogMarkup(view, item?.kind === 'optional' ? item.id : '') : '') +
        (item ? '<button type="button" class="hst-back-to-map" data-hst-back>К карте навыков</button>' : '');
      for (const button of map.querySelectorAll('[data-hst-select]')) {
        const chosen = button.dataset.hstSelect === choice?.nodeId;
        const node = all.get(button.dataset.hstSelect);
        button.classList.toggle('hst-node-chosen', chosen);
        button.setAttribute('aria-label', node.title + ' · ' + names[node.status] + (chosen ? ' · Выбран' : ''));
      }
    }

    function select(id) {
      if (!all.has(id) || pending) return;
      selected = id;
      map.querySelectorAll('[data-hst-select]').forEach((item) => item.setAttribute('aria-pressed', String(item.dataset.hstSelect === id)));
      refreshRail();
    }

    refreshRail();

    root.addEventListener('change', (event) => {
      if (event.target.matches('[data-hst-option]')) select(event.target.value);
    });

    root.addEventListener('click', async (event) => {
      const pick = event.target.closest('[data-hst-select]');
      if (pick) {
        select(pick.dataset.hstSelect);
        if (root.clientWidth <= 680) rail.scrollIntoView?.({ block:'nearest' });
        return;
      }
      if (event.target.closest('[data-hst-back]')) {
        const item = map.querySelector('[data-hst-select][aria-pressed="true"]') || map.querySelector('.hst-map-scroll');
        item?.scrollIntoView?.({ block:'nearest' });
        item?.focus({ preventScroll:true });
        return;
      }
      const node = all.get(selected);
      if (!node) return;
      const choose = event.target.closest('[data-hst-choose]');
      if (choose && config.onChoose && !pending) {
        pending = true;
        choose.disabled = true;
        const status = rail.querySelector('.hst-action-status');
        status.textContent = 'Сохраняем выбор…';
        try {
          const result = await config.onChoose({nodeId:node.id,topicIds:node.topicIds,title:node.title,subjectId:node.subjectId});
          if (!result?.skillChoice) throw new Error('Choice not saved');
          choice = result.skillChoice;
          refreshRail();
          const confirmation = rail.querySelector('.hst-choice-status');
          confirmation?.setAttribute('tabindex','-1');
          confirmation?.focus({preventScroll:true});
        } catch (error) {
          status.textContent = error.publicMessage || 'Не удалось сохранить выбор навыка.';
          choose.disabled = false;
        } finally {
          pending = false;
        }
        return;
      }
      const details = event.target.closest('[data-hst-learn]');
      if (details) {
        const panel = rail.querySelector('.hst-details-body');
        panel.hidden = !panel.hidden;
        details.setAttribute('aria-expanded', String(!panel.hidden));
        if (!panel.hidden && node.status === 'current' && config.onLearn) config.onLearn(node);
        return;
      }
      const request = event.target.closest('[data-hst-request]');
      if (!request || !config.onRequest || pending || node.kind !== 'optional') return;
      pending = true;
      request.disabled = true;
      const status = rail.querySelector('.hst-action-status');
      status.textContent = 'Отправляем запрос…';
      try {
        const result = await config.onRequest({
          nodeId: node.id, title: node.title, subjectId: node.subjectId, studentId: config.studentId,
          topicIds: node.topicIds, duration: node.hours, hours: node.hours, price: node.price,
        });
        if (result === false) throw new Error('Request failed');
        const changed = Array.isArray(result?.skillRequests) ? result.skillRequests : [{topicId:node.topicIds[0],status:'pending'}];
        const changedIds = new Set(changed.map(item => item.topicId));
        requests = [...requests.filter(item => !changedIds.has(item.topicId)),...changed];
        refreshRail();
        const target = rail.querySelector('.hst-request-state');
        target?.setAttribute('tabindex', '-1');
        target?.focus({ preventScroll:true });
      } catch (error) {
        status.textContent = error.publicMessage || 'Запрос пока не отправлен. Повторите попытку.';
        request.disabled = false;
      } finally {
        pending = false;
      }
    });

    if ((role === 'manager' || role === 'admin') && requests.length && (config.onSchedule || config.onDecline)) {
      root.append(renderRequests(requests, config));
    }
    return root;
  }

  window.SkillTree = { build, render, renderRequests };
})();
