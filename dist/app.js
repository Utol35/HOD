(() => {
  'use strict';

  const catalog = window.Catalog;
  const profiles = window.VektorProfiles;
  const profile = profiles.current();

  if (!profile) {
    profiles.showPicker();
    return;
  }
  if (profile.role !== 'admin') {
    profiles.showCabinet(profile, catalog);
    return;
  }

  const main = document.querySelector('#content');
  const sidebar = document.querySelector('#sidebar');
  const topbar = document.querySelector('#topbar');
  const dialog = document.querySelector('#app-dialog');
  const toastBox = document.querySelector('#toast');
  const announcer = document.querySelector('#app-announcer');
  const storageKey = profiles.storageKey(profile.id);
  const example = 'Хочу поступить в Бауманку на программную инженерию';
  const paths = {
    route: '<circle cx="6" cy="18" r="2"/><path d="M8 18h7a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h7"/><circle cx="18" cy="6" r="2"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-3.9"/><circle cx="9" cy="7" r="4"/><path d="M16 3.2a4 4 0 0 1 0 7.6"/>',
    key: '<circle cx="8.5" cy="10.5" r="4.5"/><path d="m12 14 7 7m-3-3 2-2m-4 0 2-2"/>',
    'user-round': '<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v2"/>',
    'book-open': '<path d="M12 7v14m0-14C9 4 5 4 2 5v14c3-1 7-1 10 2 3-3 7-3 10-2V5c-3-1-7-1-10 2z"/>',
    'graduation-cap': '<path d="M2 10l10-5 10 5-10 5-10-5zm4 2v6c4 3 8 3 12 0v-6m4-2v7"/>',
    'panel-top': '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18m-12 0v11"/>',
    'layers-3': '<path d="m12 3 9 5-9 5-9-5 9-5zm-9 9 9 5 9-5m-18 4 9 5 9-5"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5 9-5zm-9 9 9 5 9-5m-18 4 9 5 9-5"/>',
    library: '<path d="M3 5h4v15H3zM10 5h4v15h-4zm7 0 3-1 3 15-3 1z"/>',
    'sparkles': '<path d="M12 2 9.5 9.5 2 12l7.5 2.5L12 22l2.5-7.5L22 12l-7.5-2.5L12 2zm5 3h4m-2-2v4M3 18h4m-2-2v4"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
    bookmark: '<path d="M6 4h12v17l-6-4-6 4V4z"/>',
    save: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h12l4 4v12a2 2 0 0 1-2 2zM7 3v6h10V3M7 21v-8h10v8"/>',
    building: '<path d="m3 9 9-5 9 5H3zm1 11h16M6 10v7m6-7v7m6-7v7"/>',
    'calendar-days': '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18m-13 4h1m3 0h1m3 0h1m-9 3h1m3 0h1"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    pencil: '<path d="m4 16-1 5 5-1L20 8l-4-4L4 16zm9-9 4 4"/>',
    'chevron-right': '<path d="m10 6 6 6-6 6"/>',
    'chevron-down': '<path d="m6 9 6 6 6-6"/>',
    'chevron-up': '<path d="m6 15 6-6 6 6"/>',
    'chevrons-up-down': '<path d="m8 9 4-4 4 4m-8 6 4 4 4-4"/>',
    plus: '<path d="M12 5v14m-7-7h14"/>',
    'circle-check': '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    x: '<path d="m6 6 12 12M18 6 6 18"/>',
    star: '<path d="m12 3 2.7 5.7 6.3.9-4.5 4.4 1 6.2-5.5-2.9-5.5 2.9 1-6.2L3 9.6l6.3-.9L12 3z"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h1m-1 6h1m-1 6h1"/>',
    'map-pin': '<path d="M19 10c0 5-7 11-7 11s-7-6-7-11a7 7 0 1 1 14 0z"/><circle cx="12" cy="10" r="2"/>',
    filter: '<path d="M4 5h16l-6 7v6l-4 2v-8L4 5z"/>',
    'arrow-up-right': '<path d="M6 18 18 6M8 6h10v10"/>',
    'external-link': '<path d="M13 5h6v6m0-6-8 8m6 0v6H5V7h6"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>',
    sliders: '<path d="M4 7h16M4 17h16M8 4v6m8 4v6"/>',
    'sliders-horizontal': '<path d="M4 7h16M4 17h16M8 4v6m8 4v6"/>',
    'chart-bar': '<path d="M3 19h18M7 15V8m5 7V4m5 11v-5"/>',
    'chart-no-axes-column': '<path d="M6 19v-5m6 5V5m6 14V9"/>',
    'pie-chart': '<path d="M11 3v9h9A9 9 0 1 1 11 3zm3 0a7 7 0 0 1 7 7h-7V3z"/>',
    'chart-pie': '<path d="M11 3v9h9A9 9 0 1 1 11 3zm3 0a7 7 0 0 1 7 7h-7V3z"/>',
    'circle-help': '<circle cx="12" cy="12" r="9"/><path d="M9.5 8.5a2.5 2.5 0 1 1 3 3.5c-.5.2-.5.5-.5 1m0 3h.01"/>',
    'list-checks': '<path d="m3 6 2 2 3-4m-5 9 2 2 3-4m-5 9 2 2 3-4m3-12h10M11 13h10m-10 7h10"/>',
    'trash-2': '<path d="M4 7h16m-14 0 1 13h10l1-13M9 7V4h6v3m-5 4v5m4-5v5"/>',
    'layout-grid': '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>',
  };
  const icon = (name, size = 20) => '<svg aria-hidden="true" width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">' + (paths[name] || paths['circle-help']) + '</svg>';
  const escape = (value = '') => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);
  const number = value => Number(value).toLocaleString('ru-RU');
  const uid = prefix => prefix + '-' + (crypto.randomUUID?.() || (Date.now().toString(36) + Math.random().toString(36).slice(2)));
  const safeUrl = value => typeof value === 'string' && /^https:\/\//i.test(value) ? escape(value) : '';
  const copy = value => structuredClone(value);
  const brief = (text, limit = 65) => text.length > limit ? text.slice(0, limit - 1).trim() + '…' : text;
  const initials = name => name.trim().split(/\s+/).slice(0, 2).map(part => part.charAt(0)).join('').toUpperCase();

  const baseDraft = {
    id: null, name: '', goal: example, programId: 'bauman-cs', studentId: 'demo-1',
    weeks: 16, weeklyHours: 9, loadPlanId: catalog.loadPlans[0].id, topicIds: null, topicOverrides: {},
    subjectIds: null, checked: [], assigned: {}, agenda: null, conditions: null, builderStep:'interview', scheduleDirty:false,
  };
  const baseState = profiles.initialWorkspace(profile.id, catalog);
  function includeCatalog(records, defaults) {
    const ids = new Set(records.map(record => record.id));
    return [...records, ...copy(defaults.filter(record => !ids.has(record.id)))];
  }

  function readState() {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(storageKey) || '{}') || {}; } catch {}
    return {
      students: Array.isArray(saved.students) ? saved.students : copy(baseState.students),
      tutors: Array.isArray(saved.tutors) ? includeCatalog(saved.tutors,catalog.tutors) : copy(catalog.tutors),
      topics: Array.isArray(saved.topics) ? includeCatalog(saved.topics,catalog.topics.filter(topic => topic.subjectId.startsWith('sport-'))) : copy(catalog.topics),
      tracks: Array.isArray(saved.tracks) ? saved.tracks : copy(baseState.tracks),
      customSubjects: Array.isArray(saved.customSubjects) ? saved.customSubjects : [],
      draft: {...copy(baseDraft), ...(saved.draft || baseState.draft)},
    };
  }
  const state = readState();
  let toastTimer;
  let storageWarning = false;
  let activeView = pageFromHash();
  let goalChoice = null;
  let chartMode;
  let mobileMenu = false;
  let workspaceSync;
  let syncStatus = 'loading';
  let portalReady = false;
  let chatContext = 0;
  let builderStage = state.draft.builderStep;
  let builderChat;
  let reportCompletions = new Map();
  let portalLessons = [];
  let portalRequests = [];
  let portalInvites = [];
  let skillChoices = [];
  let reportRefresh;

  function writeLocal() {
    try { localStorage.setItem(storageKey, JSON.stringify(state)); }
    catch {
      if (!storageWarning) {
        storageWarning = true;
        toast('Браузер не разрешил записать данные');
      }
    }
  }
  function archiveDraft() {
    if (!state.draft.studentId || state.draft.agenda && !state.draft.scheduleDirty) return;
    try {
      localStorage.setItem(storageKey + ':draft:' + state.draft.studentId,JSON.stringify({
        draft:state.draft,dialogue:JSON.parse(localStorage.getItem(storageKey + ':dialogue') || 'null')
      }));
    } catch {}
  }
  function archived(id) {
    try {return JSON.parse(localStorage.getItem(storageKey + ':draft:' + id) || 'null');} catch {return null;}
  }
  function persist() {
    writeLocal();
    const badge = sidebar.querySelector('[data-page="students"] .nav-count');
    if (badge) badge.textContent = state.students.length;
    workspaceSync?.save();
  }

  function toast(message) {
    clearTimeout(toastTimer);
    announcer.textContent = '';
    toastBox.innerHTML = icon('circle-check', 18);
    toastBox.append(document.createTextNode(message));
    toastBox.classList.add('visible');
    setTimeout(() => { announcer.textContent = message; }, 30);
    toastTimer = setTimeout(() => toastBox.classList.remove('visible'), 3800);
  }

  const pages = {
    builder: ['Конструктор треков','route'],
    students: ['Мои ученики','users'],
    tracks: ['Сохранённые треки','layers'],
    access: ['Кабинеты и расписание','key'],
    topics: ['Библиотека тем','book-open'],
    tutors: ['Репетиторы','user-round'],
    admissions: ['Вузы и экзамены','graduation-cap'],
    'cabinet-student': ['Кабинет ученика','graduation-cap'],
    'cabinet-parent': ['Кабинет родителя','users'],
    'cabinet-tutor': ['Кабинет репетитора','calendar-days'],
  };

  function pageFromHash() {
    const key = location.hash.slice(1);
    return ['builder','students','tracks','access','topics','tutors','admissions','cabinet-student','cabinet-parent','cabinet-tutor'].includes(key) ? key : 'students';
  }
  function nav(page, focus = true) {
    const next = pages[page] ? page : 'builder';
    const changed = next !== activeView;
    if (activeView === 'builder' && changed) archiveDraft();
    activeView = next;
    if (changed && location.hash !== '#' + next) history.pushState(null, '', '#' + next);
    mobileMenu = false;
    render();
    if (['builder','students'].includes(next)) refreshReports();
    if (focus && changed) {
      window.scrollTo(0, 0);
      main.focus({preventScroll:true});
    }
  }
  window.addEventListener('hashchange', () => nav(pageFromHash()));

  function renderChrome() {
    const navGroup = (label, keys) => '<nav class="nav-group" aria-label="' + label + '"><p class="nav-caption">' + label + '</p>' + keys.map(key => {
      const [name, glyph] = pages[key];
      const count = key === 'students' ? '<span class="nav-count">' + state.students.length + '</span>' : '';
      return '<a class="nav-link" href="#' + key + '" data-page="' + key + '"' + (activeView === key ? ' aria-current="page"' : '') + '>' + icon(glyph,18) + '<span>' + name + '</span>' + count + '</a>';
    }).join('') + '</nav>';
    sidebar.innerHTML =
      '<a class="brand" href="#students" data-page="students"><img src="mark.svg" alt=""><span><span class="brand-name">ХОД</span><span class="brand-subtitle">Образовательная CRM</span></span></a>' +
      navGroup('Рабочий стол',['access','students','builder','tracks']) +
      navGroup('Справочники',['topics','tutors','admissions']) +
      '<div class="side-bottom"><div class="side-note">' + icon('info',15) + 'Демонстрационные данные</div><p class="sync-note" id="sync-status"></p></div>';
    refreshSyncStatus();
    sidebar.classList.toggle('open', mobileMenu);
    topbar.innerHTML =
      '<div class="breadcrumb"><button type="button" class="menu-toggle icon-button" aria-label="Меню" aria-controls="sidebar" aria-expanded="' + mobileMenu + '">' + icon('menu',20) + '</button><span>Рабочее пространство</span><i class="crumb-divider">' + icon('chevron-right',14) + '</i><strong>' + pages[activeView][0] + '</strong></div>' +
      profiles.accountMarkup(profile);
    document.querySelector('.mobile-scrim')?.remove();
    if (mobileMenu) {
      const scrim = document.createElement('button');
      scrim.className = 'mobile-scrim';
      scrim.setAttribute('aria-label','Закрыть меню');
      scrim.addEventListener('click', () => { mobileMenu = false; renderChrome(); topbar.querySelector('button').focus(); });
      document.body.append(scrim);
    }
  }

  function refreshSyncStatus() {
    const label = document.querySelector('#sync-status');
    if (!label) return;
    label.textContent = ({
      loading: 'Подключение к базе',
      online: 'Изменения синхронизированы',
      saving: 'Сохранение в базе',
      offline: 'Данные в этом браузере',
    })[syncStatus] || '';
  }

  sidebar.addEventListener('click', event => {
    const link = event.target.closest('[data-page]');
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    nav(link.dataset.page);
  });
  topbar.addEventListener('click', event => {
    if (!event.target.closest('.menu-toggle')) return;
    mobileMenu = !mobileMenu;
    renderChrome();
    if (mobileMenu) sidebar.querySelector('.nav-link[aria-current]')?.focus();
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !mobileMenu) return;
    mobileMenu = false;
    renderChrome();
    topbar.querySelector('button').focus();
  });

  function workspaceCatalog() {
    return {...catalog,
      subjects:[...catalog.subjects,...state.customSubjects],
      buildTrack: config => catalog.buildTrack({...config, customSubjects:state.customSubjects}),
    };
  }
  function currentTrack() {
    return catalog.buildTrack({...state.draft, topics:state.topics, customSubjects:state.customSubjects});
  }

  function planningTrack(track) {
    const chosen = new Set(state.draft.scheduleExtraIds || []);
    const extras = track.topics.filter(topic => topic.optional && chosen.has(topic.id));
    if (!extras.length) return track;
    const required = track.topics.filter(topic => !topic.optional);
    const overrides = {...state.draft.topicOverrides};
    for (const topic of extras) overrides[topic.id] = {...overrides[topic.id],optional:false};
    return catalog.buildTrack({...state.draft,topics:state.topics,customSubjects:state.customSubjects,
      topicIds:[...required,...extras].map(topic=>topic.id),topicOverrides:overrides});
  }

  function pageHead() {
    const learner = state.students.find(item => item.id === state.draft.studentId);
    const name = state.draft.name || catalog.programs.find(item => item.id === state.draft.programId)?.name || '';
    return '<div class="page-head"><div><h1>Конструктор треков</h1>' +
      (learner || name ? '<p>' + [learner?.name,name].filter(Boolean).map(escape).join(' · ') + '</p>' : '') + '</div></div>';
  }
  function programLabel(program) {
    const school = catalog.universities.find(item => item.id === program.universityId);
    return (school?.short || school?.name || '') + ' · ' + program.name;
  }

  function goalSelection() {
    if (!goalChoice) return '';
    const options = goalChoice.programs.map(program => '<option value="' + escape(program.id) + '">' + escape(programLabel(program)) + '</option>').join('');
    return '<div class="goal-result"><p>' + escape(goalChoice.message) + '</p><form id="program-choice"><label class="sr-only" for="goal-program">Программа поступления</label><select id="goal-program" name="program" required><option value="">Выберите программу</option>' + options + '</select><button class="button secondary" type="submit">Применить</button></form></div>';
  }
  function metric(value, unit, label, glyph, tint) {
    return '<div class="panel metric"><div class="metric-icon ' + tint + '">' + icon(glyph,16) + '</div><div class="metric-value">' + number(value) + (unit ? '<span class="metric-unit">' + unit + '</span>' : '') + '</div><div class="metric-label">' + label + '</div></div>';
  }
  function trackHeader(track) {
    const school = track.university;
    const name = track.program?.name || state.draft.name || 'Индивидуальная программа';
    const details = school ? [school.name, track.program?.code].filter(Boolean).join(' · ') : brief(state.draft.goal || 'Выберите цель ученика', 100);
    return '<section class="track-heading panel" aria-label="Выбранная программа"><div class="track-school"><div class="school-icon">' + icon('building',23) + '</div><div><h2>' + escape(name) + '</h2><p>' + escape(details) + '</p></div></div><button type="button" class="icon-button" data-action="settings" aria-label="Настроить программу" title="Настроить программу">' + icon('sliders',17) + '</button></section>';
  }
  function studentPanel() {
    const selected = state.draft.studentId;
    const choices = state.students.map(student => '<option value="' + escape(student.id) + '"' +
      (student.id === selected ? ' selected' : '') + '>' + escape(student.name) + '</option>').join('');
    return '<label class="chat-student"><strong>Для кого составим трек?</strong><select id="student-select" aria-label="Ученик">' +
      '<option value="">Выберите ученика</option>' + choices + '</select></label>' +
      (!choices ? '<button class="button secondary" type="button" data-action="students">Добавить ученика</button>' : '');
  }

  const tutorColors = ['#f4ebfb','#eee7fa','#ebe5f6','#f5edf8'];
  function tutorsPanel(track) {
    const matching = catalog.recommendations(track, state.tutors, state.draft.assigned);
    const display = [];
    for (const subject of track.subjects) {
      const assignedId = state.draft.assigned?.[subject.id];
      const tutor = state.tutors.find(item => item.id === assignedId && item.subjectIds.includes(subject.id)) ||
        matching.find(item => item.subjectIds.includes(subject.id) && !display.some(row => row.tutor.id === item.tutor.id))?.tutor ||
        matching.find(item => item.subjectIds.includes(subject.id))?.tutor;
      if (tutor) display.push({subject, tutor, assigned:tutor.id === assignedId});
    }
    const rows = display.map(({subject,tutor,assigned}, index) => {
      const glyph = assigned ? icon('check', 13) : '';
      return '<div class="tutor-row"><div class="person"><span class="avatar" style="background:' + tutorColors[index % tutorColors.length] + '">' + escape(tutor.initials || initials(tutor.name)) + '</span><span class="person-text"><strong>' + escape(tutor.name) + '</strong><small>' + escape(subject.name) + '</small></span><div class="person-price">' + number(tutor.price) + ' ₽/ч</div></div><div class="tutor-meta"><span>' + (tutor.rating > 0 ? icon('star',12) + number(tutor.rating) : 'Без оценки') + '</span><button class="rail-link" type="button" data-action="' + (assigned ? 'unassign' : 'assign') + '" data-tutor="' + escape(tutor.id) + '" data-subject="' + escape(subject.id) + '" aria-label="' + (assigned ? 'Снять назначение' : 'Назначить') + ': ' + escape(tutor.name) + '">' + glyph + (assigned ? 'Назначен' : 'Назначить') + '</button></div></div>';
    }).join('');
    const assigned = display.filter(row => row.assigned);
    const quote = assigned.reduce((sum, row) => sum + row.subject.hours * row.tutor.price, 0);
    const estimate = assigned.length
      ? '<div class="tutor-estimate"><span>' + (assigned.length === track.subjects.length ? 'Стоимость подготовки' : 'Стоимость назначенных занятий') + '</span><strong>' + number(Math.round(quote)) + ' ₽</strong></div>'
      : '';
    return '<section class="panel side-panel"><div class="side-heading"><h2>Подбор репетиторов</h2></div><p class="rail-subtitle">По предметам выбранного трека</p>' +
      (rows || '<p class="footnote">' + (track.subjects.length ? 'В каталоге пока нет подходящих преподавателей.' : 'Выберите программу, чтобы увидеть подходящих преподавателей.') + '</p>') + estimate +
      '<button type="button" class="rail-link rail-footer" data-action="tutors">Каталог репетиторов</button></section>';
  }
  function examsPanel(track) {
    const source = safeUrl(track.program?.sourceUrl || track.university?.url);
    const required = [...track.subjects, ...(track.additionalExams || [])];
    return '<section class="panel side-panel"><div class="side-heading"><h2>' + (track.program ? 'Вступительные предметы' : 'Направления подготовки') + '</h2></div><div class="exams-list">' + required.map(item => '<span class="exam">' + escape(item.name) + '</span>').join('') + '</div>' +
      '<p class="footnote">' + (track.program ? 'Демо-справочник. Сверяйте требования на сайте вуза для нужного года приёма.' : required.length ? 'Темы по направлениям собраны ниже в программе.' : 'Сформулируйте цель, чтобы собрать трек.') + '</p>' +
      (source ? '<a href="' + source + '" class="rail-link exam-source" target="_blank" rel="noopener noreferrer">' + escape(track.program?.sourceLabel || 'Приёмная комиссия вуза') + '</a>' : '') + '</section>';
  }

  const builderSteps = [
    ['interview','sparkles','Цель и условия'],
    ['program','layers','Программа'],
    ['schedule','calendar-days','Расписание'],
  ];

  function builderNavigation(track,agenda) {
    const disabled = !canScheduleProgram(track);
    const current = builderStage === 'progress' ? 3 : builderSteps.findIndex(([id]) => id === builderStage);
    return '<nav class="builder-steps" aria-label="Этапы подготовки">' +
      builderSteps.map(([id,glyph,label],index) => '<button type="button" class="builder-step' + (index < current ? ' is-complete' : '') + '" data-builder-step="' + id + '"' +
        (id === builderStage ? ' aria-current="step"' : '') +
        ((id === 'program' && (!track.totalTopics || goalChoice) || id === 'schedule' && disabled) ? ' disabled' : '') +
        '><span class="builder-step-mark">' + icon(index < current ? 'check' : glyph,16) + '</span><span>' + label + '</span></button>').join('') +
      (agenda?.sessions?.length || agenda?.reserveSlots?.length ? '<button type="button" class="builder-progress-link" data-builder-step="progress"' +
        (builderStage === 'progress' ? ' aria-current="step"' : '') + '>Прогресс</button>' : '') + '</nav>';
  }

  function scheduleRegion() {
    return [...main.querySelectorAll('[data-gc-stage="saved"],[data-gc-stage="review"],[data-gc-stage="availability"],.gc-planner-host,.gc-week,.gc-calendar-tools')]
      .find(item => !item.closest('[hidden]'));
  }

  function moveBuilder(stage,element) {
    if (activeView !== 'builder') return;
    const track = currentTrack();
    if (stage === 'program' && (goalChoice || !track.totalTopics)) return;
    if (stage === 'schedule' && !canScheduleProgram(track)) return;
    if (builderStage === 'schedule' && (stage === 'program' || stage === 'interview')) builderChat?.keepWindows();
    if (builderStage !== stage && builderChat?.isConnected) {
      const notes = {program:['Проверить программу','Можно изменить темы, порядок и длительность занятий.'],
        schedule:['Перейти к расписанию','Выберите основные и резервные окна, затем проверьте план.'],
        progress:['Перейти к прогрессу','Здесь можно посмотреть прогресс ученика и выдать доступ к треку.']};
      if (notes[stage]) builderChat.recordStep(...notes[stage]);
    }
    builderStage = stage;
    if (state.draft.builderStep !== stage) {
      state.draft.builderStep = stage;
      persist();
    }
    showBuilderPanel();
    const liveTarget = element?.isConnected && !element.closest('[hidden]') ? element :
      (stage === 'schedule' ? scheduleRegion() : null) || main.querySelector('[data-builder-panel="' + stage + '"]');
    if (!liveTarget) return;
    const heading = liveTarget.querySelector('h2,h3') || liveTarget;
    heading.setAttribute('tabindex','-1');
    heading.focus({preventScroll:true});
    liveTarget.scrollIntoView?.({block:'start',behavior:window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
  }

  function showBuilderPanel() {
    const chat = main.querySelector('#goal-chat');
    if (chat) {
      chat.dataset.flow = builderStage;
      chat.dataset.studentSelected = String(Boolean(state.draft.studentId));
    }
    const selectors = main.querySelectorAll('[data-builder-panel]');
    for (const panel of selectors) panel.hidden = panel.dataset.builderPanel !== builderStage;
    const steps = main.querySelector('[data-builder-navigation]');
    if (steps) steps.innerHTML = builderNavigation(currentTrack(),currentAgenda());
    if (builderStage === 'program') renderProgramReview();
    if (builderStage === 'progress') {
      const sessions = currentAgenda()?.sessions || [];
      const summary = main.querySelector('[data-launch-summary]');
      if (summary) summary.textContent = [state.students.find(s => s.id === state.draft.studentId)?.name,
        state.draft.name, 'Занятий в расписании — ' + sessions.length].filter(Boolean).join(' · ');
    }
  }

  function busyForTrack() {
    return portalLessons.filter(lesson => lesson.status === 'scheduled' &&
      (lesson.studentId === state.draft.studentId || Object.values(state.draft.assigned).includes(lesson.tutorId)));
  }

  const topicMinutes = topic => Math.round(topic.hours * 60);
  const hoursFromMinutes = minutes => minutes ? window.TrackPlanner.durationLabel(minutes) : '0 ч';
  const sumTopicMinutes = topics => topics.reduce((sum,topic)=>sum+topicMinutes(topic),0);

  function programSignature(track) {
    const extras = new Set(state.draft.scheduleExtraIds || []);
    return JSON.stringify([track.weeks,track.weeklyHours,track.loadPlan.id,
      track.topics.map(topic=>[topic.id,topicMinutes(topic),!!topic.optional,extras.has(topic.id)])]);
  }

  function canScheduleProgram(track) {
    return !goalChoice && track.topics.some(topic=>!topic.optional) &&
      (state.draft.programFit === programSignature(track) || Boolean(state.draft.agenda && !state.draft.scheduleDirty));
  }

  function reviewBudget(track) {
    const planner = window.TrackPlanner;
    const legacyWindows = builderChat?.readAvailability();
    const availability = legacyWindows?.windows?.length || legacyWindows?.reserveWindows?.length ? legacyWindows : null;
    const chosen = new Set(state.draft.scheduleExtraIds || []);
    const included = track.topics.filter(topic=>!topic.optional || chosen.has(topic.id));
    const checked = [...new Set([...state.draft.checked,...(reportCompletions.get(state.draft.id + ':' + state.draft.studentId) || [])])];
    const history = (currentAgenda()?.sessions || []).filter(session=>session.status==='completed' && session.reservePurpose!=='optional');
    const completedByTopic = new Map();
    for (const lesson of history) {
      for (const [id, minutes] of Object.entries(lesson.topicMinutes || {})) {
        if (Number.isFinite(minutes) && minutes>0) completedByTopic.set(id,(completedByTopic.get(id) || 0)+minutes);
      }
    }
    const currentMinutes = sumTopicMinutes(included);
    const doneMinutes = currentMinutes - planner.remainingLessonMinutes({topics:included, completedTopicIds:checked,
      existingSessions:history,replan:true});
    const capacity = planner.programCapacity(planningTrack(track),availability,busyForTrack(),checked);
    const target = capacity.availableMinutes + doneMinutes;
    const fit = planner.fitProgramHours(included,target,checked,completedByTopic);
    const estimatedExtra = currentMinutes ? Math.round(target * sumTopicMinutes(included.filter(topic=>topic.optional)) / currentMinutes) : 0;
    const plannedExtra = fit.minutesById ? included.filter(topic=>topic.optional)
      .reduce((sum,topic)=>sum+(fit.minutesById.get(topic.id) || 0),0) : estimatedExtra;
    return {target,plannedExtra,fit,estimated:capacity.estimated};
  }

  function renderProgramReview() {
    const host = main.querySelector('[data-program-review]');
    if (!host) return;
    const track = currentTrack();
    const budget = reviewBudget(track);
    const canContinue = canScheduleProgram(track);
    const hasCore = track.topics.some(topic=>!topic.optional);
    const selected = new Set(state.draft.scheduleExtraIds || []);
    const line = (flag, glyph, title, topic, disabled = false) => '<button type="button" class="icon-button rp-icon" data-review-action="' + flag +
      '" data-topic-id="' + escape(topic.id) + '" aria-label="' + escape(title + ': ' + topic.name) + '" title="' + escape(title) + '"' +
      (disabled ? ' disabled' : '') + '>' + icon(glyph,16) + '</button>';
    function group(optional) {
      const topics = track.topics.filter(topic => !!topic.optional === optional);
      return '<section class="rp-card rp-topic-group" data-review-group="'+optional+'"><div class="rp-list-head"><h3>'+
        (optional ? 'Дополнительные темы' : 'Обязательные темы') + '</h3>'+
        '<button type="button" class="rp-add" data-review-action="add" data-optional="'+optional+'" aria-label="Добавить '+(optional?'дополнительную':'обязательную')+' тему">'+
        icon('plus',16)+'Добавить</button></div><ul class="rp-list">'+
        topics.map((topic,index)=>'<li class="rp-topic" data-review-topic="'+escape(topic.id)+'">'+
          '<span class="rp-grip" aria-hidden="true"></span><div class="rp-topic-name">'+
          '<button type="button" class="rp-topic-detail" data-review-action="edit" data-topic-id="'+escape(topic.id)+'">'+escape(topic.name)+'</button>'+
          '<small>'+escape(track.subjects.find(subject=>subject.id===topic.subjectId)?.name || '')+'</small>'+
          (optional?'<label class="chat-extra"><input type="checkbox" data-chat-extra="'+escape(topic.id)+'"'+
            (selected.has(topic.id)?' checked':'')+'>Включить в расписание</label>':'')+
          '</div><span class="rp-hours">'+hoursFromMinutes(topicMinutes(topic))+'</span><div class="rp-topic-actions">'+
          line('up','chevron-up','Поднять',topic,index===0)+line('down','chevron-down','Опустить',topic,index===topics.length-1)+
          line('edit','pencil','Открыть карточку',topic)+'</div></li>').join('')+
        '</ul>'+(!topics.length ? '<p class="rp-empty">Перетащите сюда тему или добавьте её из каталога.</p>' : '')+'</section>';
    }
    const required = sumTopicMinutes(track.topics.filter(topic=>!topic.optional));
    const optional = sumTopicMinutes(track.topics.filter(topic=>topic.optional));
    const pairs = [
      ['Всего',required+optional,budget.target],
      ['Обязательные',required,budget.target-budget.plannedExtra],
      ['Дополнительные',optional,budget.plannedExtra],
    ];
    host.innerHTML = '<header class="rp-title"><h2>Планирование программы</h2></header><div class="rp-layout"><div class="rp-lists">'+
      group(false)+group(true)+'</div><aside class="rp-card rp-load" aria-label="Часы программы"><h3>Часы программы</h3>'+
      '<table class="rp-hours-table"><thead><tr><th scope="col">Темы</th><th scope="col">В программе</th><th scope="col">Запланировано</th></tr></thead>'+
      '<tbody>'+pairs.map(([label,current,target])=>'<tr><th scope="row">'+label+'</th><td>'+hoursFromMinutes(current)+
        '</td><td>'+hoursFromMinutes(target)+'</td></tr>').join('')+'</tbody></table>'+
      '<button type="button" class="button primary rp-fit" data-review-action="fit"'+(!hasCore?' disabled':'')+'>Пересчитать</button>'+
      '<p class="rp-note" role="status" data-review-fit-status>'+ (canContinue?'Программа готова. Можно перейти к расписанию.' :
        budget.estimated?'План рассчитан по сроку и недельной нагрузке.':'План рассчитан по выбранным окнам.')+'</p>'+
      '<p class="rp-note">В план входят дополнительные темы с отметкой «Включить в расписание».</p></aside></div>'+
      '<details class="rp-tutors"><summary>Преподаватели и параметры трека</summary><div>'+tutorsPanel(track)+examsPanel(track)+
      '<button type="button" class="button secondary" data-action="settings">Параметры трека</button>'+
      '<button type="button" class="button secondary" data-review-action="load-plan">Форма нагрузки</button></div></details>'+
      '<footer class="rp-footer"><button type="button" class="button secondary" data-builder-step="interview">Назад</button>'+
      '<button type="button" class="button primary" data-builder-step="schedule"'+(!canContinue?' disabled':'')+'>Перейти к расписанию</button></footer>';
  }

  function updateProgram(ids, overrides = state.draft.topicOverrides, fitted = false) {
    state.draft.topicIds = ids;
    state.draft.topicOverrides = overrides;
    state.draft.scheduleDirty = true;
    state.draft.programFit = fitted ? programSignature(currentTrack()) : null;
    persist();
    renderOverview();
  }

  function moveProgramTopic(id, optional, targetId, after = false) {
    const topics = currentTrack().topics;
    const topic = topics.find(item=>item.id===id);
    if (!topic || targetId===id) return;
    const peers = topics.filter(item=>item.id!==id && !!item.optional===optional);
    const ids = topics.filter(item=>item.id!==id).map(item=>item.id);
    const targetIndex = ids.indexOf(targetId);
    const end = peers.length ? ids.indexOf(peers.at(-1).id)+1 : ids.length;
    ids.splice(targetIndex<0 ? end : targetIndex+Number(after),0,id);
    if (!!topic.optional!==optional) state.draft.scheduleExtraIds = (state.draft.scheduleExtraIds || []).filter(value=>value!==id);
    const overrides = {...state.draft.topicOverrides,[id]:{...state.draft.topicOverrides[id],optional}};
    updateProgram(ids,overrides);
  }

  let careerCatalogTopics;
  function reviewCatalog() {
    careerCatalogTopics ||= window.HodProfessions.search('','').flatMap(role =>
      role.program.branches.flatMap(branch => {
        const plan = window.GoalChat.buildPlan({goal:role.goal,focus:branch.name});
        return plan.topics.map(topic=>({topic,subject:plan.subjects.find(subject=>subject.id===topic.subjectId)}));
      }));
    const subjects = new Map([...catalog.subjects,...state.customSubjects].map(subject=>[subject.id,subject]));
    const rows = new Map(careerCatalogTopics.map(row=>[row.topic.id,row]));
    for (const topic of state.topics) rows.set(topic.id,{topic,subject:subjects.get(topic.subjectId)});
    return [...rows.values()].filter(row=>row.subject);
  }

  function openTopicCatalog(track, optional) {
    const used = new Set(track.topics.map(topic=>topic.subjectId+'|'+topic.name));
    const roles = new Map(window.HodProfessions.search('','').map(role=>[role.id,role]));
    const all = reviewCatalog().filter(({topic})=>!used.has(topic.subjectId+'|'+topic.name)).map(({topic,subject})=>{
      const role = roles.get(topic.careerId);
      return {topic,subject,direction:role ? window.HodProfessions.fields[role.field] : subject.name, context:role?.name || ''};
    });
    const distinct = [...new Map(all.map(row=>[row.topic.subjectId+'|'+row.topic.name,row])).values()];
    const compare = new Intl.Collator('ru');
    distinct.sort((a,b)=>compare.compare(a.direction,b.direction) || compare.compare(a.topic.name,b.topic.name));
    const normalize = text=>text.toLocaleLowerCase('ru').replaceAll('ё','е').trim();
    openDialog(optional?'Добавить дополнительную тему':'Добавить обязательную тему',
      '<div class="dialog-form rp-catalog"><label>Поиск тем<input type="search" autofocus placeholder="Название темы или направление"></label>'+
      '<p role="status" class="rp-catalog-count"></p><div class="rp-catalog-results"></div></div>',null,true);
    const field = dialog.querySelector('input');
    const results = dialog.querySelector('.rp-catalog-results');
    function draw() {
      const tokens = normalize(field.value).split(/\s+/u).filter(Boolean);
      const groups = new Map();
      for (const row of distinct) {
        const text = normalize([row.direction,row.topic.name,row.context,row.topic.description || ''].join(' '));
        if (!tokens.every(word=>text.includes(word))) continue;
        if (!groups.has(row.direction)) groups.set(row.direction,[]);
        groups.get(row.direction).push(row);
      }
      const count = [...groups.values()].reduce((sum,rows)=>sum+rows.length,0);
      dialog.querySelector('.rp-catalog-count').textContent = count?'Найдено тем: '+count:'Подходящих тем нет.';
      results.innerHTML = [...groups].map(([name,rows])=>'<section><h3>'+escape(name)+'</h3><ul>'+
        rows.map(({topic,context})=>'<li><button type="button" data-review-catalog-id="'+escape(topic.id)+'"><span>'+
          escape(topic.name)+(context?'<small>'+escape(context)+'</small>':'')+'</span><span>'+
          hoursFromMinutes(topicMinutes(topic))+'</span></button></li>').join('')+'</ul></section>').join('');
    }
    field.addEventListener('input',draw);
    results.addEventListener('click',event=>{
      const button = event.target.closest('[data-review-catalog-id]');
      const row = button && distinct.find(item=>item.topic.id===button.dataset.reviewCatalogId);
      if (!row) return;
      const {topic,subject} = row;
      const current = currentTrack();
      if (current.topics.some(item=>item.id===topic.id)) return;
      if (!state.topics.some(item=>item.id===topic.id)) state.topics.push(copy(topic));
      if (!catalog.subjects.some(item=>item.id===subject.id) && !state.customSubjects.some(item=>item.id===subject.id)) {
        state.customSubjects.push(copy(subject));
      }
      state.draft.subjectIds = [...new Set([...current.subjectIds,subject.id])];
      dialog.close();
      updateProgram([...current.topics.map(item=>item.id),topic.id],{...state.draft.topicOverrides,[topic.id]:{optional}});
      main.querySelector('[data-review-action="add"][data-optional="'+optional+'"]')?.focus();
    });
    draw();
  }

  function reviewAction(button) {
    const track = currentTrack();
    const ids = track.topics.map(item=>item.id);
    const action = button.dataset.reviewAction;
    if (action === 'load-plan') { chooseLoadPlan(); return; }
    if (action === 'add') { openTopicCatalog(track,button.dataset.optional==='true'); return; }
    if (action === 'fit') {
      const {fit} = reviewBudget(track);
      if (!fit.minutesById) {
        main.querySelector('[data-review-fit-status]').textContent = 'С таким планом часы не сходятся. Допустимый объём от '+
          hoursFromMinutes(fit.minimum)+' до '+hoursFromMinutes(fit.maximum)+'. Измените срок или недельную нагрузку в параметрах трека.';
        return;
      }
      const overrides = {...state.draft.topicOverrides};
      for (const [id,minutes] of fit.minutesById) overrides[id]={...overrides[id],hours:minutes/60};
      updateProgram(ids,overrides,true);
      main.querySelector('.rp-footer [data-builder-step="schedule"]')?.focus();
      return;
    }
    const topic = track.topics.find(item=>item.id===button.dataset.topicId);
    if (!topic) return;
    const focusTopic = () => main.querySelector('.rp-topic-detail[data-topic-id="'+CSS.escape(topic.id)+'"]')?.focus();
    if (action === 'up' || action === 'down') {
      const peers = track.topics.filter(item=>!!item.optional===!!topic.optional);
      const peer = peers[peers.indexOf(topic)+(action==='up'?-1:1)];
      if (peer) moveProgramTopic(topic.id,!!topic.optional,peer.id,action==='down');
      focusTopic();
    } else if (action === 'edit') {
      const subject = track.subjects.find(item=>item.id===topic.subjectId);
      openDialog(topic.name,'<p class="rp-topic-context">'+escape([subject?.name,topic.level].filter(Boolean).join(' · '))+'</p>'+
        (topic.description?'<p class="rp-topic-description">'+escape(topic.description)+'</p>':'')+
        '<form class="dialog-form"><label>Длительность, ч<input name="hours" type="number" min="0.25" max="200" step="any" value="'+
        Math.round(topic.hours*1000)/1000+'" required></label><label>Раздел программы<select name="kind"><option value="required"'+
        (!topic.optional?' selected':'')+'>Обязательные темы</option><option value="optional"'+
        (topic.optional?' selected':'')+'>Дополнительные темы</option></select></label>'+
        '<button class="button secondary rp-remove" type="button" data-remove-review-topic>Удалить из программы</button>'+
        dialogButtons('Сохранить тему')+'</form>',data=>{
        const hours = Number(data.get('hours'));
        const optional = data.get('kind') === 'optional';
        if (!Number.isFinite(hours) || hours<.25 || hours>200) return;
        if (optional!==!!topic.optional) state.draft.scheduleExtraIds = (state.draft.scheduleExtraIds || []).filter(id=>id!==topic.id);
        dialog.close();
        updateProgram(ids,{...state.draft.topicOverrides,[topic.id]:{hours:Math.round(hours*60)/60,optional}});
        focusTopic();
      },true);
      dialog.querySelector('[data-remove-review-topic]').addEventListener('click',()=>{
        const overrides = {...state.draft.topicOverrides};
        delete overrides[topic.id];
        state.draft.checked = state.draft.checked.filter(id=>id!==topic.id);
        state.draft.scheduleExtraIds = (state.draft.scheduleExtraIds || []).filter(id=>id!==topic.id);
        dialog.close();
        updateProgram(ids.filter(id=>id!==topic.id),overrides);
        main.querySelector('[data-review-action="add"][data-optional="'+!!topic.optional+'"]')?.focus();
      });
    }
  }

  function enterSchedule(edit = false) {
    if (!canScheduleProgram(currentTrack())) return;
    moveBuilder('schedule');
    builderChat?.openSchedule({edit});
  }

  function builderProgress(track,completed,agenda) {
    const required = track.topics.filter(topic => !topic.optional);
    const count = required.filter(topic => completed.has(topic.id)).length;
    const finished = (agenda?.sessions || []).filter(session => session.status === 'completed');
    const hours = finished.reduce((sum,session) => sum + (Number(session.duration) || 0),0) / 60;
    const missed = (agenda?.sessions || []).filter(session => session.status === 'missed').length;
    const markup = (value,label) => '<div><strong>' + value + '</strong><span>' + label + '</span></div>';
    return markup(number(count) + ' из ' + number(required.length),'Обязательных тем пройдено') +
      markup(number(Math.round(hours * 10) / 10) + ' ч','Выполнено по расписанию') +
      markup(number(missed),'Пропущено занятий');
  }

  function progressAgenda() {
    const agenda = currentAgenda();
    if (!state.draft.id) return agenda;
    const sessions = [...(agenda?.sessions || [])];
    const actual = portalLessons.filter(lesson => lesson.trackId === state.draft.id &&
      lesson.studentId === state.draft.studentId && lesson.status !== 'cancelled');
    if (!actual.length) return agenda;
    for (const lesson of actual) {
      const index = sessions.findIndex(session => session.lessonId === lesson.id ||
        !session.lessonId && session.startAt === lesson.startAt && session.subjectId === lesson.subjectId && session.title === lesson.title);
      const measured = {...lesson,lessonId:lesson.id,date:undefined};
      if (index < 0) sessions.push(measured);
      else sessions[index] = {...sessions[index],...measured};
    }
    if (agenda) return {...agenda,sessions};
    const first = [...sessions].sort((a,b) => a.startAt.localeCompare(b.startAt))[0];
    const startDate = new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Moscow'}).format(new Date(first.startAt));
    return {availability:{startDate},sessions};
  }

  function renderOverview() {
    const track = currentTrack();
    const agenda = currentAgenda();
    if (builderStage === 'progress' && !agenda) builderStage = 'interview';
    main.innerHTML = pageHead() + '<div id="goal-chat-host"></div><div data-builder-navigation></div>' +
      '<section data-builder-panel="interview"><div class="rp-learner">' + studentPanel() + '</div>' + goalSelection() + '</section>' +
      '<section data-builder-panel="program" data-program-review hidden></section>' +
      '<section data-builder-panel="schedule" hidden><div id="builder-schedule-host"></div>' +
      '<footer class="rp-footer"><button type="button" class="button secondary" data-builder-step="program">Назад к программе</button></footer></section>' +
      '<section id="builder-progress" data-builder-panel="progress" class="builder-progress" aria-labelledby="builder-progress-title" hidden>' +
      '<div class="launch-receipt"><strong>Трек запущен</strong><p data-launch-summary></p>' +
      '' + (location.protocol !== 'file:' ? '<button type="button" class="button primary" data-copy-learner>Скопировать ссылку ученика</button> ' : '') + '<button class="button secondary" type="button" data-chat-access>Доступ ученика и родителя</button><div data-access-host hidden></div></div>' +
      '<div class="builder-progress-head"><h2 id="builder-progress-title">Прогресс трека</h2>' +
      (track.totalTopics ? '<button type="button" data-progress-map>Карта навыков</button>' : '') + '</div><div class="builder-progress-metrics" data-builder-metrics></div>' +
      '<div class="dashboard"><div class="dashboard-main">' + trackHeader(track) +
      '<details class="builder-program"><summary>Объём программы</summary><div class="metrics">' + metric(track.weeks,'нед.','Длительность','calendar-days','') +
      metric(track.totalHours,'ч','Объём программы','clock','blue') +
      metric(track.totalTopics,'','Тем в программе','book-open','orange') +
      metric(track.subjects.length,'','Предметов','layers','indigo') +
      '</div></details>' + (track.overCapacity ? '<p class="capacity-note">' + icon('info',16) + 'Программа превышает доступное время на ' + number(track.overCapacity) + ' ч. Измените срок, нагрузку или состав тем.</p>' : '') +
      '<div id="track-charts"></div></div><aside class="dashboard-side" aria-label="Подбор преподавателей">' + tutorsPanel(track) + examsPanel(track) + '</aside></div><div id="track-skills"></div></section>';
    const checked = [...new Set([...state.draft.checked,...(reportCompletions.get(state.draft.id + ':' + state.draft.studentId) || [])])];
    const progressMap = main.querySelector('[data-progress-map]');
    progressMap?.addEventListener('click', () => moveBuilder('progress',main.querySelector('#track-skills')));
    const builderContext = String(chatContext);
    builderChat = window.GoalChat.render({
      goal: goalChoice?.goal ?? state.draft.goal,
      planName: track.program?.name || state.draft.name,
      contextKey: String(chatContext),
      catalog,
      icon,
      escape,
      studentName:state.students.find(s => s.id === state.draft.studentId)?.name,
      getCheckpoint:() => {
        try {
          const entry = JSON.parse(localStorage.getItem(storageKey + ':dialogue') || 'null');
          return entry && entry.student === state.draft.studentId && entry.track === state.draft.id ? entry.session : null;
        } catch {return null;}
      },
      onCheckpoint(session) {
        if (String(chatContext) !== builderContext) return;
        try {localStorage.setItem(storageKey + ':dialogue',JSON.stringify({student:state.draft.studentId,track:state.draft.id,session}));} catch {}
      },
      onAdmissionsGoal: matchGoal,
      onAdmissionPreferences({weeks,weeklyHours,prioritySubject}) {
        if (Number.isFinite(weeks)) state.draft.weeks = weeks;
        if (Number.isFinite(weeklyHours)) state.draft.weeklyHours = weeklyHours;
        if (prioritySubject && !state.draft.scheduleDirty) state.draft.topicIds = currentTrack().topics.slice().sort((first,last) =>
          Number(last.subjectId === prioritySubject) - Number(first.subjectId === prioritySubject)).map(topic => topic.id);
        state.draft.scheduleDirty = true;
        persist();
        queueMicrotask(renderOverview);
        return {...currentTrack(),goal:state.draft.goal,name:state.draft.name || track.program?.name,completedTopicIds:checked};
      },
      onCustomPlan: applyCustomPlan,
      planTrack:{...planningTrack(track),id:state.draft.id,goal:state.draft.goal,name:state.draft.name || track.program?.name,completedTopicIds:checked},
      agenda,
      busySessions: busyForTrack,
      programReview:true,conditions:state.draft.conditions,scheduleDirty:state.draft.scheduleDirty,
      programRevision:JSON.stringify([state.draft.scheduleExtraIds,track.weeks,track.weeklyHours,track.loadPlan.id,state.draft.studentId,
        track.topics.map(topic => [topic.id,topic.hours,!!topic.optional])]),
      scheduleHost:main.querySelector('#builder-schedule-host'),
      onConditionsChange(conditions) {
        state.draft.conditions = copy(conditions);
        persist();
      },
      onSchedulePlan: applySchedule,
      onReschedulePlan: applySchedule,
      onUseReserve: applySchedule,
      approvedSkills: () => portalRequests.filter(item => item.trackId === state.draft.id &&
        item.studentId === state.draft.studentId && item.status === 'approved' && !item.lessonId),
      onSessionStatus: changeSessionStatus,
      onStageChange(stage,element) {
        const next = ['availability','review','schedule-monitor'].includes(stage) ? 'schedule' : stage === 'saved' ? 'progress' : stage;
        queueMicrotask(() => moveBuilder(next,element));
      },
      onShowProgress() { moveBuilder('progress'); },
    });
    const interview = main.querySelector('[data-builder-panel="interview"]');
    const header = builderChat.querySelector('.gc-header');
    header.after(main.querySelector('[data-builder-navigation]'), interview);
    for (const panel of main.querySelectorAll('[data-builder-panel]:not([data-builder-panel="interview"])')) builderChat.append(panel);
    main.querySelector('#goal-chat-host').append(builderChat);
    const pause = document.createElement('button');
    pause.type = 'button';
    pause.className = 'gc-reset chat-pause';
    pause.textContent = 'Отложить';
    pause.onclick = () => {
      builderChat.saveDraft();
      state.draft.chatPaused = true;
      persist();
      renderOverview();
    };
    const history = document.createElement('button');
    history.type = 'button';
    history.className = 'rail-link chat-history';
    history.textContent = 'Показать переписку';
    history.setAttribute('aria-expanded','false');
    history.onclick = () => {
      const expanded = builderChat.classList.toggle('chat-expanded');
      history.setAttribute('aria-expanded',String(expanded));
      history.textContent = expanded ? 'Свернуть переписку' : 'Показать переписку';
    };
    builderChat.querySelector('.gc-conversation').before(history);
    header.append(pause);
    if (state.draft.chatPaused) {
      builderChat.hidden = true;
      const card = document.createElement('section');
      card.className = 'launch-receipt';
      card.innerHTML = '<strong>Черновик сохранён</strong><p>' + escape(state.students.find(s => s.id === state.draft.studentId)?.name || '') +
        '</p><button class="button primary" type="button">Продолжить черновик</button>';
      card.querySelector('button').onclick = () => {
        state.draft.chatPaused = false;
        persist();
        renderOverview();
      };
      main.querySelector('#goal-chat-host').append(card);
    }
    showBuilderPanel();
    if (builderStage === 'schedule' && (!scheduleRegion() || state.draft.scheduleDirty) && track.topics.some(topic => !topic.optional)) builderChat.openSchedule();
    renderTrackChart(track);
  }

  function renderTrackChart(track = currentTrack()) {
    const host = main.querySelector('#track-charts');
    if (!host) return;
    const reported = reportCompletions.get(state.draft.id + ':' + state.draft.studentId) || [];
    const completed = new Set([...state.draft.checked,...reported]);
    const agenda = progressAgenda();
    const progress = main.querySelector('[data-builder-metrics]');
    if (progress) progress.innerHTML = builderProgress(track,completed,agenda);
    const chart = window.TrackCharts.render(track, {
      icon, escape, checkedTopics:completed, reportedTopics: new Set(reported),agenda,chartMode,
      onModeChange: mode => { chartMode = mode; },
      onTopicToggle: (id, checked) => {
        state.draft.checked = checked ? Array.from(new Set([...state.draft.checked,id])) : state.draft.checked.filter(item => item !== id);
        const saved = state.tracks.find(item => item.id === state.draft.id && item.studentId === state.draft.studentId);
        if (saved?.topicIds?.includes(id)) {
          const previous = saved.checked || [];
          saved.checked = checked ? Array.from(new Set([...previous,id])) : previous.filter(item => item !== id);
        }
        persist();
        if (progress) progress.innerHTML = builderProgress(track,new Set([...state.draft.checked,...reported]),progressAgenda());
        renderSkillMap(track);
      },
      onEditTopics: editTopics,
      onChooseLoadPlan: chooseLoadPlan,
    });
    host.replaceChildren(chart);
    renderSkillMap(track);
  }

  function renderSkillMap(track) {
    const host = main.querySelector('#track-skills');
    if (!host || !window.SkillTree || !track.totalTopics) return;
    const completed = new Set([...state.draft.checked,...(reportCompletions.get(state.draft.id + ':' + state.draft.studentId) || [])]);
    const nextLesson = portalLessons.filter(item => item.trackId === state.draft.id && item.status === 'scheduled' && Date.parse(item.startAt) > Date.now())
      .sort((a,b) => Date.parse(a.startAt) - Date.parse(b.startAt))[0];
    host.replaceChildren(window.SkillTree.render({
      track:{...track,goal:state.draft.goal,name:state.draft.name || track.program?.name,topics:track.topics.map(topic => ({...topic,completed:completed.has(topic.id)}))},
      role:'admin',nextLesson,choice:skillChoices.find(item => item.trackId === state.draft.id && item.studentId === state.draft.studentId),
    }));
  }

  function currentAgenda() {
    const agenda = state.draft.agenda;
    if (!agenda) return null;
    const byId = new Map(portalLessons.map(lesson => [lesson.id,lesson]));
    const now = Date.now();
    return {...agenda,sessions:(agenda.sessions || []).map(session => {
      const lesson = byId.get(session.lessonId);
      const startAt = lesson?.startAt || session.startAt;
      const status = lesson?.status || (!session.lessonId && session.status === 'planned' && Date.parse(startAt) + session.duration * 60000 < now
        ? 'missed' : session.status);
      return {...session,startAt,date:new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Moscow'}).format(new Date(startAt)),status};
    })};
  }

  function storeAgenda(draft,agenda) {
    draft.agenda = copy(agenda);
    const saved = state.tracks.find(item => item.id === draft.id && item.studentId === draft.studentId);
    if (saved) {
      saved.builderStep = draft.builderStep;
      saved.agenda = copy(agenda);
      saved.updatedAt = new Date().toISOString();
    }
    persist();
  }

  async function applySchedule(plan,reserveSession) {
    const draft = state.draft;
    if (!reserveSession && plan.unscheduledMinutes > 0) return {ok:false,message:'Увеличьте срок или добавьте основные окна для оставшихся занятий.'};
    if (workspaceSync && !await workspaceSync.flush({ensureSaved:true})) {
      return {ok:false,message:'Не удалось синхронизировать трек. Проверьте подключение и повторите запуск.'};
    }
    const existing = currentAgenda()?.sessions || [];
    const confirmed = existing.filter(session => session.lessonId);
    const confirmedByStart = new Map(confirmed.map(session => [session.startAt + '|' + session.subjectId,session]));
    const existingIds = new Set(confirmed.map(session => session.id));
    const sessions = plan.sessions.map(session => {
      const booked = confirmedByStart.get(session.startAt + '|' + session.subjectId);
      return booked ? {...session,lessonId:booked.lessonId,status:booked.status} : session;
    });
    const knownBookings = new Map(portalLessons.filter(lesson => lesson.trackId === draft.id && lesson.studentId === draft.studentId &&
      lesson.status !== 'cancelled').map(lesson => [[lesson.startAt,lesson.subjectId,lesson.title].join('|'),lesson]));
    for (const session of sessions) {
      const booking = knownBookings.get([session.startAt,session.subjectId,session.title.slice(0,160)].join('|'));
      if (!session.lessonId && booking) session.lessonId = booking.id;
    }
    const track = currentTrack();
    const topics = new Map(track.topics.map(topic => [topic.id,topic.subjectId]));
    let saved = state.tracks.find(item => item.id === draft.id && item.studentId === draft.studentId);
    if (!reserveSession && !saved) {
      if (!state.students.some(item => item.id === draft.studentId)) return {ok:false,message:'Выберите ученика в начале диалога.'};
      const now = new Date().toISOString();
      draft.id = uid('track');
      draft.name ||= track.program?.name || draft.goal || 'Индивидуальный трек';
      saved = {...copy(draft), launchPending:true, createdAt:now, updatedAt:now,
        topicIds:track.topics.map(item => item.id), subjectIds:track.subjects.map(item => item.id)};
      state.tracks.unshift(saved);
      persist();
    }
    if (reserveSession?.reservePurpose === 'optional' &&
        (!saved?.assigned?.[reserveSession.subjectId] || syncStatus !== 'online' || reserveSession.format === 'self')) {
      return {ok:false,message:'Для дополнительного занятия нужен сохранённый трек с назначенным репетитором и подключение к календарю.'};
    }
    if (reserveSession?.format === 'self' && syncStatus === 'online' && draft.studentId) {
      try {
        const response = await fetch('/api/admin-portal',{
          credentials:'same-origin',headers:{Accept:'application/json','X-Vektor-Profile':profile.id},
          cache:'no-store',signal:AbortSignal.timeout(10000),
        });
        if (!response.ok) throw new Error('Calendar unavailable');
        const {lessons} = await response.json();
        portalLessons = lessons;
        const start = Date.parse(reserveSession.startAt);
        const end = start + reserveSession.duration * 60000;
        const overlap = lessons.some(lesson => lesson.status === 'scheduled' && lesson.studentId === draft.studentId &&
          start < Date.parse(lesson.startAt) + lesson.duration * 60000 && Date.parse(lesson.startAt) < end);
        if (overlap) return {ok:false,message:'В это время у ученика уже есть занятие. Выберите другое окно резерва.'};
      } catch {
        return {ok:false,message:'Не удалось проверить календарь. Попробуйте использовать резерв ещё раз.'};
      }
    }
    const assigned = !reserveSession ? draft.assigned : saved?.assigned;
    const candidates = saved && syncStatus === 'online' ? sessions.filter(session => session.status === 'planned' &&
      session.format !== 'self' && assigned?.[session.subjectId] &&
      (!reserveSession || session.id === reserveSession.id) &&
      !session.lessonId && !existingIds.has(session.id) && Date.parse(session.startAt) > Date.now()) : [];
    let bookedCount = 0;
    if (candidates.length) {
      const lessons = candidates.map(session => ({
        trackId:saved.id,tutorId:assigned[session.subjectId],subjectId:session.subjectId,
        title:session.title.slice(0,160),startAt:session.startAt,duration:session.duration,format:session.format,
        topicIds:session.reservePurpose === 'optional' ? session.topicIds :
          session.topicIds.filter(id => topics.get(id) === session.subjectId),
        ...(session.reserveSlotId ? {reserveSlotId:session.reserveSlotId,reservePurpose:session.reservePurpose,
          ...(session.skillRequestId ? {skillRequestId:session.skillRequestId} : {})} : {}),
      }));
      try {
        if (!reserveSession) publishProgram(saved,draft,track);
        if (!await workspaceSync.flush({ensureSaved:true})) return {ok:false,message:'Дождитесь синхронизации трека и повторите сохранение.'};
        for (let offset = 0; offset < lessons.length; offset += 100) {
          const response = await fetch('/api/admin-portal',{
            method:'POST',credentials:'same-origin',headers:{Accept:'application/json','Content-Type':'application/json','X-Vektor-Profile':profile.id},
            body:JSON.stringify({action:'book_lessons',lessons:lessons.slice(offset,offset + 100)}),signal:AbortSignal.timeout(15000),
          });
          const body = await response.json();
          if (!response.ok) {
            const message = ({
              calendar_conflict:'Одно из занятий пересекается с расписанием ученика или репетитора. Выберите другое время.',
              reserve_unavailable:'Резервное окно уже занято или изменилось. Обновите план и выберите другое окно.',
              protected_rest:'Это время оставлено для отдыха перед экзаменом.',
              request_unavailable:'Заявка уже обработана. Обновите план, чтобы увидеть доступные занятия.',
            })[body.error] || 'Не удалось записать занятия. Проверьте сохранённый трек и назначения.';
            return {ok:false,message};
          }
          for (const [index,lesson] of body.lessons.entries()) candidates[offset + index].lessonId = lesson.id;
          portalLessons.push(...body.lessons);
          bookedCount += body.lessons.length;
        }
      } catch {
        return {ok:false,message:'Не удалось связаться с календарём. Обновите его перед повторной записью.'};
      }
    }
    const lessonIds = new Set(sessions.map(session => session.lessonId).filter(Boolean));
    sessions.push(...confirmed.filter(session => !lessonIds.has(session.lessonId)));
    sessions.sort((a,b) => Date.parse(a.startAt) - Date.parse(b.startAt));
    if (!reserveSession) {
      draft.scheduleDirty = false;
      if (saved) {delete saved.launchPending; delete draft.launchPending; publishProgram(saved,draft,track);}
    }
    storeAgenda(draft,{...plan,sessions});
    if (!reserveSession && saved && syncStatus === 'online' && !await workspaceSync.flush({ensureSaved:true})) {
      return {ok:false,message:'Трек сохранён в браузере. Повторите запуск для синхронизации.'};
    }
    if (!reserveSession && saved && workspaceSync) {
      try {await studentLink(saved.id);} catch {return {ok:false,message:'Расписание сохранено. Повторите запуск, чтобы создать кабинет ученика.'};}
    }
    if (!reserveSession) {
      try {localStorage.setItem(storageKey + ':draft:' + draft.studentId,'null');} catch {}
    }
    if (activeView === 'builder' && state.draft === draft) renderTrackChart();
    toast(bookedCount ? 'План сохранён. Занятия с репетиторами добавлены в календарь.' : saved ? 'План подготовки сохранён в календаре ученика.' : 'План сохранён в черновике. Сохраните трек, чтобы поделиться им.');
    return {ok:true,bookedCount,agenda:draft.agenda};
  }

  function publishProgram(saved,draft,track) {
    Object.assign(saved,copy({
      name:draft.name || saved.name,goal:draft.goal,programId:draft.programId,weeks:draft.weeks,
      weeklyHours:draft.weeklyHours,loadPlanId:draft.loadPlanId,assigned:draft.assigned,conditions:draft.conditions,
      topicIds:track.topics.map(topic=>topic.id),topicOverrides:draft.topicOverrides,scheduleExtraIds:draft.scheduleExtraIds || [],checked:draft.checked,
      subjectIds:track.subjectIds,scheduleDirty:draft.scheduleDirty,programFit:draft.programFit || null,
    }));
    saved.updatedAt = new Date().toISOString();
    persist();
  }

  async function studentLink(trackId) {
    const response = await fetch('/api/admin-portal',{method:'POST',credentials:'same-origin',
      headers:{'Content-Type':'application/json','X-Vektor-Profile':profile.id},body:JSON.stringify({action:'student_link',trackId})});
    const data = await response.json();
    if (!response.ok || !data.token) throw new Error('Не удалось получить ссылку ученика');
    portalInvites = [...portalInvites.filter(item=>item.id!==data.invite.id),data.invite];
    return location.origin + '/cabinet#' + data.token;
  }
  async function copyStudentLink(trackId) {
    try {
      const link = await studentLink(trackId);
      try {await navigator.clipboard.writeText(link); toast('Ссылка ученика скопирована');}
      catch {openDialog('Ссылка ученика','<input aria-label="Ссылка ученика" readonly value="' + escape(link) + '">');}
    } catch {toast('Не удалось получить ссылку. Проверьте подключение и повторите.');}
  }
  function changeSessionStatus(id,status) {
    const agenda = currentAgenda();
    const session = agenda?.sessions.find(item => item.id === id);
    if (!session || (session.lessonId && portalLessons.some(lesson => lesson.id === session.lessonId && lesson.status === 'completed'))) return false;
    session.status = status;
    storeAgenda(state.draft,agenda);
    if (activeView === 'builder') renderTrackChart();
    return true;
  }

  function refreshReports() {
    if (!workspaceSync || syncStatus !== 'online' || reportRefresh || !['students','builder'].includes(activeView)) return;
    reportRefresh = fetch('/api/admin-portal', {credentials:'same-origin', headers:{Accept:'application/json','X-Vektor-Profile':profile.id}, cache:'no-store'})
      .then(response => response.ok ? response.json() : null)
      .then(data => {
        if (!Array.isArray(data?.reports)) return;
        const lessons = Array.isArray(data.lessons) ? data.lessons : [];
        const timeline = list => list.filter(item => item.trackId === state.draft.id && item.studentId === state.draft.studentId)
          .map(item => [item.id,item.status,item.startAt,item.duration].join('|')).sort().join(' ');
        const agendaChanged = timeline(portalLessons) !== timeline(lessons);
        portalLessons = lessons;
        portalInvites = data.invites || [];
        portalRequests = Array.isArray(data.skillRequests) ? data.skillRequests : [];
        skillChoices = Array.isArray(data.skillChoices) ? data.skillChoices : [];
        const next = new Map();
        for (const report of data.reports) {
          const key = report.trackId + ':' + report.studentId;
          next.set(key, [...new Set([...(next.get(key) || []), ...(report.completedTopicIds || [])])].sort());
        }
        const key = state.draft.id + ':' + state.draft.studentId;
        const changed = (next.get(key) || []).join(',') !== (reportCompletions.get(key) || []).join(',');
        reportCompletions = next;
        if (activeView === 'students') main.firstElementChild?.refreshSummary?.();
        if (activeView === 'builder') {
          if (changed || agendaChanged) renderTrackChart();
          else renderSkillMap(currentTrack());
        }
      }).catch(() => {}).finally(() => { reportRefresh = undefined; });
  }

  function render() {
    if (dialog.closest('#goal-chat') && !dialog.open) document.body.append(dialog);
    document.title = pages[activeView][0] + ' · ХОД';
    renderChrome();
    if (activeView === 'builder') {
      renderOverview();
      return;
    }
    const context = {state,profile,catalog:workspaceCatalog(),icon,escape,nav,persist,toast,actions};
    if (activeView === 'access') {
      const plannedSessions = state.tracks.flatMap(track => (track.agenda?.sessions || [])
        .filter(session => !session.lessonId).map(session => ({...session,trackId:track.id,studentId:track.studentId})));
      main.replaceChildren(window.PortalAdmin.render({...context,plannedSessions,synchronize: () => workspaceSync?.flush({ensureSaved:true}) || Promise.resolve(false)}));
      return;
    }
    if (activeView.startsWith('cabinet-')) {
      main.replaceChildren(window.Cabinet.renderPreview(activeView.slice('cabinet-'.length)));
      return;
    }
    main.replaceChildren(window.AppViews.render(activeView, context));
  }

  function openDialog(title, body, onSubmit, modal = false) {
    if (dialog.open) dialog.close();
    if (!dialog.isConnected) document.body.append(dialog);
    dialog.innerHTML = '<div class="dialog-content"><div class="dialog-head"><h2 id="app-dialog-title">' + escape(title) + '</h2><button type="button" class="icon-button" data-close aria-label="Закрыть">' + icon('x',18) + '</button></div>' + body + '</div>';
    dialog.setAttribute('aria-labelledby', 'app-dialog-title');
    dialog.querySelectorAll('[data-close]').forEach(button => button.addEventListener('click', () => dialog.close()));
    if (onSubmit) dialog.querySelector('form').addEventListener('submit', event => {
      event.preventDefault();
      onSubmit(new FormData(event.target), event.target);
    });
    if (!modal && activeView === 'builder' && builderChat?.isConnected) {
      builderChat.append(dialog);
      if (typeof dialog.show === 'function') dialog.show(); else dialog.showModal();
      dialog.scrollIntoView?.({block:'nearest'});
    } else dialog.showModal();
  }
  dialog.addEventListener('close', () => {if (!dialog.open) document.body.append(dialog);});
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  function dialogButtons(label) {
    return '<div class="dialog-actions"><button class="button secondary" type="button" data-close>Отмена</button><button class="button primary" type="submit">' + label + '</button></div>';
  }

  function saveTrack() {
    const draft = state.draft;
    const track = currentTrack();
    if (goalChoice) {
      main.querySelector('#goal-program')?.focus();
      toast('Выберите программу для новой цели');
      return;
    }
    if (!track.totalTopics) {
      toast('Добавьте темы перед сохранением');
      return;
    }
    openDialog('Сохранить трек', '<p>Трек появится в списке и будет доступен из карточки выбранного ученика.</p><form class="dialog-form"><label>Название<input name="name" maxlength="100" required value="' + escape(draft.name || track.program?.name || 'Индивидуальная программа') + '"></label>' + dialogButtons('Сохранить') + '</form>', data => {
      const name = data.get('name').trim();
      if (!name) return;
      const now = new Date().toISOString();
      const existing = state.tracks.find(item => item.id === draft.id);
      const saved = {...copy(draft), id: draft.id || uid('track'), name, topicIds: track.topics.map(item => item.id), subjectIds: track.subjects.map(item => item.id), createdAt: existing?.createdAt || now, updatedAt: now};
      state.tracks = existing ? state.tracks.map(item => item.id === saved.id ? saved : item) : [saved,...state.tracks];
      state.draft = copy(saved);
      persist();
      dialog.close();
      render();
      main.querySelector('[data-action="save"]')?.focus();
      toast('Трек сохранён');
    });
  }
  function openTrack(id) {
    const track = state.tracks.find(item => item.id === id);
    if (!track) return;
    state.draft = {...copy(baseDraft), ...copy(track)};
    resetChat();
    if (track.agenda) state.draft.builderStep = builderStage = 'progress';
    goalChoice = null;
    persist();
    nav('builder');
  }
  function openStudent(id) {
    const student = state.students.find(item => item.id === id);
    if (!student) return;
    if (state.draft.studentId !== id) archiveDraft();
    const saved = state.tracks.find(item => item.studentId === id);
    if (state.draft.studentId === id && (!saved?.agenda || state.draft.scheduleDirty)) archiveDraft();
    const cached = archived(id);
    if (cached && (!saved?.agenda || cached.draft.scheduleDirty)) {
      resetChat();
      state.draft = {...copy(baseDraft),...cached.draft,chatPaused:false};
      builderStage = state.draft.builderStep;
      try {localStorage.setItem(storageKey + ':dialogue',JSON.stringify(cached.dialogue));} catch {}
      goalChoice = null;
      persist();
      nav('builder');
      return;
    }
    if (saved) { openTrack(saved.id); return; }
    const parsed = catalog.parseGoal(student.goal || '');
    state.draft = {
      ...copy(baseDraft), studentId:id, goal:student.goal || '', programId:student.programId || null,
      weeks:student.weeks || baseDraft.weeks, weeklyHours:student.weeklyHours || baseDraft.weeklyHours,
      subjectIds:student.programId && student.programId === parsed.programId ? parsed.subjectIds : null,
    };
    resetChat();
    goalChoice = null;
    if (!student.programId && window.GoalChat.isAdmissionsGoal(student.goal || '', catalog)) matchGoal(student.goal, false);
    persist();
    nav('builder');
  }
  function newTrack(goal = '') {
    state.draft = {...copy(baseDraft), goal: typeof goal === 'string' ? goal : '', studentId:null, programId:null};
    goalChoice = null;
    resetChat();
    if (window.GoalChat.isAdmissionsGoal(state.draft.goal, catalog)) matchGoal(state.draft.goal, false);
    persist();
    nav('builder');
    main.querySelector('#goal-input')?.focus();
  }

  function resetChat() {
    try {localStorage.setItem(storageKey + ':dialogue','null');} catch {}
    window.GoalChat.reset(String(chatContext));
    chatContext += 1;
    builderStage = 'interview';
    state.draft.builderStep = 'interview';
  }

  function applyCustomPlan(plan, {preserveCompleted = false} = {}) {
    const before = state.draft;
    const history = preserveCompleted ? currentAgenda() : null;
    const topics = new Map(state.topics.map(item => [item.id,item]));
    const subjects = new Map(state.customSubjects.map(item => [item.id,item]));
    for (const subject of plan.subjects) if (!subjects.has(subject.id) && !catalog.subjects.some(item => item.id === subject.id)) subjects.set(subject.id, subject);
    for (const topic of plan.topics) if (!topics.has(topic.id)) topics.set(topic.id, topic);
    state.topics = [...topics.values()];
    state.customSubjects = [...subjects.values()];
    state.draft = {
      ...copy(baseDraft), studentId:state.draft.studentId, programId:null,
      name:plan.name, goal:plan.goal, weeks:plan.weeks, weeklyHours:plan.weeklyHours,
      loadPlanId:before.loadPlanId || baseDraft.loadPlanId,
      subjectIds:plan.subjects.map(item => item.id), topicIds:plan.topics.map(item => item.id),
      checked:before.checked.filter(id => plan.topics.some(topic => topic.id === id)),
      assigned:Object.fromEntries(Object.entries(before.assigned).filter(([id]) => plan.subjects.some(subject => subject.id === id))),
      scheduleDirty:true,
      agenda:history ? {...history,sessions:history.sessions.filter(session => session.status === 'completed' || session.status === 'missed')
        .map(({lessonId,...session}) => session)} : null,
    };
    goalChoice = null;
    persist();
    renderOverview();
    toast('Программа составлена');
  }

  function applyGoal(goal, match, programId = match.programId) {
    const before = state.draft;
    const beforeSubjects = currentTrack().subjectIds;
    const programChanged = (programId || null) !== before.programId ||
      (!programId && beforeSubjects.some(id => state.customSubjects.some(subject => subject.id === id)));
    const exactMatch = programId === match.programId || !programId;
    const nextSubjects = exactMatch && match.subjectIds?.length ? match.subjectIds : null;
    const replaceSubjects = programChanged || !programId || Boolean(match.explicitSubjectIds?.length);
    state.draft = {
      ...(programChanged ? copy(baseDraft) : before),
      goal, programId:programId || null, studentId:before.studentId,
      weeks:match.durationSpecified ? match.weeks : before.weeks,
      weeklyHours:match.hoursSpecified ? match.weeklyHours : before.weeklyHours,
      loadPlanId:before.loadPlanId || baseDraft.loadPlanId,
      subjectIds:replaceSubjects ? nextSubjects : before.subjectIds,
    };
    if (!programChanged && replaceSubjects) reconcileSubjects(beforeSubjects, currentTrack().subjectIds);
    goalChoice = null;
    persist();
  }
  function matchGoal(goal, repaint = true) {
    let match = catalog.parseGoal(goal);
    if (match.explicitSubjectIds.length && !match.mentionedUniversityIds.length && match.matchedBy !== 'program') {
      match = {...match, programId:null, university:null, subjectIds:match.explicitSubjectIds};
    }
    if (match.programId || match.subjectIds?.length) {
      applyGoal(goal,match);
      if (repaint) {
        renderOverview();
        main.querySelector('#goal-input')?.focus({preventScroll:true});
        toast('Трек обновлён');
      }
      return;
    }
    const eligible = match.university ? catalog.programs.filter(program => program.universityId === match.university.id) : [];
    goalChoice = {goal, match, programs:eligible.length ? eligible : catalog.programs, message: eligible.length ? 'Выберите направление в этом вузе.' : 'Уточните вуз и направление из справочника или укажите предметы подготовки.'};
    if (repaint) {
      renderOverview();
      main.querySelector('#goal-program')?.focus();
    }
  }

  function reconcileSubjects(oldIds, nextIds) {
    const draft = state.draft;
    if (Array.isArray(draft.topicIds)) {
      const oldSubjects = new Set(oldIds);
      const kept = new Set(draft.topicIds);
      draft.topicIds = state.topics
        .filter(topic => nextIds.includes(topic.subjectId) && (!oldSubjects.has(topic.subjectId) || kept.has(topic.id)))
        .map(topic => topic.id);
    }
    const availableTopics = new Set(currentTrack().topics.map(topic => topic.id));
    draft.checked = draft.checked.filter(id => availableTopics.has(id));
    draft.assigned = Object.fromEntries(Object.entries(draft.assigned).filter(([id]) => nextIds.includes(id)));
  }

  function settings() {
    const track = currentTrack();
    const draft = state.draft;
    const alternatives = track.program?.alternateSubjectIds || [];
    const combinations = track.program ? [track.program.subjectIds,...alternatives] : [];
    const unique = [...new Map(combinations.map(ids => [ids.join(','),ids])).values()];
    const select = unique.length > 1
      ? '<label>Набор предметов<select name="subjects">' + unique.map(ids => '<option value="' + escape(ids.join(',')) + '"' + (ids.join(',') === track.subjects.map(item => item.id).join(',') ? ' selected' : '') + '>' + escape(ids.map(id => catalog.subjects.find(item => item.id === id)?.name || id).join(', ')) + '</option>').join('') + '</select></label>'
      : '';
    openDialog('Параметры трека', '<p>График распределяет часы по неделям. Средняя нагрузка отмечена на нём пунктиром.</p><form class="dialog-form"><div class="dialog-row"><label>Количество недель<input type="number" name="weeks" min="1" max="104" required value="' + draft.weeks + '"></label><label>Цель, часов в неделю<input type="number" name="hours" min="1" max="80" step="any" required value="' + draft.weeklyHours + '"></label></div>' + select + dialogButtons('Применить') + '</form>', data => {
      const nextSubjects = data.get('subjects')?.split(',');
      const subjectsChanged = nextSubjects && nextSubjects.join(',') !== track.subjects.map(item => item.id).join(',');
      state.draft.weeks = Number(data.get('weeks'));
      state.draft.weeklyHours = Number(data.get('hours'));
      if (state.draft.weeks !== track.weeks) builderChat?.updateTerm(state.draft.weeks);
      state.draft.scheduleDirty = true;
      if (subjectsChanged) {
        state.draft.subjectIds = nextSubjects;
        reconcileSubjects(track.subjectIds, nextSubjects);
      }
      persist();
      dialog.close();
      renderOverview();
      main.querySelector('[data-action="settings"]')?.focus();
      toast('Параметры обновлены');
    });
  }

  function editTopics() {
    const track = currentTrack();
    const trackIds = new Set(track.topics.map(item => item.id));
    const subjectRows = track.subjects.map(subject => '<fieldset><legend>' + escape(subject.name) + '</legend>' +
      state.topics.filter(item => item.subjectId === subject.id).map(topic => '<label><input type="checkbox" name="topic" value="' + escape(topic.id) + '"' + (trackIds.has(topic.id) ? ' checked' : '') + '><span>' + escape(topic.name) + ' · ' + number(topic.hours) + ' ч</span></label>').join('') + '</fieldset>').join('');
    if (!subjectRows) { toast('Сначала составьте программу'); return; }
    openDialog('Темы в программе', '<p>Выберите темы из библиотеки. График и часы пересчитаются после сохранения.</p><form class="dialog-form"><div class="topic-options">' + subjectRows + '</div><p class="dialog-error" hidden>Выберите хотя бы одну тему.</p>' + dialogButtons('Применить') + '</form>', (data,form) => {
      const ids = data.getAll('topic');
      if (!ids.length) { form.querySelector('.dialog-error').hidden = false; return; }
      const order = [...trackIds].filter(id => ids.includes(id));
      state.draft.topicIds = [...order,...ids.filter(id => !trackIds.has(id))];
      state.draft.scheduleDirty = true;
      state.draft.checked = state.draft.checked.filter(id => ids.includes(id));
      persist();
      dialog.close();
      renderOverview();
      toast('Темы программы обновлены');
    });
  }

  function chooseLoadPlan() {
    const track = currentTrack();
    const source = track.totalHours ? {...state.draft, topics:state.topics, customSubjects:state.customSubjects} : {...baseDraft, topics:catalog.topics};
    const previews = catalog.loadPlans.map(plan => catalog.buildTrack({...source, loadPlanId:plan.id}));
    const peak = Math.max(1, ...previews.map(preview => preview.peakWeeklyHours));
    const cards = previews.map(preview => {
      const columns = Math.min(preview.weeks, 20);
      const bars = Array.from({length:columns}, (_, index) => {
        const week = preview.weekly[Math.round(index * (preview.weeks - 1) / Math.max(1, columns - 1))];
        return '<i style="--height:' + Math.round(week.hours / peak * 100) + '%"></i>';
      }).join('');
      const description = preview.loadPlan.id === 'taper' && preview.weeks === 1
        ? 'Для снижения нагрузки и отдыха нужно как минимум две недели.'
        : preview.loadPlan.description;
      return '<label class="load-plan-choice"><input type="radio" name="plan" value="' + escape(preview.loadPlan.id) + '"' +
        (preview.loadPlan.id === track.loadPlan.id ? ' checked' : '') + ' required><span><strong>' + escape(preview.loadPlan.name) +
        '</strong><small>' + escape(description) + '</small><span class="load-plan-preview" aria-hidden="true">' + bars + '</span>' +
        '<small class="load-plan-peak">До ' + number(preview.peakWeeklyHours) + ' ч в неделю</small></span></label>';
    }).join('');
    openDialog('План нагрузки',
      '<p>Выберите, как распределить ' + (track.totalHours ? number(track.totalHours) + ' ч подготовки' : 'часы подготовки') +
      ' по неделям.' + (track.totalHours ? '' : ' Графики показывают пример на 16 недель.') +
      '</p><form class="dialog-form"><fieldset class="load-plan-options"><legend class="sr-only">График нагрузки</legend>' + cards +
      '</fieldset>' + dialogButtons('Применить план') + '</form>', data => {
        const id = data.get('plan');
        if (!catalog.loadPlans.some(plan => plan.id === id)) return;
        state.draft.loadPlanId = id;
        state.draft.scheduleDirty = true;
        chartMode = 'weekly';
        persist();
        dialog.close();
        renderOverview();
        main.querySelector('[data-choose-load-plan]')?.focus({preventScroll:true});
        toast('План нагрузки обновлён');
      });
  }

  function assignTutor(id, subjectId) {
    const tutor = state.tutors.find(item => item.id === id);
    if (!tutor) return;
    const subjects = currentTrack().subjects.filter(item => tutor.subjectIds.includes(item.id));
    if (!subjects.length) { toast('Предметы репетитора не входят в текущий трек'); return; }
    if (!subjectId && subjects.length > 1) {
      openDialog('Назначить репетитора', '<p>' + escape(tutor.name) + '</p><form class="dialog-form"><label>Предмет<select name="subject">' + subjects.map(item => '<option value="' + escape(item.id) + '">' + escape(item.name) + '</option>').join('') + '</select></label>' + dialogButtons('Назначить') + '</form>', data => {
        dialog.close();
        assignTutor(id, data.get('subject'));
      });
      return;
    }
    const subject = subjectId ? subjects.find(item => item.id === subjectId) : subjects[0];
    if (!subject) return;
    state.draft.assigned[subject.id] = id;
    persist();
    if (activeView === 'builder') {
      renderOverview();
      main.querySelector('[data-action="unassign"][data-subject="' + CSS.escape(subject.id) + '"]')?.focus();
    }
    toast('Репетитор назначен в текущий трек');
  }

  const actions = {openCalendar(id){openTrack(id);enterSchedule();},archived,copyStudentLink,invites:()=>portalInvites,lessons:()=>portalLessons,openTrack, newTrack, openStudent, assignTutor};
  let programDrag;

  function clearProgramDrop() {
    main.querySelectorAll('[data-review-drop]').forEach(item=>delete item.dataset.reviewDrop);
  }

  function programDrop(x,y) {
    const hit = document.elementFromPoint(x,y);
    const group = hit?.closest('[data-review-group]');
    if (!group) return null;
    const row = hit.closest('[data-review-topic]');
    const bounds = row?.getBoundingClientRect();
    return {group,row,after:Boolean(bounds && y>=bounds.top+bounds.height/2)};
  }

  function updateProgramDrag() {
    const drag = programDrag;
    if (!drag?.started) return;
    const {x,y} = drag;
    const margin = 84;
    const speed = y<margin ? -Math.ceil((margin-y)/6) :
      y>window.innerHeight-margin ? Math.ceil((y-window.innerHeight+margin)/6) : 0;
    if (speed) window.scrollBy(0,speed);
    const target = programDrop(x,y);
    clearProgramDrop();
    if (target?.row) target.row.dataset.reviewDrop=target.after?'after':'before';
    else if (target) target.group.dataset.reviewDrop='group';
    drag.frame = speed ? requestAnimationFrame(updateProgramDrag) : 0;
  }

  main.addEventListener('pointerdown',event=>{
    const grip = event.target.closest('.rp-grip');
    if (!grip || programDrag || event.button!==0) return;
    const row = grip.closest('[data-review-topic]');
    programDrag={id:row.dataset.reviewTopic,row,pointer:event.pointerId,x:event.clientX,y:event.clientY,started:false,frame:0};
    main.setPointerCapture(event.pointerId);
    event.preventDefault();
  });
  main.addEventListener('pointermove',event=>{
    const drag = programDrag;
    if (!drag || drag.pointer!==event.pointerId) return;
    if (!drag.started && Math.hypot(event.clientX-drag.x,event.clientY-drag.y)<5) return;
    drag.started=true;
    drag.row.dataset.reviewDragging='';
    drag.x=event.clientX;
    drag.y=event.clientY;
    cancelAnimationFrame(drag.frame);
    updateProgramDrag();
  });
  function finishProgramDrag(event, dropped) {
    const drag = programDrag;
    if (!drag || drag.pointer!==event.pointerId) return;
    programDrag=null;
    cancelAnimationFrame(drag.frame);
    delete drag.row.dataset.reviewDragging;
    clearProgramDrop();
    const target = dropped && drag.started ? programDrop(event.clientX,event.clientY) : null;
    if (!target) return;
    moveProgramTopic(drag.id,target.group.dataset.reviewGroup==='true',target.row?.dataset.reviewTopic,target.after);
    main.querySelector('.rp-topic-detail[data-topic-id="'+CSS.escape(drag.id)+'"]')?.focus({preventScroll:true});
  }
  main.addEventListener('pointerup',event=>finishProgramDrag(event,true));
  main.addEventListener('pointercancel',event=>finishProgramDrag(event,false));
  main.addEventListener('lostpointercapture',event=>finishProgramDrag(event,false));

  main.addEventListener('submit', event => {
    if (event.target.id === 'program-choice' && goalChoice) {
      event.preventDefault();
      const programId = new FormData(event.target).get('program');
      if (!goalChoice.programs.some(program => program.id === programId)) return;
      applyGoal(goalChoice.goal,goalChoice.match,programId);
      renderOverview();
      toast('Трек обновлён');
    }
  });
  main.addEventListener('change', event => {
    if (event.target.matches('[data-chat-extra]')) {
      const id = event.target.dataset.chatExtra;
      const chosen = new Set(state.draft.scheduleExtraIds || []);
      if (event.target.checked) chosen.add(id); else chosen.delete(id);
      state.draft.scheduleExtraIds = [...chosen];
      state.draft.programFit = null;
      state.draft.scheduleDirty = true;
      persist();
      renderOverview();
      main.querySelector('[data-chat-extra="' + CSS.escape(id) + '"]')?.focus();
      return;
    }
    if (event.target.id === 'student-select') {
      const nextStudent = event.target.value || null;
      if (state.draft.studentId && state.draft.studentId !== nextStudent) {
        state.draft = {...copy(baseDraft),goal:'',programId:null};
        resetChat();
        goalChoice = null;
      }
      state.draft.studentId = nextStudent;
      persist();
      renderOverview();
      main.querySelector('#student-select')?.focus();
    }
    if (event.target.id === 'student-status') {
      const student = state.students.find(item => item.id === state.draft.studentId);
      if (!student || !catalog.statuses.some(item => item.id === event.target.value)) return;
      student.status = event.target.value;
      persist();
      renderOverview();
      main.querySelector('#student-status')?.focus();
      toast('Этап сделки обновлён');
    }
  });
  main.addEventListener('click', event => {
    if (activeView !== 'builder') return;
    if (event.target.closest('[data-copy-learner]')) {void copyStudentLink(state.draft.id); return;}
    if (event.target.closest('[data-chat-access]')) {
      const host = main.querySelector('[data-access-host]');
      host.hidden = !host.hidden;
      if (!host.hidden && !host.childElementCount) host.append(window.PortalAdmin.render({
        state,profile,catalog:workspaceCatalog(),icon,escape,toast,actions,trackScope:state.draft.id,
        synchronize:() => workspaceSync?.flush({ensureSaved:true}) || Promise.resolve(false)
      }));
      return;
    }
    if (event.target.closest('[data-access-host]')) return;
    const step = event.target.closest('[data-builder-step]');
    if (step) {
      if (!state.draft.studentId && step.dataset.builderStep !== 'interview') {toast('Сначала выберите ученика'); return;}
      if (step.disabled) return;
      if (step.dataset.builderStep === 'schedule') enterSchedule();
      else moveBuilder(step.dataset.builderStep);
      return;
    }
    const review = event.target.closest('[data-review-action]');
    if (review) { reviewAction(review); return; }
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const {action,tutor,subject} = button.dataset;
    if (action === 'save') saveTrack();
    if (action === 'settings') settings();
    if (action === 'students' || action === 'tutors') nav(action);
    if (action === 'assign') assignTutor(tutor, subject);
    if (action === 'unassign') {
      delete state.draft.assigned[subject];
      persist();
      renderOverview();
      main.querySelector('[data-action="assign"][data-subject="' + CSS.escape(subject) + '"]')?.focus();
      toast('Назначение снято');
    }
  });

  render();
  workspaceSync = window.WorkspaceSync?.create({
    baseState,
    profileId:profile.id,
    checkpointKey:profiles.checkpointKey(profile.id),
    getState: () => state,
    applyState(next) {
      const goalInput = main.querySelector('#goal-input');
      const activeInput = document.activeElement === goalInput && goalInput ? {value:goalInput.value, start:goalInput.selectionStart, end:goalInput.selectionEnd} : null;
      Object.assign(state, next, {
        draft:{...copy(baseDraft), ...next.draft}, tutors:includeCatalog(next.tutors,catalog.tutors),
        topics:includeCatalog(next.topics,catalog.topics.filter(topic => topic.subjectId.startsWith('sport-'))),
      });
      writeLocal();
      if (document.querySelector('dialog[open]') ||
          main.querySelector('.portal-admin[data-portal-busy], .portal-admin [data-issued-url], .portal-admin [data-form] :focus')) {
        refreshSyncStatus();
        return;
      }
      render();
      if (activeInput) {
        const input = main.querySelector('#goal-input');
        if (input) {
          input.value = activeInput.value;
          input.focus({preventScroll:true});
          input.setSelectionRange(activeInput.start,activeInput.end);
        }
      }
    },
    notify: toast,
    onStatus(status) {
      syncStatus = status;
      refreshSyncStatus();
      if (status !== 'online') return;
      const firstConnection = !portalReady;
      portalReady = true;
      if (firstConnection && activeView === 'access') render();
      refreshReports();
    },
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshReports(); });
  if (workspaceSync) workspaceSync.start();
  else { syncStatus = 'offline'; refreshSyncStatus(); }
})();
