(() => {
  const endpoint = '/api/admin-portal';
  const tabs = [
    { id: 'lessons', title: 'Расписание', icon: 'calendar-days' },
    { id: 'requests', title: 'Заявки', icon: 'list-checks' },
    { id: 'invites', title: 'Доступы', icon: 'users' },
    { id: 'reports', title: 'Отчёты', icon: 'list-checks' }
  ];
  const roles = {
    parent: 'Родитель',
    student: 'Ученик',
    tutor: 'Репетитор'
  };
  const lessonStatuses = {
    scheduled: 'Запланировано',
    completed: 'Проведено',
    cancelled: 'Отменено'
  };
  const calendarFilters = { ...lessonStatuses, 'needs-report': 'Нужен отчёт' };
  const moscow = 'Europe/Moscow';
  const date = new Intl.DateTimeFormat('ru-RU', { timeZone: moscow, day: 'numeric', month: 'short', year: 'numeric' });
  const time = new Intl.DateTimeFormat('ru-RU', { timeZone: moscow, hour: '2-digit', minute: '2-digit' });
  const monthDay = new Intl.DateTimeFormat('ru-RU', { timeZone: moscow, month: 'short', day: 'numeric' });
  const datetime = new Intl.DateTimeFormat('en-CA', {
    timeZone: moscow, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  });
  const emptyData = () => ({ invites: [], lessons: [], reports: [], skillRequests: [] });
  const stateErrors = {
    authentication_required: 'Войдите в рабочее пространство, чтобы управлять доступами и занятиями.',
    browser_session_required: 'Обновите страницу, чтобы восстановить доступ этого браузера.',
    forbidden: 'У текущего аккаунта нет доступа к этому разделу.',
    storage_unavailable: 'База временно недоступна. Попробуйте ещё раз.',
    invite_not_found: 'Ссылка не найдена. Обновите раздел и повторите действие.',
    lesson_not_found: 'Занятие не найдено. Обновите раздел и повторите действие.',
    invalid_request: 'Проверьте данные и повторите действие.',
    invalid_scope: 'Проверьте выбранный трек или репетитора.',
    scope_not_found: 'Выбранный трек или репетитор не найден в базе.',
    invalid_invite: 'Проверьте роль и выбранного получателя доступа.',
    invalid_lesson: 'Проверьте дату, длительность и выбранного репетитора.',
    assignment_required: 'Назначьте этого репетитора на предмет и сохраните трек.',
    lesson_already_reported: 'Репетитор уже оставил отчёт по этому занятию.',
    workspace_not_saved: 'Сохраните изменения в базе и повторите действие.',
    workspace_changed: 'Трек изменился. Сохраните изменения и повторите действие.',
    calendar_conflict: 'Это время занято у ученика или репетитора. Выберите свободный интервал.',
    protected_rest: 'Это время оставлено для отдыха. Выберите другой интервал.',
    lesson_unavailable: 'Занятие изменилось. Обновите календарь и выберите его снова.',
    conflict: 'Запись изменилась. Обновите раздел и повторите действие.'
  };
  let lastTab = 'lessons';
  let issued;

  function moscowInput(value) {
    const parts = Object.fromEntries(datetime.formatToParts(value).map(part => [part.type, part.value]));
    return parts.year + '-' + parts.month + '-' + parts.day + 'T' + parts.hour + ':' + parts.minute;
  }

  function toUtc(input) {
    if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(input)) return '';
    const result = new Date(input + ':00+03:00');
    return Number.isNaN(result.getTime()) ? '' : result.toISOString();
  }

  function format(formatter, value) {
    const parsed = new Date(value);
    return !value || Number.isNaN(parsed.getTime()) ? '' : formatter.format(parsed);
  }

  function needsReport(lesson) {
    const start = Date.parse(lesson.startAt);
    return lesson.status === 'scheduled' && Number.isFinite(start) &&
      start + (Number(lesson.duration) || 0) * 60000 <= Date.now();
  }

  function filterLessons(lessons, filter) {
    if (!filter) return lessons;
    return filter === 'needs-report' ? lessons.filter(needsReport) : lessons.filter(lesson => lesson.status === filter);
  }

  async function request(profileId, body) {
    const response = await fetch(endpoint, {
      method: body ? 'POST' : 'GET',
      headers: {Accept:'application/json', ...(profileId ? {'X-Vektor-Profile':profileId} : {}),
        ...(body ? {'Content-Type':'application/json'} : {})},
      ...(body ? { body: JSON.stringify(body) } : {}),
      credentials: 'same-origin',
      cache: 'no-store',
      signal: AbortSignal.timeout(12000)
    });
    let result;
    try { result = await response.json(); } catch {}
    if (!response.ok || !result) {
      const fallback = response.status === 401
        ? stateErrors.authentication_required
        : response.status === 409 ? stateErrors.conflict : 'Не удалось выполнить действие. Попробуйте ещё раз.';
      const error = new Error(stateErrors[result?.error] || fallback);
      error.code = result?.error;
      throw error;
    }
    return result;
  }

  function demoData(track, student, tutor) {
    const past = new Date(Date.now() - 2 * 86400000).toISOString();
    const future = new Date(Date.now() + 2 * 86400000).toISOString();
    const example = {
      trackId: track.id, tutorId: tutor.id, studentId: student.id,
      subjectId: tutor.subjectIds[0], title: 'Уравнения и системы', duration: 60
    };
    return {
      invites: [
        { id: 'preview-invite-parent', role: 'parent', trackId: track.id, studentId: student.id, createdAt: past },
        { id: 'preview-invite-tutor', role: 'tutor', tutorId: tutor.id, createdAt: past }
      ],
      lessons: [
        { ...example, id: 'preview-future', startAt: future, status: 'scheduled' },
        { ...example, id: 'preview-past', startAt: past, status: 'completed', title: 'Алгебраические выражения' }
      ],
      skillRequests: [{ id: 'preview-request', trackId: track.id, studentId: student.id, topicId: 'math-algebra',
        subjectId: tutor.subjectIds[0], title: 'Алгебраические выражения', hours: 1, status: 'pending', createdAt: future }],
      reports: [{
        lessonId: 'preview-past', trackId: track.id, tutorId: tutor.id, updatedAt: past,
        summary: 'Повторили свойства степеней и преобразование выражений. Ученик решил четыре задачи экзаменационного формата.',
        strengths: 'Уверенно применяет формулы сокращённого умножения.',
        improvements: 'Нужна практика с дробными степенями и областью допустимых значений.',
        homework: 'Решить пять задач на преобразование выражений и записать ограничения.',
        completedTopicIds: ['math-algebra']
      }]
    };
  }

  function render({ state, profile, catalog, icon, escape: e, toast, synchronize, actions, trackScope, plannedSessions = [] }) {
    const api = body => request(profile?.id, body);
    const root = document.createElement('section');
    root.className = 'portal-admin';
    const demo = location.protocol === 'file:';
    const previewStudent = catalog.students[0];
    const previewTutor = catalog.tutors[0];
    const previewTrack = { id: 'preview-track', studentId: previewStudent.id, name: 'Подготовка к ЕГЭ', subjectIds: previewTutor.subjectIds, assigned: { [previewTutor.subjectIds[0]]: previewTutor.id } };
    const studentOf = id => state.students.find(item => item.id === id) || (demo && id === previewStudent.id ? previewStudent : null);
    const tutorOf = id => state.tutors.find(item => item.id === id) || (demo && id === previewTutor.id ? previewTutor : null);
    const trackOf = id => state.tracks.find(item => item.id === id) || (demo && id === previewTrack.id ? previewTrack : null);
    const subjectOf = id => catalog.subjects.find(item => item.id === id);
    const topicOf = id => state.topics.find(item => item.id === id) || catalog.topics.find(item => item.id === id);
    const savedTracks = () => {
      const tracks = state.tracks.filter(track => !track.launchPending && studentOf(track.studentId) && (!trackScope || track.id === trackScope));
      return demo && !tracks.length ? [previewTrack] : tracks;
    };
    const trackName = track => track?.name || catalog.programs.find(program => program.id === track?.programId)?.name || 'Трек подготовки';
    const studentName = id => studentOf(id)?.name || 'Ученик';
    const tutorName = id => tutorOf(id)?.name || 'Репетитор';
    const subjectName = id => subjectOf(id)?.name || 'Предмет';
    const labelTrack = item => trackName(item) + ' · ' + studentName(item.studentId);
    const turns = (track) => Object.entries(track?.assigned || {})
      .filter(([subjectId, tutorId]) => track.subjectIds?.includes(subjectId) && subjectOf(subjectId) && tutorOf(tutorId)?.subjectIds.includes(subjectId));
    const option = (value, title, selected) =>
      `<option value="${e(value)}"${value === selected ? ' selected' : ''}>${e(title)}</option>`;
    const pill = (title, color = 'plain') => `<span class="pa-pill pa-pill-${color}">${e(title)}</span>`;
    const field = (label, control, wide = false) => `<label class="pa-field${wide ? ' pa-wide' : ''}"><span>${label}</span>${control}</label>`;
    const select = (name, options, enabled = true) =>
      `<select name="${name}" required${enabled ? '' : ' disabled'}>${options}</select>`;
    const button = (title, action, symbol = '', style = 'secondary', id = '') =>
      `<button type="button" class="button ${style}" data-action="${action}"${id ? ` data-id="${e(id)}"` : ''}>${symbol ? icon(symbol, 17) : ''}${title}</button>`;
    const empty = (symbol, title, detail) =>
      `<div class="pa-empty"><span>${icon(symbol, 22)}</span><h3>${title}</h3><p>${detail}</p></div>`;

    let tab = trackScope ? 'invites' : lastTab;
    let data = demo ? demoData(previewTrack, previewStudent, previewTutor) : emptyData();
    let loading = !demo;
    let loadPending = false;
    let loadError = '';
    let pending = false;
    let lessonFilter = '';
    let selectedRequest = null;
    const calendarState = {};

    const demoLinks = `<div class="pa-demo-links">${Object.entries(roles).map(([id, label]) =>
      `<a href="${demo ? '#cabinet-' + id : '/cabinet?demo=' + id}"${demo ? '' : ' target="_blank" rel="noopener"'}>${label}</a>`
    ).join('')}</div>`;
    root.innerHTML = `
      <header class="page-head pa-header"><div><h1>Кабинеты и занятия</h1><p>Управляйте доступом к трекам, расписанием и отчётами репетиторов.</p></div>
        ${demo ? '' : `<details class="pa-demo-menu"><summary>Демо кабинетов</summary>${demoLinks}</details>`}
      </header>
      ${demo ? `<div class="pa-banner">${icon('info', 18)}<div><strong>Демонстрационный режим.</strong> Выдача ссылок и запись на занятия доступны в подключённой CRM.${demoLinks}</div></div>` : ''}
      <div class="pa-tabs" role="tablist" aria-label="Кабинеты и занятия">
        ${tabs.map(item => `<button type="button" role="tab" id="pa-tab-${item.id}" data-tab="${item.id}" aria-controls="pa-tab-panel">${icon(item.icon, 17)}<span>${item.title}</span>${item.id === 'requests' ? '<span class="pa-request-count" data-request-count hidden></span>' : ''}</button>`).join('')}
      </div>
      <div id="pa-tab-panel" class="pa-tab-panel" role="tabpanel" tabindex="0"></div>
      <dialog class="app-dialog pa-confirm" aria-labelledby="pa-confirm-title"></dialog>`;

    const panel = root.querySelector('.pa-tab-panel');
    const confirmDialog = root.querySelector('.pa-confirm');
    const tabButtons = Array.from(root.querySelectorAll('[data-tab]'));

    function inviteChoice(role, chosenTrack = trackScope || '') {
      if (role === 'tutor') {
        return field('Репетитор', select('tutorId', [
          option('', 'Выберите репетитора'),
          ...state.tutors.map(tutor => option(tutor.id, tutor.name))
        ].join(''), Boolean(state.tutors.length)));
      }
      const tracks = savedTracks();
      return field('Трек и ученик', select('trackId', [
        option('', tracks.length ? 'Выберите сохранённый трек' : 'Нет подходящих треков'),
        ...tracks.map(track => option(track.id, labelTrack(track), chosenTrack))
      ].join(''), Boolean(tracks.length)));
    }

    function inviteForm() {
      return `<section class="panel pa-composer" aria-labelledby="pa-form-title">
        <header class="pa-composer-head"><span class="pa-feature">${icon('users', 21)}</span>
          <div><h2 id="pa-form-title">Выдать доступ</h2><p>Ссылка открывает личный кабинет выбранного получателя.</p></div>
        </header>
        <form class="pa-form" data-form="invite">
          ${field('Кому выдать доступ', select('role', Object.entries(roles).filter(([id]) => !trackScope || id !== 'tutor').map(([id, title]) => option(id, title)).join('')))}
          <div data-recipient>${inviteChoice('parent')}</div>
          <p class="pa-hint" data-invite-hint>${savedTracks().length ? 'В списке доступны сохранённые треки, привязанные к ученикам.' : 'Сохраните трек и привяжите к нему ученика.'}</p>
          <button type="submit" class="button primary" data-invite-submit${demo || !savedTracks().length ? ' disabled' : ''}>${icon('plus', 17)}Создать ссылку</button>
          <p class="pa-error" data-form-error role="alert" hidden></p>
        </form>
        <div data-issued></div>
      </section>`;
    }

    function subjectChoices(track) {
      const pairs = turns(track);
      return [option('', track && !pairs.length ? 'Нет назначений в треке' : 'Выберите предмет'),
        ...pairs.map(([subjectId]) => option(subjectId, subjectName(subjectId)))].join('');
    }

    function tutorChoices(track, subjectId) {
      const tutor = tutorOf(turns(track).find(([id]) => id === subjectId)?.[1]);
      return tutor ? option(tutor.id, tutor.name, tutor.id) : option('', 'Выберите предмет выше');
    }

    function lessonForm() {
      const tracks = savedTracks();
      const nextHour = new Date(Math.ceil((Date.now() + 1) / 3600000) * 3600000);
      return `<section class="panel pa-composer" aria-labelledby="pa-form-title">
        <header class="pa-composer-head"><span class="pa-feature">${icon('calendar-days', 21)}</span>
          <div><h2 id="pa-form-title">Запланировать занятие</h2><p>Занятие появится в кабинетах ученика и репетитора.</p></div>
        </header>
        <form class="pa-form pa-lesson-form" data-form="lesson">
          ${selectedRequest ? `<div class="pa-request-choice pa-wide">По заявке «${e(selectedRequest.title)}» ${button('Сбросить', 'clear-request', '', 'pa-quiet')}</div>` : ''}
          ${field('Трек и ученик', select('trackId', [
            option('', tracks.length ? 'Выберите сохранённый трек' : 'Нет подходящих треков'),
            ...tracks.map(track => option(track.id, labelTrack(track), selectedRequest?.trackId))
          ].join(''), Boolean(tracks.length)), true)}
          ${field('Предмет', select('subjectId', subjectChoices(null), false))}
          ${field('Репетитор', select('tutorId', tutorChoices(null, ''), false))}
          <p class="pa-hint pa-wide" data-lesson-hint>Выберите трек с назначенным репетитором на нужный предмет.</p>
          ${field('Название занятия', `<input name="title" value="${e(selectedRequest?.title || '')}" placeholder="Например, законы Ньютона" maxlength="180" required>`, true)}
          ${field('Дата и время (МСК)', `<input type="datetime-local" name="startAt" value="${moscowInput(nextHour)}" required>`)}
          ${field('Длительность, мин', '<input type="number" name="duration" min="15" max="240" value="60" required>')}
          ${field('Формат', select('format', option('online', 'Онлайн') + option('offline', 'Очно')), true)}
          <button type="submit" class="button primary pa-wide" data-lesson-submit disabled>${icon('plus', 17)}${selectedRequest ? 'Подтвердить и назначить' : 'Добавить занятие'}</button>
          <p class="pa-error pa-wide" data-form-error role="alert" hidden></p>
        </form>
      </section>`;
    }

    function drawIssued() {
      const slot = panel.querySelector('[data-issued]');
      if (!slot) return;
      const current = issued?.profileId === profile?.id && (!trackScope || issued?.trackId === trackScope) ? issued : null;
      slot.innerHTML = current ? `<section class="pa-issued" aria-label="Новая ссылка">
          <strong>${icon('circle-check', 18)}Ссылка создана</strong>
          <p>Скопируйте её и передайте получателю. После закрытия карточки ссылка скрывается.</p>
          <label class="pa-field"><span class="sr-only">Ссылка для получателя</span><input readonly value="${e(current.url)}" data-issued-url></label>
          <div class="pa-issued-actions">${button('Копировать', 'copy')}<a class="button secondary" href="${e(current.url)}" target="_blank" rel="noopener noreferrer">Открыть кабинет</a>${button('Закрыть', 'dismiss')}</div>
        </section>` : '';
    }

    function inviteRows() {
      const relevant = data.invites.filter(item => !trackScope || item.trackId === trackScope);
      if (!relevant.length) return empty('users', 'Доступов пока нет', 'Создайте ссылку для репетитора, ученика или родителя.');
      return `<ul class="pa-list">${[...relevant].sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt)).map(invite => {
        const tutor = invite.role === 'tutor';
        const label = tutor ? tutorName(invite.tutorId) : studentName(invite.studentId);
        const track = trackOf(invite.trackId);
        const details = [roles[invite.role], track ? trackName(track) : '', format(date, invite.createdAt)].filter(Boolean);
        return `<li class="pa-item">
          <span class="pa-row-icon">${icon(tutor ? 'user-round' : 'users', 18)}</span>
          <div class="pa-row-main"><h3>${e(label)}</h3><p>${e(details.join(' · '))}</p></div>
          <div class="pa-row-end">
            ${invite.revokedAt ? pill('Отозван', 'muted') : pill('Активен', 'green')}
            ${!invite.revokedAt && !demo ? button('Отозвать', 'revoke', '', 'pa-quiet', invite.id) : ''}
          </div>
        </li>`;
      }).join('')}</ul>`;
    }

    function lessonRows() {
      if (!data.lessons.length) return empty('calendar-days', 'Занятий пока нет', 'Запланируйте первое занятие для одного из сохранённых треков.');
      const visible = [...filterLessons(data.lessons, lessonFilter)].sort((left, right) => {
        const leftUpcoming = left.status === 'scheduled' && Date.parse(left.startAt) >= Date.now();
        const rightUpcoming = right.status === 'scheduled' && Date.parse(right.startAt) >= Date.now();
        if (leftUpcoming !== rightUpcoming) return Number(rightUpcoming) - Number(leftUpcoming);
        const difference = Date.parse(left.startAt) - Date.parse(right.startAt);
        return leftUpcoming ? difference : -difference;
      });
      if (!visible.length) return empty('calendar-days', 'Занятия не найдены', 'Выберите другой статус в фильтре.');
      return `<ul class="pa-list">${visible.map(lesson => {
        const label = format(monthDay, lesson.startAt);
        const [day, ...month] = label.split(/\s+/);
        const color = lesson.status === 'completed' ? 'green' : lesson.status === 'cancelled' ? 'muted' : 'blue';
        return `<li class="pa-item">
          <div class="pa-date"><strong>${e(day)}</strong><span>${e(month.join(' '))}</span></div>
          <div class="pa-row-main"><h3>${e(lesson.title)}</h3>
            <p>${e(subjectName(lesson.subjectId))} · ${e(studentName(lesson.studentId))} · ${e(tutorName(lesson.tutorId))}</p>
            <small>${icon('clock', 14)}${e(format(time, lesson.startAt))} МСК · ${e(lesson.duration)} мин</small>
          </div>
          <div class="pa-row-end">
            ${pill(lessonStatuses[lesson.status] || lesson.status, color)}
            ${button('Открыть', 'open-lesson', '', 'pa-quiet', lesson.id)}
            ${lesson.status === 'scheduled' && !demo ? button('Отменить', 'cancel', '', 'pa-quiet', lesson.id) : ''}
          </div>
        </li>`;
      }).join('')}</ul>`;
    }

    function reportRows() {
      if (!data.reports.length) return empty('list-checks', 'Отчётов пока нет', 'Здесь появятся отчёты, которые репетиторы заполнят после занятий.');
      return `<div class="pa-report-list">${[...data.reports].sort((left, right) => Date.parse(right.updatedAt) - Date.parse(left.updatedAt)).map((report, index) => {
        const lesson = data.lessons.find(item => item.id === report.lessonId);
        const track = trackOf(report.trackId);
        const title = lesson?.title || 'Отчёт о занятии';
        const topics = Array.isArray(report.completedTopicIds) ? report.completedTopicIds.map(id => topicOf(id)?.name).filter(Boolean) : [];
        const sections = [
          ['Что прошли', report.summary],
          ['Что получилось', report.strengths],
          ['Что улучшить', report.improvements],
          ['Домашнее задание', report.homework],
          ['Цель домашнего задания', report.homeworkReason]
        ].filter(([, value]) => value);
        const details = [tutorName(report.tutorId), studentName(report.studentId || lesson?.studentId || track?.studentId), format(date, report.updatedAt)].filter(Boolean);
        return `<details class="pa-report"${index ? '' : ' open'}>
          <summary><span class="pa-row-icon">${icon('book-open', 18)}</span><span class="pa-report-name"><strong>${e(title)}</strong><small>${e(details.join(' · '))}</small></span></summary>
          <div class="pa-report-content">
            ${sections.map(([heading, detail]) => `<section><h3>${heading}</h3><p>${e(detail)}</p></section>`).join('')}
            ${topics.length ? `<section><h3>Пройденные темы</h3><div class="pa-topic-list">${topics.map(topic => pill(topic, 'green')).join('')}</div></section>` : ''}
          </div>
        </details>`;
      }).join('')}</div>`;
    }

    function openLesson(lesson, opener) {
      if (!lesson || !window.VektorCalendar) return;
      const actionable = !demo && !lesson.source && lesson.status === 'scheduled';
      const linkedTrack = lesson.source && trackOf(lesson.trackId);
      window.VektorCalendar.openLesson({
        lesson, opener,
        details: [
          lesson.source === 'reserve' && lesson.status === 'reserve-protected' ? 'Это время оставлено свободным в учебном плане.' : '',
          linkedTrack ? trackName(linkedTrack) : '',
          lesson.subjectId ? subjectName(lesson.subjectId) : '',
          lesson.studentId ? studentName(lesson.studentId) : '',
          lesson.tutorId ? tutorName(lesson.tutorId) : '',
        ].filter(Boolean).join(' · '),
        onOpenPlan: linkedTrack && actions?.openTrack ? () => actions.openTrack(linkedTrack.id) : undefined,
        onCancel: actionable ? () => ask('cancel', lesson.id) : undefined,
        loadSlots: actionable ? args => api({ action: 'availability', ...args }) : undefined,
        onMove: actionable ? async args => {
          try {
            const { lesson: updated } = await api({ action: 'reschedule', ...args });
            calendarState.day = calendarState.selected = window.VektorCalendar.moscowDay(updated.startAt);
            calendarState.dayFocus = true;
            replaceRecord('lessons', updated);
            toast('Занятие перенесено');
          } catch (error) {
            if (['lesson_unavailable', 'lesson_not_found', 'workspace_changed'].includes(error.code)) void load();
            throw error;
          }
        } : undefined
      });
    }

    function drawCalendar() {
      const target = panel.querySelector('[data-calendar]');
      if (!target || !window.VektorCalendar) return;
      if (loading && !plannedSessions.length && !state.tracks.some(track => track.agenda?.reserveSlots?.length)) {
        target.replaceChildren();
        return;
      }
      const extra = plannedSessions
        .filter(session => !session.lessonId && session.startAt && !data.lessons.some(lesson => lesson.status !== 'cancelled' &&
          lesson.startAt === session.startAt && lesson.subjectId === session.subjectId && lesson.title === session.title))
        .map((session, index) => ({
          ...session, id: 'plan-' + (session.id || index), source: 'plan',
          status: ['completed', 'missed'].includes(session.status) ? session.status : 'planned'
        }));
      const occupied = new Map();
      for (const lesson of [...data.lessons, ...plannedSessions]) {
        if (!lesson.reserveSlotId || lesson.status === 'cancelled') continue;
        if (!occupied.has(lesson.trackId)) occupied.set(lesson.trackId, new Set());
        occupied.get(lesson.trackId).add(lesson.reserveSlotId);
      }
      const reserves = state.tracks.flatMap(track => window.VektorCalendar.reserveEntries(track.agenda?.reserveSlots, {
        trackId: track.id, studentId: track.studentId
      }, occupied.get(track.id)));
      target.replaceChildren(window.VektorCalendar.render({
        lessons: [...filterLessons(data.lessons, lessonFilter), ...(!lessonFilter ? [...extra, ...reserves] : [])],
        state: calendarState,
        describe: lesson => lesson.source ? [lesson.studentId ? studentName(lesson.studentId) : '', lesson.source === 'reserve' ? 'Резерв плана' : 'План подготовки'].filter(Boolean).join(' · ') : [subjectName(lesson.subjectId), studentName(lesson.studentId)].join(' · '),
        describeStatus: lesson => !lesson.source && needsReport(lesson) ? 'Нужен отчёт' : undefined,
        onSelect: openLesson,
        onPickDay(day) {
          const input = panel.querySelector('[data-form="lesson"] [name="startAt"]');
          if (input) input.value = day + (input.value.slice(10) || 'T17:00');
        }
      }));
    }

    function drawCalendarTasks() {
      const target = panel.querySelector('[data-calendar-tasks]');
      if (!target) return;
      const overdue = data.lessons.filter(needsReport).length;
      const pending = data.skillRequests.filter(request => request.status === 'pending').length;
      target.hidden = !overdue && !pending;
      if (target.hidden) return;
      target.innerHTML = `<h2>Требуют внимания</h2><ul class="pa-task-list">
        ${overdue ? `<li><div><strong>${overdue}</strong><span>Занятия без отчёта</span></div>${button('Показать', 'show-overdue')}</li>` : ''}
        ${pending ? `<li><div><strong>${pending}</strong><span>Заявки на дополнительные занятия</span></div>${button('Открыть заявки', 'show-requests')}</li>` : ''}
      </ul>`;
    }

    function scheduleRequest(request) {
      selectedRequest = request;
      if (tab === 'lessons') paint();
      else chooseTab('lessons');
      const form = panel.querySelector('[data-form="lesson"]');
      form?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
      if (form) {
        const control = form.elements.tutorId.disabled ? form.elements.trackId : form.elements.startAt;
        control.focus({ preventScroll: true });
      }
    }

    function openRequestPlan(request) {
      if (!request || !trackOf(request.trackId)) {
        toast('Трек этой заявки недоступен');
        return;
      }
      actions?.openTrack?.(request.trackId);
      const planner = document.querySelector('.gc-planner-host:not([hidden]), .gc-calendar-tools:not([hidden])');
      if (!planner) return;
      planner.scrollIntoView?.({ block: 'start' });
      planner.querySelector('button')?.focus({ preventScroll: true });
    }

    async function decideRequest(request, decision) {
      if (!request || demo || pending) return;
      await withMutation(null, message => toast(message || 'Не удалось изменить заявку.'), async () => {
        const result = await api({ action: 'resolve_skill', id: request.id, decision });
        replaceRecord('skillRequests', result.skillRequest);
        toast(decision === 'approve' ? 'Заявка одобрена для резерва' : 'Заявка отклонена');
        if (decision === 'approve' && tab === 'requests') {
          panel.querySelector('[data-hst-open-plan], [data-action="plan-request"]')?.focus({ preventScroll: true });
        }
      });
    }

    function drawRequests(target) {
      if (!data.skillRequests.length) {
        target.innerHTML = empty('list-checks', 'Заявок пока нет', 'Заявки из дерева навыков появятся здесь.');
      } else if (window.SkillTree?.renderRequests) {
        target.replaceChildren(window.SkillTree.renderRequests(data.skillRequests.map(request => ({ ...request, studentName:studentName(request.studentId) })), {
          onSchedule: demo ? undefined : scheduleRequest,
          onApprove: demo ? undefined : request => decideRequest(request, 'approve'),
          onDecline: demo ? undefined : request => decideRequest(request, 'decline'),
          onOpenPlan: demo || !actions?.openTrack ? undefined : openRequestPlan,
        }));
      } else {
        target.innerHTML = `<ul class="pa-list">${data.skillRequests.map(request => `<li class="pa-item">
          <span class="pa-row-icon">${icon('list-checks', 18)}</span><div class="pa-row-main"><h3>${e(request.title)}</h3><p>${e(studentName(request.studentId))} · ${e(subjectName(request.subjectId))}</p></div>
          <div class="pa-row-end">${request.status === 'pending' && !demo
            ? button('Назначить занятие', 'schedule-request', '', 'pa-quiet', request.id) +
              button('Одобрить для резерва', 'approve-request', '', 'pa-quiet', request.id) +
              button('Отклонить', 'decline-request', '', 'pa-quiet', request.id)
            : pill(({ pending: 'Новая', approved: 'Подтверждена', declined: 'Отклонена' })[request.status] || request.status) +
              (request.status === 'approved' && !request.lessonId && !demo && actions?.openTrack
                ? button('Открыть план подготовки', 'plan-request', '', 'pa-quiet', request.id) : '')}</div>
        </li>`).join('')}</ul>`;
      }
    }

    function drawList() {
      const target = panel.querySelector('[data-results]');
      if (!target) return;
      target.setAttribute('aria-busy', String(loading));
      updateSubmitAvailability();
      const filter = panel.querySelector('[data-lesson-filter]');
      if (filter) filter.hidden = loading || Boolean(loadError) || !data.lessons.length;
      const badge = root.querySelector('[data-request-count]');
      if (badge) {
        const count = data.skillRequests.filter(request => request.status === 'pending').length;
        badge.hidden = count === 0;
        badge.textContent = count || '';
      }
      drawCalendar();
      drawCalendarTasks();
      if (loading) {
        target.innerHTML = '<p class="pa-list-message" role="status">Загружаем записи…</p>';
      } else if (loadError) {
        target.innerHTML = `<div class="pa-load-error" role="status"><p>${e(loadError)}</p>${button('Обновить', 'refresh')}</div>`;
      } else if (tab === 'requests') {
        drawRequests(target);
      } else if (tab === 'lessons' && window.VektorCalendar) {
        target.replaceChildren();
      } else {
        target.innerHTML = ({ invites: inviteRows, lessons: lessonRows, reports: reportRows }[tab])();
      }
    }

    function paint() {
      tabButtons.forEach(item => {
        const current = item.dataset.tab === tab;
        item.setAttribute('aria-selected', String(current));
        item.tabIndex = current ? 0 : -1;
      });
      panel.setAttribute('aria-labelledby', 'pa-tab-' + tab);
      const title = { invites: 'Выданные доступы', lessons: 'Занятия', requests: 'Заявки из дерева навыков', reports: 'Отчёты репетиторов' }[tab];
      const calendar = tab === 'lessons' && window.VektorCalendar;
      const filter = `<label class="pa-filter" data-lesson-filter hidden><span class="sr-only">Фильтр по статусу</span>
        <select name="lesson-filter">${option('', 'Все события', lessonFilter)}${Object.entries(calendarFilters).map(([id, text]) => option(id, text, lessonFilter)).join('')}</select></label>`;
      panel.innerHTML = `${calendar ? `<section class="panel pa-calendar-wrap">
        <div class="pa-calendar-heading"><h2>Расписание</h2><div class="pa-calendar-actions">${filter}
          ${demo ? '' : button('Обновить', 'refresh') + button('Добавить занятие', 'create-lesson', 'plus', 'primary')}</div>
        </div><div data-calendar></div><div data-results></div>
      </section>` : ''}
      <div class="pa-layout${['reports', 'requests'].includes(tab) ? ' pa-layout-wide' : ''}">
        ${tab === 'invites' ? inviteForm() : tab === 'lessons' ? lessonForm() : ''}
        ${calendar ? '<section class="panel pa-calendar-tasks" data-calendar-tasks hidden></section>' : `<section class="panel pa-records" aria-labelledby="pa-list-title">
          <header class="pa-records-head"><h2 id="pa-list-title">${title}</h2>
            ${tab === 'lessons' ? filter : ''}
            ${!demo && tab === 'requests' ? button('Обновить', 'refresh') : ''}
          </header>
          <div data-results></div>
        </section>`}
      </div>`;
      if (tab === 'lessons' && selectedRequest) {
        const form = panel.querySelector('[data-form="lesson"]');
        form.elements.subjectId.innerHTML = subjectChoices(trackOf(form.elements.trackId.value));
        form.elements.subjectId.value = selectedRequest.subjectId;
        form.elements.duration.value = Math.max(15, Math.min(240, Math.round((Number(selectedRequest.hours) || 1) * 60)));
        updateLessonFields(form);
      }
      drawList();
      drawIssued();
    }

    async function load() {
      if (loadPending) return;
      loadPending = true;
      loading = true;
      loadError = '';
      drawList();
      try {
        const result = await api();
        if (!['invites', 'lessons', 'reports'].every(key => Array.isArray(result[key]))) throw new Error('Не удалось загрузить записи.');
        data = { ...emptyData(), ...result, skillRequests: Array.isArray(result.skillRequests) ? result.skillRequests : [] };
      } catch (error) {
        loadError = error instanceof TypeError || error.name === 'TimeoutError'
          ? 'Не удалось подключиться к базе. Проверьте соединение.'
          : error.message;
      } finally {
        loadPending = false;
        loading = false;
        drawList();
      }
    }

    function updateLessonFields(form) {
      const track = trackOf(form.elements.trackId.value);
      const subject = form.elements.subjectId;
      const tutor = form.elements.tutorId;
      const hint = form.querySelector('[data-lesson-hint]');
      const pairs = turns(track);
      const hasPairs = Boolean(pairs.length);
      if (!pairs.some(([id]) => id === subject.value)) subject.value = '';
      subject.disabled = !hasPairs;
      tutor.innerHTML = tutorChoices(track, subject.value);
      tutor.disabled = !tutor.value;
      updateSubmitAvailability();
      hint.textContent = track && !hasPairs
        ? 'Назначьте репетитора на предмет в конструкторе и сохраните трек.'
        : 'Подставляется репетитор, назначенный на предмет в сохранённом треке.';
    }

    function updateSubmitAvailability() {
      const form = panel.querySelector('[data-form]');
      if (!form) return;
      const inviteForm = form.dataset.form === 'invite';
      const target = inviteForm ? form.querySelector('[data-recipient] select') : form.elements.tutorId;
      form.querySelector('button[type="submit"]').disabled = demo || loading || pending || target.disabled;
    }

    function replaceRecord(collection, item) {
      const index = data[collection].findIndex(existing => existing.id === item.id);
      if (index === -1) data[collection].unshift(item);
      else data[collection][index] = item;
      drawList();
    }

    async function withMutation(submitter, reportError, callback) {
      if (pending || demo) return;
      pending = true;
      root.dataset.portalBusy = '';
      if (submitter) submitter.disabled = true;
      updateSubmitAvailability();
      try {
        await callback();
      } catch (error) {
        reportError(error.name === 'TimeoutError' || error instanceof TypeError
          ? 'Не удалось подключиться к базе. Попробуйте ещё раз.'
          : error.message);
      } finally {
        pending = false;
        delete root.dataset.portalBusy;
        if (submitter) submitter.disabled = false;
        updateSubmitAvailability();
      }
    }

    async function syncTrack() {
      if (synchronize && await synchronize() === false) {
        throw new Error('Сохраните изменения в базе перед созданием записи.');
      }
    }

    function submit(event) {
      const form = event.target.closest('[data-form]');
      if (!form || demo) return;
      event.preventDefault();
      const values = Object.fromEntries(new FormData(form));
      const error = form.querySelector('[data-form-error]');
      error.hidden = true;
      const reportError = message => {
        error.textContent = message || 'Не удалось сохранить изменения.';
        error.hidden = false;
      };
      const action = form.dataset.form;
      const track = trackOf(values.trackId);
      const lesson = action === 'lesson';
      const tutor = !lesson && values.role === 'tutor';
      if (tutor ? !tutorOf(values.tutorId) : !track || !studentOf(track.studentId)) {
        reportError(tutor ? 'Выберите репетитора.' : 'Выберите сохранённый трек с учеником.');
        return;
      }
      const button = form.querySelector('button[type="submit"]');
      void withMutation(button, reportError, async () => {
        if (lesson) {
          const startAt = toUtc(values.startAt || '');
          const title = values.title?.trim();
          if (!startAt || !title || !values.tutorId || !values.subjectId) throw new Error('Проверьте данные занятия.');
          await syncTrack();
          const session = { tutorId: values.tutorId, title, startAt, duration: Number(values.duration), format: values.format };
          const skillRequest = selectedRequest;
          if (skillRequest && (skillRequest.trackId !== track.id || skillRequest.subjectId !== values.subjectId)) {
            throw new Error('Используйте трек и предмет из заявки или сбросьте заявку.');
          }
          const result = await api(skillRequest
            ? { action: 'resolve_skill', id: skillRequest.id, decision: 'approve', lesson: session }
            : { action, trackId: track.id, subjectId: values.subjectId, ...session });
          if (result.skillRequest) replaceRecord('skillRequests', result.skillRequest);
          if (!result.lesson) throw new Error('Проверьте результат назначения в расписании.');
          if (window.VektorCalendar) {
            calendarState.day = calendarState.selected = window.VektorCalendar.moscowDay(result.lesson.startAt);
            calendarState.dayFocus = true;
          }
          replaceRecord('lessons', result.lesson);
          if (skillRequest) {
            selectedRequest = null;
            paint();
          } else {
            form.elements.title.value = '';
          }
          toast(skillRequest ? 'Заявка подтверждена, занятие добавлено' : 'Занятие добавлено в расписание');
          return;
        }
        const payload = tutor
          ? { action, role: values.role, tutorId: values.tutorId }
          : { action, role: values.role, trackId: track.id, studentId: track.studentId };
        await syncTrack();
        const result = await api(payload);
        if (!result.token) throw new Error('Не удалось получить ссылку.');
        issued = { trackId:track?.id, id: result.invite.id, profileId: profile?.id, url: location.origin + '/cabinet#' + encodeURIComponent(result.token) };
        replaceRecord('invites', result.invite);
        drawIssued();
        panel.querySelector('[data-action="copy"]')?.focus();
        toast('Ссылка для кабинета создана');
      });
    }

    function ask(action, id) {
      const revoke = action === 'revoke';
      confirmDialog.innerHTML = `<div class="dialog-content">
        <div class="dialog-head"><h2 id="pa-confirm-title">${revoke ? 'Отозвать доступ?' : 'Отменить занятие?'}</h2>
          <button type="button" class="icon-button" data-action="confirm-close" aria-label="Закрыть">${icon('x', 18)}</button></div>
        <p>${revoke ? 'Получатель потеряет доступ к кабинету по этой ссылке.' : 'Занятие будет отмечено как отменённое в расписании.'}</p>
        <div class="dialog-actions">${button('Назад', 'confirm-close')}${button(revoke ? 'Отозвать доступ' : 'Отменить занятие', 'confirm-' + action, '', 'primary', id)}</div>
        <p class="pa-error" role="alert" hidden></p>
      </div>`;
      confirmDialog.showModal();
    }

    async function removeAccessOrLesson(action, id, submitter) {
      const error = confirmDialog.querySelector('.pa-error');
      await withMutation(submitter, message => {
        error.textContent = message;
        error.hidden = false;
      }, async () => {
        const result = await api({ action, id });
        if (action === 'revoke') {
          replaceRecord('invites', result.invite);
          if (issued?.id === id && issued.profileId === profile?.id) {
            issued = undefined;
            drawIssued();
          }
        } else {
          replaceRecord('lessons', result.lesson);
        }
        confirmDialog.close();
        toast(action === 'revoke' ? 'Доступ отозван' : 'Занятие отменено');
      });
    }

    async function copyLink() {
      if (!issued || issued.profileId !== profile?.id) return;
      try {
        await navigator.clipboard.writeText(issued.url);
        toast('Ссылка скопирована');
      } catch {
        const input = panel.querySelector('[data-issued-url]');
        input?.focus();
        input?.select?.();
        input?.setSelectionRange?.(0, input.value.length);
        let copied = false;
        try { copied = Boolean(document.execCommand?.('copy')); } catch {}
        toast(copied ? 'Ссылка скопирована' : 'Ссылка выделена. Скопируйте её из поля.');
      }
    }

    function chooseTab(id) {
      if (tab === id) return;
      lastTab = id;
      tab = id;
      paint();
      if (id === 'requests' && !demo && !pending) void load();
    }

    root.addEventListener('click', event => {
      const targetTab = event.target.closest('[data-tab]');
      if (targetTab) chooseTab(targetTab.dataset.tab);
      const target = event.target.closest('[data-action]');
      if (!target) return;
      const { action, id } = target.dataset;
      if (action === 'refresh') void load();
      if (action === 'create-lesson') {
        const form = panel.querySelector('[data-form="lesson"]');
        form?.scrollIntoView?.({ block: 'start', behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
        form?.querySelector('[name="trackId"]')?.focus({ preventScroll: true });
      }
      if (action === 'show-overdue') {
        lessonFilter = 'needs-report';
        const overdue = [...data.lessons].filter(needsReport).sort((left, right) => Date.parse(right.startAt) - Date.parse(left.startAt))[0];
        if (overdue && window.VektorCalendar) {
          calendarState.day = calendarState.selected = window.VektorCalendar.moscowDay(overdue.startAt);
          calendarState.dayFocus = false;
        }
        const filter = panel.querySelector('[name="lesson-filter"]');
        if (filter) filter.value = lessonFilter;
        drawList();
        filter?.focus({ preventScroll: true });
        filter?.closest('.pa-calendar-wrap')?.scrollIntoView?.({ block: 'start' });
      }
      if (action === 'show-requests') {
        chooseTab('requests');
        root.querySelector('[data-tab="requests"]')?.focus();
      }
      if (action === 'copy') void copyLink();
      if (action === 'open-lesson') openLesson(data.lessons.find(lesson => lesson.id === id), target);
      if (action === 'schedule-request') {
        const request = data.skillRequests.find(item => item.id === id);
        if (request) scheduleRequest(request);
      }
      if (action === 'approve-request' || action === 'decline-request') {
        void decideRequest(data.skillRequests.find(item => item.id === id), action === 'approve-request' ? 'approve' : 'decline');
      }
      if (action === 'plan-request') openRequestPlan(data.skillRequests.find(item => item.id === id));
      if (action === 'clear-request') {
        selectedRequest = null;
        paint();
        panel.querySelector('[name="trackId"]')?.focus();
      }
      if (action === 'dismiss') {
        issued = undefined;
        drawIssued();
        panel.querySelector('[data-invite-submit]')?.focus();
      }
      if ((action === 'revoke' || action === 'cancel') && !demo && !pending) ask(action, id);
      if (action === 'confirm-close') confirmDialog.close();
      if (action === 'confirm-revoke' || action === 'confirm-cancel') void removeAccessOrLesson(action.slice(8), id, target);
    });

    root.addEventListener('keydown', event => {
      const current = tabButtons.indexOf(event.target);
      if (current < 0) return;
      const indexes = {
        ArrowRight: (current + 1) % tabButtons.length,
        ArrowLeft: (current + tabButtons.length - 1) % tabButtons.length,
        Home: 0,
        End: tabButtons.length - 1,
      };
      if (!(event.key in indexes)) return;
      event.preventDefault();
      const next = tabButtons[indexes[event.key]];
      chooseTab(next.dataset.tab);
      next.focus();
    });

    root.addEventListener('change', event => {
      const target = event.target;
      const form = target.form;
      if (target.name === 'lesson-filter') {
        lessonFilter = target.value;
        drawList();
      }
      if (form?.dataset.form === 'invite' && target.name === 'role') {
        const tutor = target.value === 'tutor';
        form.querySelector('[data-recipient]').innerHTML = inviteChoice(target.value);
        form.querySelector('[data-invite-hint]').textContent = tutor
          ? 'Репетитор увидит свои занятия и сможет оставить отчёт.'
          : savedTracks().length ? 'В списке доступны сохранённые треки, привязанные к ученикам.' : 'Сохраните трек и привяжите к нему ученика.';
        updateSubmitAvailability();
      }
      if (form?.dataset.form === 'lesson' && target.name === 'trackId') {
        form.elements.subjectId.innerHTML = subjectChoices(trackOf(target.value));
        updateLessonFields(form);
      }
      if (form?.dataset.form === 'lesson' && target.name === 'subjectId') updateLessonFields(form);
    });

    root.addEventListener('submit', submit);
    paint();
    if (!demo) void load();
    return root;
  }

  window.PortalAdmin = { render };
})();
