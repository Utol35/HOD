(() => {
  'use strict';

  const roles = {
    student: 'Кабинет ученика',
    parent: 'Кабинет родителя',
    tutor: 'Кабинет репетитора',
  };
  const icons = {
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
    book: '<path d="M12 7v14m0-14C8 5 6 5 3 5v14c3 0 6 0 9 2m0-14c4-2 6-2 9-2v14c-3 0-6 0-9 2"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    chart: '<path d="M5 18v-4m5 4V9m5 9v-6m5 6V5"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5zm9 9-9 5-9-5m18 4-9 5-9-5"/>',
    pen: '<path d="m16 4 4 4m-2-6a2.8 2.8 0 0 1 4 4L10 18l-6 2 2-6z"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2"/>',
    flag: '<path d="M5 22V3m0 1c6-5 10 5 15 0v12c-5 5-9-5-15 0"/>',
    lock: '<rect x="4" y="10" width="16" height="12" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
    circle: '<circle cx="12" cy="12" r="9"/><path d="M12 8v4m0 4h.01"/>',
    spark: '<path d="M11 2 9 8 3 10l6 2 2 6 2-6 6-2-6-2zm7 13 1 3 3 1-3 1-1 3-1-3-3-1 3-1z"/>',
  };

  const format = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 });
  const dayFormat = new Intl.DateTimeFormat('ru-RU', { timeZone: 'Europe/Moscow', day: 'numeric', month: 'long' });
  const weekFormat = new Intl.DateTimeFormat('ru-RU', { timeZone: 'Europe/Moscow', weekday: 'short' });
  const timeFormat = new Intl.DateTimeFormat('ru-RU', { timeZone: 'Europe/Moscow', hour: '2-digit', minute: '2-digit' });
  const fields = [
    ['summary', 'Как прошло занятие', 'Что разобрали и какой результат получили'],
    ['strengths', 'Что получилось', 'В чём ученик показал уверенность'],
    ['improvements', 'Что улучшить', 'Над чем стоит поработать на следующем занятии'],
    ['homework', 'Домашнее задание', 'Какие задания выполнить к следующему занятию'],
    ['homeworkReason', 'Зачем это задание', 'Как задание поможет закрепить пройденное'],
  ];

  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  const number = (value) => format.format(Number(value) || 0);
  const list = (value) => Array.isArray(value) ? value : [];
  const color = (value) => /^#[0-9a-f]{6}$/i.test(value) ? value : '#6840cc';
  const percent = (value) => Math.min(100, Math.max(0, Math.round(Number(value) || 0)));
  const svg = (name, size = 20) => '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (icons[name] || '') + '</svg>';
  const iso = (value) => {
    const date = new Date(value || '');
    return Number.isFinite(date.getTime()) ? date : null;
  };
  const first = (value) => String(value || '').trim().split(/\s+/)[0];
  const shortDate = (value) => {
    const date = iso(value);
    return date ? dayFormat.format(date) : 'Дата уточняется';
  };
  const dateTime = (value) => {
    const date = iso(value);
    return date ? weekFormat.format(date) + ', ' + dayFormat.format(date) + ' · ' + timeFormat.format(date) : 'Время уточняется';
  };
  const sortTime = (one, two) => (iso(one.startAt)?.getTime() || 0) - (iso(two.startAt)?.getTime() || 0);
  const cancelled = (lesson) => ['cancelled', 'canceled'].includes(lesson.status);
  const finished = (lesson) => Boolean(lesson.report || ['completed', 'done', 'finished'].includes(lesson.status));
  const dayName = (value) => {
    const date = iso(value);
    return date ? new Intl.DateTimeFormat('ru-RU', { timeZone: 'Europe/Moscow', day: '2-digit' }).format(date) : '—';
  };

  function canonicalRole(role) {
    return role === 'learner' ? 'student' : role;
  }

  function frame(role, body, demo = false) {
    const label = roles[role] || 'Учебный кабинет';
    return '<header class="vc-header"><div class="vc-header-inner"><div class="vc-brand"><img src="mark.svg" width="35" height="35" alt="">' +
      '<strong>ХОД</strong></div><span class="vc-header-role">' + esc(label) + '</span></div></header>' +
      '<main class="vc-body" tabindex="-1">' + (demo ? '<p class="vc-demo">' + svg('circle', 16) + 'Демонстрационный кабинет</p>' : '') +
      '<p class="vc-app-status" role="status"></p>' + body + '</main>';
  }

  function hero(kicker, name, description, meta = '') {
    return '<section class="vc-hero"><div class="vc-hero-map" aria-hidden="true"><i></i><i></i><i></i><b>' +
      svg('flag', 24) + '</b></div><div class="vc-hero-content"><p class="vc-hero-kicker">' + esc(kicker) +
      '</p><h1>' + esc(name) + '</h1><p class="vc-hero-description">' + esc(description) + '</p>' +
      (meta ? '<span class="vc-hero-badge">' + svg('book', 15) + esc(meta) + '</span>' : '') + '</div></section>';
  }

  function card(label, title, body, classes = '', section = '') {
    return '<section class="vc-card ' + classes + '"' + (section ? ' data-cabinet-section="' + section + '"' : '') +
      '><div class="vc-card-heading"><span class="vc-icon-box">' + svg(label, 19) +
      '</span><h2>' + esc(title) + '</h2></div>' + body + '</section>';
  }

  function empty(text) {
    return '<p class="vc-empty">' + esc(text) + '</p>';
  }

  function topicProgress(topics) {
    const required = topics.filter((topic) => !topic.optional);
    const completed = required.filter((topic) => topic.completed);
    const sum = (items) => items.reduce((total, topic) => total + (Number(topic.hours) || 0), 0);
    return {
      completedTopics: completed.length,
      totalTopics: required.length,
      completedHours: sum(completed),
      totalHours: sum(required),
      percent: required.length ? completed.length / required.length * 100 : 0,
    };
  }

  function studentTopics(track) {
    const checked = new Set(list(track.completedTopicIds));
    return list(track.topics).map((topic) => ({ ...topic, completed: Boolean(topic.completed || checked.has(topic.id)) }));
  }

  function progressRing(progress) {
    const done = percent(progress.percent);
    return '<div class="vc-ring" style="--vc-percent:' + done + '%" role="meter" aria-label="Процент пройденных тем" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' +
      done + '"><div class="vc-ring-value"><strong>' + done + '%</strong><span>пройдено</span></div></div>';
  }

  function subjectRows(subjects, topics) {
    const required = topics.filter((topic) => !topic.optional);
    const rows = subjects.filter((subject) => required.some((topic) => topic.subjectId === subject.id));
    if (!rows.length) return empty('В программе пока нет обязательных тем.');
    return '<div class="vc-subjects">' + rows.map((subject) => {
      const progress = topicProgress(required.filter((topic) => topic.subjectId === subject.id));
      const done = percent(progress.percent);
      return '<div class="vc-subject"><div class="vc-subject-meta"><span><i style="--vc-subject:' + color(subject.color) +
        '"></i>' + esc(subject.name) + '</span><small>' + number(progress.completedTopics) + ' из ' + number(progress.totalTopics) +
        ' тем</small></div><div class="vc-meter" role="meter" aria-label="' + esc(subject.name) +
        '" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + done + '"><i style="--vc-progress:' +
        done + '%;--vc-subject:' + color(subject.color) + '"></i></div></div>';
    }).join('') + '</div>';
  }

  function planLessons(data) {
    const agenda = data.track?.agenda;
    const scheduled = list(data.lessons).filter(lesson => !cancelled(lesson));
    return list(Array.isArray(agenda) ? agenda : agenda?.sessions)
      .filter(item => !item.lessonId && iso(item.startAt) && !scheduled.some(lesson =>
        Date.parse(lesson.startAt) === Date.parse(item.startAt) && lesson.subjectId === item.subjectId && lesson.title === item.title))
      .map((item, index) => ({
        ...item, id: 'study-' + (item.id || index), source: 'plan',
        subjectName: data.track?.subjects?.find(subject => subject.id === item.subjectId)?.name,
        status: ['completed', 'missed'].includes(item.status) ? item.status : 'planned',
      }));
  }

  function durationText(minutes) {
    const whole = Math.round(Number(minutes) || 0);
    if (whole < 60) return number(whole) + ' мин';
    return number(Math.floor(whole / 60)) + ' ч' + (whole % 60 ? ' ' + number(whole % 60) + ' мин' : '');
  }

  function progressMarkup(data, topics, lessons) {
    const track = data.track || {};
    const progress = data.progress || topicProgress(topics);
    if (!progress.totalTopics && !lessons.length) return empty('Прогресс появится после назначения учебного трека.');
    const finishedEvents = lessons.filter(finished);
    const missed = lessons.filter(lesson => lesson.status === 'missed');
    const latest = [...finishedEvents].sort(sortTime).at(-1);
    const minutes = finishedEvents.reduce((sum, lesson) => sum + (Number(lesson.duration) || 0), 0);
    const firstLabel = '<strong>' + number(progress.completedTopics) + ' <small>из ' + number(progress.totalTopics) +
      '</small></strong><span>Обязательные темы</span>';
    const schedule = lessons.length ? '<dl class="vc-outcomes">' +
      '<div><dt>Выполнено по расписанию</dt><dd>' + esc(durationText(minutes)) + '</dd></div>' +
      '<div><dt>Пропущено</dt><dd>' + number(missed.length) + '</dd></div></dl>' : '';
    return '<div class="vc-progress"><div>' + progressRing(progress) + '</div><div class="vc-outcome-summary">' +
      '<div class="vc-required-summary">' + firstLabel + '</div>' + schedule + '</div></div>' +
      subjectRows(list(track.subjects), topics) +
      (latest ? '<div class="vc-latest-result"><span class="vc-check">' + svg('check', 15) +
        '</span><div><small>Последнее выполненное</small><strong>' + esc(latest.title) + '</strong></div><time datetime="' +
        esc(latest.startAt) + '">' + esc(shortDate(latest.startAt)) + '</time></div>' : '');
  }

  function nextLesson(lesson, role = 'student') {
    if (!lesson) return empty('Ближайших занятий в расписании пока нет.');
    const date = iso(lesson.startAt);
    const person = lesson.format === 'self' ? 'Самостоятельно' : role === 'tutor' ? lesson.learner?.name : lesson.tutor?.name;
    return '<div class="vc-next-date"><span>' + dayName(lesson.startAt) + '</span><div><strong>' + esc(shortDate(lesson.startAt)) +
      '</strong><small>' + (date ? esc(timeFormat.format(date)) + ' МСК' : 'Время уточняется') +
      (lesson.duration ? ' · ' + number(lesson.duration) + ' мин' : '') + '</small></div></div><h3 class="vc-next-title">' +
      esc(lesson.title) + '</h3>' +
      (person ? '<div class="vc-small-row">' + svg('user', 16) + '<span>' + esc(person) + '</span></div>' : '') +
      (window.VektorCalendar ? '<button class="vc-link vc-next-action" type="button" data-calendar-lesson="' + esc(lesson.id) + '">Открыть занятие</button>' : '');
  }

  function homeworkMarkup(homework, lesson) {
    const assignment = homework?.task || lesson?.homework || lesson?.report?.homework;
    const reason = homework?.reason || lesson?.homeworkReason || lesson?.report?.homeworkReason;
    if (!assignment) return empty('Домашнее задание появится здесь после отчёта репетитора.');
    return '<div class="vc-homework"><strong>' + esc(homework?.lessonTitle || lesson?.subjectName || lesson?.title || 'Задание к уроку') + '</strong><p class="vc-text">' +
      esc(assignment) + '</p>' + (reason ? '<div class="vc-explainer"><strong>Зачем это задание</strong><p class="vc-text">' +
      esc(reason) + '</p></div>' : '') + '</div>';
  }

  function sectionNav(items) {
    return '<nav class="vc-shortcuts" aria-label="Разделы кабинета">' + items.map(([section, glyph, label]) =>
      '<button type="button" class="vc-link" data-cabinet-jump="' + section + '">' + svg(glyph, 16) + esc(label) + '</button>').join('') + '</nav>';
  }

  function calendarCard() {
    return window.VektorCalendar ? card('calendar', 'Расписание', '<div data-cabinet-calendar></div>', 'vc-calendar-card', 'schedule') : '';
  }

  function upcoming(lessons) {
    return lessons.find(lesson => !cancelled(lesson) && !finished(lesson) && lesson.status !== 'missed' &&
      (iso(lesson.startAt)?.getTime() || 0) > Date.now());
  }

  function studentMarkup(data) {
    const track = data.track || {};
    const topics = studentTopics(track);
    const lessons = list(data.lessons).filter(lesson => !cancelled(lesson)).sort(sortTime);
    const study = planLessons(data);
    const calendarItems = [...lessons, ...study].sort(sortTime);
    const learner = data.learner?.name || 'Ученик';
    const own = canonicalRole(data.role) === 'student';
    const latestHomework = [...lessons].reverse().find(lesson => lesson.homework || lesson.report?.homework);
    const title = own ? first(learner) + ', ваш учебный трек' : 'Учебный план ученика';
    const description = own ? (track.name || 'Ваш план обучения') : learner + (track.name ? ' · ' + track.name : '');
    const map = data.track && window.SkillTree;
    const links = [];
    if (window.VektorCalendar) links.push(['schedule', 'calendar', 'Расписание']);
    if (data.track) links.push(['progress', 'chart', 'Прогресс программы']);
    if (map) links.push(['skills', 'layers', 'Карта навыков']);
    return hero(track.programId ? 'Подготовка к поступлению' : 'Учебная программа', title, description, track.weeks ? number(track.weeks) + ' нед. подготовки' : '') +
      (links.length ? sectionNav(links) : '') +
      '<div class="vc-priority-grid">' +
        card('calendar', 'Следующее занятие', nextLesson(upcoming(calendarItems)), 'vc-priority-card') +
        card('book', 'Домашнее задание', homeworkMarkup(data.homework, latestHomework), 'vc-priority-card') +
      '</div>' +
      calendarCard() +
      (data.track ? card('chart', 'Прогресс программы', progressMarkup(data, topics, calendarItems), 'vc-progress-card', 'progress') : '') +
      (map ? '<section class="vc-tree-card" data-cabinet-section="skills" aria-label="Карта навыков"><div data-cabinet-tree></div></section>' : '');
  }

  function needsReport(lesson) {
    const start = iso(lesson.startAt)?.getTime();
    return !lesson.source && (!lesson.status || lesson.status === 'scheduled') && !finished(lesson) && Number.isFinite(start) &&
      start + (Number(lesson.duration) || 0) * 60000 <= Date.now();
  }

  function tutorQueue(lessons) {
    const due = lessons.filter(needsReport).sort((left, right) => sortTime(right, left));
    if (!due.length) return empty('Занятий без отчёта пока нет.');
    const rows = items => '<ul>' + items.map(lesson => '<li><div><strong>' + esc(lesson.title) + '</strong><small>' +
      esc([lesson.learner?.name, shortDate(lesson.startAt)].filter(Boolean).join(' · ')) + '</small></div>' +
      '<button class="vc-link" type="button" data-cabinet-lesson="' + esc(lesson.id) +
      '" aria-label="' + esc('Написать отчёт · ' + lesson.title) + '">Написать отчёт</button></li>').join('') + '</ul>';
    return '<div class="vc-report-queue"><p><strong>' + number(due.length) + '</strong> к заполнению</p>' +
      rows(due.slice(0, 3)) + (due.length > 3 ? '<details class="vc-report-more"><summary>Остальные отчёты</summary>' +
        rows(due.slice(3)) + '</details>' : '') + '</div>';
  }

  function summaryMarkup(lesson, lessons) {
    if (!lesson) return empty('Выберите занятие, чтобы увидеть сведения об ученике.');
    const latest = lessons.filter((item) => item.learner?.id === lesson.learner?.id && item.track?.id === lesson.track?.id && item.report).sort((a, b) => {
      const time = (item) => iso(item.report.updatedAt || item.startAt)?.getTime() || 0;
      return time(b) - time(a);
    })[0]?.report;
    const progress = lesson.progress || lesson.track?.progress || topicProgress(list(lesson.topics));
    const done = percent(progress.percent);
    const learningProfile = lesson.learner?.learningProfile;
    return '<h3 class="vc-summary-name">' + esc(lesson.learner?.name || 'Ученик') + '</h3><p class="vc-muted">' +
      esc(lesson.track?.name || lesson.subjectName || '') + '</p>' +
      (learningProfile ? '<p class="vc-text vc-learning-profile">' + esc(learningProfile) + '</p>' : '') +
      '<div class="vc-subject-meta vc-summary-progress"><span>Прогресс по темам</span><small>' +
      number(progress.completedTopics) + ' из ' + number(progress.totalTopics) + '</small></div><div class="vc-meter" role="meter" aria-label="Прогресс по темам" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' +
      done + '"><i style="--vc-progress:' + done + '%;--vc-subject:#6840cc"></i></div>' + (latest ?
      '<div class="vc-evidence"><section><strong>' + svg('spark', 16) + 'Сильные стороны</strong><p class="vc-text">' +
      esc(latest.strengths) + '</p></section><section><strong>' + svg('flag', 16) + 'Зоны развития</strong><p class="vc-text">' +
      esc(latest.improvements) + '</p></section></div>' : empty('Сильные стороны и зоны развития появятся после первого отчёта.'));
  }

  function reportForm(lesson) {
    if (!lesson) return empty('Выберите занятие в расписании.');
    if (cancelled(lesson)) return empty('Для отменённого занятия отчёт недоступен.');
    const report = lesson.report || {};
    const checked = new Set(list(report.completedTopicIds));
    const topics = list(lesson.topics).filter((topic) => !lesson.subjectId || topic.subjectId === lesson.subjectId);
    return '<p class="vc-muted vc-report-lesson">' + esc(lesson.title) + ' · ' + esc(dateTime(lesson.startAt)) + '</p>' +
      '<form class="vc-report" data-cabinet-report>' + fields.map(([name, label, hint]) =>
        '<label>' + label + '<textarea name="' + name + '" required maxlength="3000" rows="2" placeholder="' + hint +
        '">' + esc(report[name]) + '</textarea></label>').join('') + (topics.length ?
        '<details class="vc-topic-options"><summary>Отметить пройденные темы</summary><p>Учитываются в прогрессе программы.</p><div>' +
        topics.map((topic) => '<label><input type="checkbox" name="completedTopicIds" value="' + esc(topic.id) + '"' +
        (checked.has(topic.id) ? ' checked' : '') + (topic.completed && !checked.has(topic.id) ? ' disabled' : '') +
        '><span>' + esc(topic.name) + (topic.completed && !checked.has(topic.id) ? ' <small>Уже пройдено</small>' : '') + '</span></label>').join('') +
        '</div></details>' : '') + '<button class="vc-primary" type="submit">' + svg('check', 17) +
        (lesson.report ? 'Обновить отчёт' : 'Сохранить отчёт') + '</button><p class="vc-form-status" aria-live="polite"></p></form>';
  }

  function tutorMarkup(data, selected) {
    const lessons = list(data.lessons).sort(sortTime);
    const lesson = lessons.find(item => item.id === selected);
    const name = data.tutor?.name || 'Репетитор';
    return hero('Учебное сопровождение', 'Занятия и отчёты', name) +
      sectionNav([['schedule', 'calendar', 'Расписание'], ['report', 'pen', 'Отчёт о занятии']]) +
      '<div class="vc-priority-grid">' +
        card('calendar', 'Следующее занятие', nextLesson(upcoming(lessons), 'tutor'), 'vc-priority-card') +
        card('pen', 'Отчёты к заполнению', tutorQueue(lessons), 'vc-priority-card') +
      '</div>' +
      calendarCard() +
      '<div class="vc-columns vc-tutor-columns" data-cabinet-section="report" data-cabinet-report-panel tabindex="-1"><div class="vc-column">' +
      card('pen', 'Отчёт о занятии', reportForm(lesson)) + '</div><div class="vc-column">' +
      card('user', 'Сведения об ученике', summaryMarkup(lesson, lessons)) + '</div></div>';
  }

  function makeBoard(initialData, { demo = false, saveReport, requestAction, reload } = {}) {
    const data = { ...initialData, lessons: [...list(initialData.lessons)] };
    const role = canonicalRole(data.role);
    const board = document.createElement('div');
    board.className = 'vc';
    const available = data.lessons.filter((item) => !cancelled(item)).sort(sortTime);
    const calendarState = {};
    let selected = available.findLast(needsReport)?.id || available.findLast(item => item.report)?.id;
    let saving = false;
    let refreshing = false;

    function reportDraft() {
      const form = board.querySelector('[data-cabinet-report]');
      if (!form) return null;
      return new Map([...form.querySelectorAll('textarea, input[type="checkbox"]')].map(input => [
        input.type === 'checkbox' ? input.value : input.name,
        input.type === 'checkbox' ? input.checked : input.value,
      ]));
    }

    function status(message) {
      board.querySelector('.vc-app-status').textContent = message;
    }

    function describe(lesson) {
      return [lesson.subjectName, role === 'tutor' ? lesson.learner?.name : lesson.tutor?.name].filter(Boolean).join(' · ');
    }

    function showLesson(lesson, opener) {
      if (!window.VektorCalendar || saving) return;
      const isStudy = lesson.source === 'plan';
      const isReserve = lesson.source === 'reserve';
      const canMove = !lesson.source && (requestAction || demo);
      window.VektorCalendar.openLesson({
        lesson, opener, details: isReserve ? 'Время оставлено свободным в учебном плане.' : isStudy ? 'План подготовки' : describe(lesson),
        onReport: role === 'tutor' && !lesson.source && !cancelled(lesson) ? () => selectLesson(lesson.id, true) : undefined,
        reportAction: lesson.report ? 'Открыть отчёт' : 'Написать отчёт',
        loadSlots: canMove && requestAction ? args => requestAction({ action: 'availability', ...args }) : undefined,
        onMove: canMove ? async args => {
          let updated;
          if (requestAction) {
            try {
              const result = await requestAction({ action: 'reschedule', ...args });
              updated = result.lesson;
            } catch (error) {
              if (['lesson_unavailable', 'lesson_not_found', 'workspace_changed'].includes(error.code)) await reloadBoard(true);
              throw error;
            }
          } else {
            const start = Date.parse(args.startAt);
            const end = start + lesson.duration * 60000;
            const conflict = data.lessons.some(item => item.id !== lesson.id && !cancelled(item) && !finished(item) &&
              start < Date.parse(item.startAt) + item.duration * 60000 && end > Date.parse(item.startAt));
            if (conflict) throw new Error('Это время занято. Выберите другое время занятия.');
            updated = { ...lesson, startAt: args.startAt };
          }
          if (!updated?.startAt) throw new Error('Не удалось обновить занятие.');
          data.lessons = data.lessons.map(item => item.id === updated.id ? { ...item, ...updated } : item);
          calendarState.day = calendarState.selected = window.VektorCalendar.moscowDay(updated.startAt);
          calendarState.dayFocus = true;
          if (reload) await reloadBoard(true);
          else refresh(true);
          status(demo && !requestAction ? 'Время изменено в демонстрации.' : 'Занятие перенесено.');
        } : undefined
      });
    }

    function refresh(preserveReport = false) {
      const draft = preserveReport ? reportDraft() : null;
      board.innerHTML = frame(role, role === 'tutor' ? tutorMarkup(data, selected) : studentMarkup(data), demo);
      if (draft) {
        for (const input of board.querySelectorAll('[data-cabinet-report] textarea, [data-cabinet-report] input[type="checkbox"]')) {
          const key = input.type === 'checkbox' ? input.value : input.name;
          if (!draft.has(key)) continue;
          if (input.type === 'checkbox' && !input.disabled) input.checked = draft.get(key);
          else if (input.type !== 'checkbox') input.value = draft.get(key);
        }
      }
      const schedule = board.querySelector('[data-cabinet-calendar]');
      if (schedule) {
        const agenda = data.track?.agenda;
        const planned = planLessons(data);
        const occupied = new Set([...data.lessons, ...planned]
          .filter(lesson => !cancelled(lesson) && lesson.reserveSlotId)
          .map(lesson => lesson.reserveSlotId));
        const reserves = window.VektorCalendar.reserveEntries(data.track?.reserveSlots || agenda?.reserveSlots, {
          trackId: data.track?.id
        }, occupied);
        schedule.append(window.VektorCalendar.render({
          lessons: [...data.lessons, ...planned, ...reserves], state: calendarState,
          onSelect: showLesson, describe: lesson => lesson.source === 'reserve' ? 'Резерв плана' : lesson.source === 'plan' ? 'План подготовки' : describe(lesson),
          describeStatus: lesson => needsReport(lesson) ? (role === 'tutor' ? 'Нужен отчёт' : 'Ожидает отчёта') : undefined,
        }));
      }
      const tree = board.querySelector('[data-cabinet-tree]');
      if (tree) {
        tree.append(window.SkillTree.render({
          track: { ...data.track, topics: studentTopics(data.track) },
          studentId: data.learner?.id,
          role,
          options: data.skillOptions,
          requests: list(data.skillRequests),
          choice: data.skillChoice,
          selectedId: data.skillChoice?.nodeId,
          hideNextLesson: true,
          onChoose: requestAction || demo ? async ({ nodeId, topicIds }) => {
            const payload = { action: 'choose_skill', trackId: data.track.id, nodeId, topicIds };
            const result = requestAction ? await requestAction(payload) : {
              skillChoice: { ...payload, studentId: data.learner?.id, updatedAt: new Date().toISOString() }
            };
            data.skillChoice = result.skillChoice;
            return result;
          } : undefined,
          onRequest: requestAction || demo ? async ({ topicIds }) => {
            const result = requestAction ? await requestAction({ action: 'request_skills', trackId: data.track.id, topicIds }) : {
              skillRequests: [...list(data.skillRequests), ...topicIds.map(topicId => {
                const topic = studentTopics(data.track).find(item => item.id === topicId);
                return { id: 'demo-request-' + topicId, trackId: data.track.id, studentId: data.learner?.id, topicId, title: topic?.name || 'Дополнительная тема', subjectId: topic?.subjectId, hours: topic?.hours, status: 'pending' };
              })]
            };
            data.skillRequests = list(result.skillRequests);
            return result;
          } : undefined,
        }));
      }
      if (reload && schedule) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'vc-link vc-calendar-refresh';
        button.dataset.calendarRefresh = '';
        button.textContent = 'Обновить расписание';
        schedule.closest('.vc-calendar-card')?.querySelector('.vc-card-heading')?.append(button);
      }
    }

    async function reloadBoard(quiet = false) {
      if (refreshing) return;
      refreshing = true;
      try {
        const fresh = await reload?.();
        if (fresh && canonicalRole(fresh.role) === role) Object.assign(data, fresh);
        refresh(true);
        if (!quiet) status('Расписание обновлено.');
      } catch (error) {
        if (quiet) refresh(true);
        else status(error.publicMessage || 'Не удалось обновить расписание.');
      } finally {
        refreshing = false;
      }
    }

    function selectLesson(id, openReport = false) {
      if (saving) return;
      const sameLesson = selected === id;
      selected = id;
      refresh(sameLesson);
      if (openReport) jump('report');
    }

    function jump(destination) {
      const section = [...board.querySelectorAll('[data-cabinet-section]')].find(item => item.dataset.cabinetSection === destination);
      if (!section) return;
      const heading = section.querySelector('h2') || section;
      heading.setAttribute('tabindex', '-1');
      heading.focus({ preventScroll: true });
      section.scrollIntoView?.({ block: 'start', behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    }

    refresh();
    board.addEventListener('click', (event) => {
      const button = event.target.closest('[data-cabinet-lesson], [data-calendar-lesson], [data-calendar-refresh], [data-cabinet-jump]');
      if (!button || saving) return;
      if (button.dataset.cabinetJump) {
        jump(button.dataset.cabinetJump);
        return;
      }
      if (Object.hasOwn(button.dataset, 'calendarRefresh')) {
        void reloadBoard();
        return;
      }
      if (button.dataset.calendarLesson) {
        const lesson = [...data.lessons, ...planLessons(data)].find(item => item.id === button.dataset.calendarLesson);
        if (lesson) showLesson(lesson, button);
      } else {
        selectLesson(button.dataset.cabinetLesson, true);
      }
    });

    board.addEventListener('submit', async (event) => {
      const form = event.target.closest('[data-cabinet-report]');
      if (!form) return;
      event.preventDefault();
      if (saving) return;
      const status = form.querySelector('.vc-form-status');
      const values = new FormData(form);
      const text = Object.fromEntries(fields.map(([name]) => [name, String(values.get(name) || '').trim()]));
      if (Object.values(text).some((value) => !value)) {
        status.textContent = 'Заполните все поля отчёта.';
        return;
      }

      const payload = { lessonId: selected, ...text, completedTopicIds: values.getAll('completedTopicIds') };
      const submit = form.querySelector('button[type="submit"]');
      saving = true;
      submit.disabled = true;
      status.textContent = 'Сохраняем отчёт…';
      try {
        const previous = data.lessons.find((item) => item.id === selected);
        const result = saveReport ? await saveReport(payload) : { report: { ...payload, updatedAt: new Date().toISOString() } };
        const report = result.report;
        const completed = new Set(list(report.completedTopicIds));
        const prior = new Set(list(previous?.report?.completedTopicIds));
        data.lessons = result.data?.lessons || data.lessons.map((item) => {
          if (item.learner?.id !== previous?.learner?.id || item.track?.id !== previous?.track?.id) return item;
          const topics = list(item.topics).map((topic) => ({
            ...topic, completed: completed.has(topic.id) || (topic.completed && !prior.has(topic.id)),
          }));
          return { ...item, topics, progress: topicProgress(topics), ...(item.id === selected ? { report, status: 'completed' } : {}) };
        });
        refresh();
        board.querySelector('.vc-form-status').textContent = demo ? 'Демонстрационный отчёт сохранён.' : 'Отчёт сохранён.';
        board.querySelector('.vc-report button[type="submit"]')?.focus({ preventScroll: true });
      } catch (error) {
        status.textContent = error.publicMessage || 'Отчёт пока не сохранён. Повторите попытку.';
        submit.disabled = false;
      } finally {
        saving = false;
      }
    });
    return board;
  }

  function sample(role) {
    function relative(day, hour) {
      const now = new Date();
      return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + day, hour - 3)).toISOString();
    }
    const tutor = { id: 'demo-tutor', name: 'Ирина Соколова' };
    const learner = { id: 'demo-student', name: 'Демо-ученик 1' };
    const other = { id: 'demo-second-student', name: 'Михаил Новиков' };
    const subjects = [
      { id: 'math', name: 'Профильная математика', color: '#6955c5' },
      { id: 'informatics', name: 'Информатика', color: '#3d9d82' },
      { id: 'russian', name: 'Русский язык', color: '#d88943' },
    ];
    const topics = [
      ['math', 'Функции и графики', 6, true],
      ['math', 'Показательные уравнения', 8, true],
      ['math', 'Тригонометрия', 8, true],
      ['math', 'Производная и экстремумы', 8, false],
      ['math', 'Планиметрия', 10, false],
      ['informatics', 'Системы счисления', 6, true],
      ['informatics', 'Алгоритмы и циклы', 8, true],
      ['informatics', 'Графы и деревья', 8, false],
      ['informatics', 'Анализ программ', 6, false],
      ['russian', 'Орфография', 8, true],
      ['russian', 'Пунктуация', 8, false],
      ['russian', 'Сочинение ЕГЭ', 10, false],
    ].map(([subjectId, name, hours, completed], index) => ({ id: 'demo-topic-' + index, subjectId, name, hours, completed }));
    const track = { id: 'demo-track', name: 'Программная инженерия · МГТУ им. Баумана', weeks: 16, subjects, topics };
    const last = {
      lessonId: 'demo-s1', summary: 'Разобрали формулы приведения и задания на преобразования.',
      strengths: 'Алиса быстро выбирает подходящую формулу и объясняет ход решения.',
      improvements: 'Перед ответом стоит проверять знаки функций и область допустимых значений.',
      homework: 'Решить 6 уравнений из блока «Тригонометрия» и записать ограничения для каждого решения.',
      homeworkReason: 'Проверка ограничений поможет закрепить навык и реже терять баллы на проверке корней.',
      completedTopicIds: ['demo-topic-2'], updatedAt: relative(-4, 17),
    };
    const completedLesson = (id, title, subjectId, day, report = null) => ({
      id, title, subjectId, subjectName: subjects.find((item) => item.id === subjectId).name,
      startAt: relative(day, 17), duration: 60, status: 'completed', tutor,
      learner, track: { id: track.id, name: track.name }, topics, report,
    });
    const upcoming = {
      ...completedLesson('demo-s2', 'Производная и экстремумы', 'math', 2),
      status: 'scheduled', report: null,
    };
    const recent = completedLesson('demo-s1', 'Тригонометрические уравнения', 'math', -4, last);
    if (role === 'tutor') {
      return { role, tutor, lessons: [recent, {
        ...upcoming, id: 'demo-s3', title: 'Разбор задач с параметром', startAt: relative(-1, 16),
      }, upcoming, { ...upcoming, id: 'demo-s4', title: 'Графики функций', startAt: relative(4, 16), learner: other }] };
    }
    return { role, learner, track, progress: topicProgress(topics), lessons: [
      completedLesson('demo-s0', 'Функции и графики', 'math', -33),
      completedLesson('demo-s01', 'Задачи на алгоритмы', 'informatics', -20),
      completedLesson('demo-s02', 'Разбор орфографии', 'russian', -14),
      completedLesson('demo-s03', 'Показательные уравнения', 'math', -8),
      recent, upcoming,
    ] };
  }

  async function request(token, payload) {
    const response = await fetch('/api/cabinet', {
      method: payload ? 'POST' : 'GET',
      credentials: 'omit',
      cache: 'no-store',
      referrerPolicy: 'no-referrer',
      headers: { Authorization: 'Bearer ' + token, ...(payload ? { 'Content-Type': 'application/json' } : {}) },
      ...(payload ? { body: JSON.stringify(payload) } : {}),
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) {
      let result;
      try { result = await response.json(); } catch {}
      const error = new Error('Cabinet request failed');
      error.code = result?.error;
      error.publicMessage = ({
        calendar_conflict: 'Это время занято у ученика или репетитора. Выберите свободный интервал.',
        protected_rest: 'Это время оставлено для отдыха. Выберите другой интервал.',
        lesson_unavailable: 'Занятие изменилось. Откройте его снова в календаре.',
        lesson_not_found: 'Это занятие больше недоступно.',
        invalid_lesson: 'Проверьте новое время занятия.',
        skill_unavailable: 'Этот навык ещё недоступен. Обновите кабинет и выберите доступный навык.',
        invalid_topic: 'Выбранной темы нет в этом учебном треке.',
      })[error.code] || ({
        401: 'Ссылка недействительна или отозвана. Запросите новую ссылку у менеджера.',
        403: 'Доступ к кабинету ограничен. Запросите новую ссылку у менеджера.',
        404: 'Кабинет по этой ссылке недоступен. Свяжитесь с менеджером.',
        409: 'Назначение изменилось. Обновите кабинет и проверьте расписание.',
      })[response.status] || 'Кабинет временно недоступен. Повторите попытку позже.';
      throw error;
    }
    return response.json();
  }

  function simpleState(title, text, actions = '') {
    const root = document.createElement('div');
    root.className = 'vc';
    root.innerHTML = frame(null, '<section class="vc-message"><div class="vc-icon-box">' + svg('lock', 20) +
      '</div><h1>' + esc(title) + '</h1><p>' + esc(text) + '</p>' + actions + '</section>');
    return root;
  }

  function renderPreview(role) {
    const key = canonicalRole(role);
    if (!Object.hasOwn(roles, key)) throw new Error('Unknown cabinet role');
    return makeBoard(sample(key), { demo: true });
  }

  function mountPreview(container, role) {
    const board = renderPreview(role);
    container.replaceChildren(board);
    return board;
  }

  let requestVersion = 0;
  async function mountPage(container) {
    const version = ++requestVersion;
    const token = window.location.hash.slice(1);
    const role = canonicalRole(new URLSearchParams(window.location.search).get('demo'));
    if (!token) {
      if (Object.hasOwn(roles, role)) {
        document.title = roles[role] + ' · ХОД';
        mountPreview(container, role);
        return;
      }
      const demos = Object.entries(roles).map(([key, value]) => '<a class="vc-link" href="?demo=' +
        key + '">' + esc(value) + '</a>').join('');
      container.replaceChildren(simpleState('Учебный кабинет', 'Для входа откройте личную ссылку, полученную от менеджера.',
        '<div class="vc-demo-links" aria-label="Демонстрационные кабинеты">' + demos + '</div>'));
      return;
    }

    if (!/^[a-f0-9]{64}$/.test(token)) {
      container.replaceChildren(simpleState('Ссылка недействительна', 'Запросите новую ссылку у менеджера.'));
      return;
    }

    container.replaceChildren(simpleState('Открываем кабинет', 'Подождите несколько секунд.'));
    try {
      const data = await request(token);
      if (version !== requestVersion) return;
      const key = canonicalRole(data.role);
      if (!Object.hasOwn(roles, key)) throw new Error('Unknown response role');
      document.title = roles[key] + ' · ХОД';
      const saveReport = async (payload) => {
        const { report } = await request(token, payload);
        const data = await request(token).catch(() => null);
        return { report, data };
      };
      container.replaceChildren(makeBoard(data, {
        saveReport,
        requestAction: payload => request(token, payload),
        reload: () => request(token),
      }));
    } catch (error) {
      if (version !== requestVersion) return;
      container.replaceChildren(simpleState('Кабинет недоступен', error.publicMessage || 'Проверьте подключение и обновите страницу.'));
    }
  }

  window.Cabinet = {renderPreview, mountPreview, renderAccount:makeBoard};
  const root = document.querySelector('#cabinet-root');
  if (root) {
    mountPage(root);
    window.addEventListener('hashchange', () => mountPage(root));
  }
})();
