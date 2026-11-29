(() => {
  'use strict';

  const coreProfiles = [
    {id:'admin-dima', role:'admin', name:'Демо-администратор 1', initials:'ДП', color:'sage'},
    {id:'admin-nikita', role:'admin', name:'Демо-администратор 2', initials:'ДП', color:'blue'},
    {id:'student-alisa', role:'student', name:'Демо-ученик 1', initials:'ДП', color:'lavender', recordId:'demo-1', adminId:'admin-dima', detail:'Демо-администратор 1', completed:5},
    {id:'student-mikhail', role:'student', name:'Демо-ученик 2', initials:'ДП', color:'blue', recordId:'demo-2', adminId:'admin-dima', detail:'Демо-администратор 1', completed:3},
    {id:'student-polina', role:'student', name:'Демо-ученик 3', initials:'ДП', color:'peach', recordId:'demo-3', adminId:'admin-nikita', detail:'Демо-администратор 2', completed:2},
  ];
  const legacyTutorIds = {'tutor-math':'tutor-alexander','tutor-informatics':'tutor-maria','tutor-chemistry':'tutor-pavel'};
  const mentorDetails = {
    'tutor-mentor-farm':'Фермерство и управление хозяйством',
    'tutor-mentor-bank':'Финансы и карьера в банке',
    'tutor-mentor-explore':'Профориентация и выбор направления',
    'tutor-mentor-design':'Графический дизайн',
    'tutor-mentor-data':'Аналитика данных и SQL',
    'tutor-mentor-communication':'Публичные выступления и коммуникация',
  };
  const {subjects, tutors} = window.Catalog;
  const colors = ['sage','blue','peach','lavender'];

  const roles = {
    admin:{title:'Администраторы', label:'Администратор', detail:'Ученики, треки и расписание', glyph:'manager'},
    tutor:{title:'Репетиторы', label:'Репетитор', detail:'Занятия и обратная связь', glyph:'book'},
    student:{title:'Ученики', label:'Ученик', detail:'Прогресс и домашние задания', glyph:'learner'},
  };

  const glyphs = {
    manager:'<path d="M5 6h14v14H5zM9 4v4m6-4v4M8 12h8m-8 4h5"/>',
    book:'<path d="M4 5h12a2 2 0 0 1 2 2v13H6a2 2 0 0 1-2-2zm0 12a2 2 0 0 1 2-2h12M8 8h6"/>',
    learner:'<path d="m3 10 9-5 9 5-9 5-9-5zm4 2v5c3 2 7 2 10 0v-5"/>',
    switch:'<path d="M5 8h14m-4-4 4 4-4 4m4 4H5m4-4-4 4 4 4"/>',
    chevron:'<path d="m9 6 6 6-6 6"/>',
    search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
  };

  const esc = (value = '') => String(value ?? '').replace(/[&<>"']/g, c =>
    ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  const icon = (name, size = 19) => '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">' + glyphs[name] + '</svg>';
  const copy = data => JSON.parse(JSON.stringify(data));
  const storageKey = id => id === 'admin-nikita' ? 'vektor-crm-browser-v1:nikita' : 'vektor-crm-browser-v1';
  const checkpointKey = id => id === 'admin-nikita'
    ? 'vektor-crm.browser-workspace-baseline.v1:nikita' : 'vektor-crm.browser-workspace-baseline.v1';
  const readLocal = key => {
    try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; }
  };
  const tutorProfile = (tutor, index, customSubjects = [], local = false) => ({
    id:legacyTutorIds[tutor.id] || (local ? 'local-' : 'demo-') + tutor.id,
    role:'tutor', recordId:tutor.id, name:tutor.name, color:colors[index % colors.length],
    initials:tutor.initials || tutor.name.split(/\s+/).slice(0,2).map(part => part[0]).join(''),
    detail: mentorDetails[tutor.id] || tutor.subjectIds?.map(id =>
      subjects.find(item => item.id === id)?.name || customSubjects.find(item => item.id === id)?.name
    ).filter(Boolean).join(', ') || 'Индивидуальные занятия',
  });
  const profiles = [...coreProfiles, ...tutors.map((tutor,index) => tutorProfile(tutor,index))];
  const localProfiles = () => {
    const records = new Map();
    for (const {id} of coreProfiles.filter(item => item.role === 'admin')) {
      const saved = readLocal(storageKey(id));
      for (const tutor of saved?.tutors || []) {
        if (!tutor?.name || profiles.some(item => item.recordId === tutor.id)) continue;
        records.set(tutor.id, tutorProfile(tutor,records.size,saved.customSubjects || [],true));
      }
    }
    return [...records.values()];
  };
  const find = id => profiles.find(profile => profile.id === id) || localProfiles().find(profile => profile.id === id);
  const current = () => find(new URLSearchParams(window.location.search).get('profile'));

  function initialWorkspace(adminId, catalog) {
    const students = profiles.filter(profile => profile.role === 'student' && profile.adminId === adminId)
      .map(profile => {
        const student = catalog.students.find(item => item.id === profile.recordId);
        return {...copy(student), learningProfile: student.learningProfile || profileLearningNotes[profile.recordId]};
      });
    const tracks = students.map(student => {
      const plan = catalog.buildTrack(student);
      const profile = profiles.find(item => item.recordId === student.id);
      return {
        id:'track-profile-' + student.id, name:plan.program?.name || 'Учебный трек', goal:student.goal,
        programId:student.programId, studentId:student.id, weeks:plan.weeks, weeklyHours:plan.weeklyHours,
        loadPlanId:plan.loadPlan.id, subjectIds:plan.subjectIds, topicIds:plan.topics.map(topic => topic.id),
        checked:plan.topics.slice(0, profile.completed).map(topic => topic.id),
        assigned:Object.fromEntries(plan.subjects.map(subject => {
          const tutor = catalog.tutors.find(item => item.available !== false && item.subjectIds.includes(subject.id));
          return tutor ? [subject.id, tutor.id] : null;
        }).filter(Boolean)),
      };
    });
    return {students, tracks, tutors:copy(catalog.tutors), topics:copy(catalog.topics), customSubjects:[], draft:copy(tracks[0])};
  }

  const profileLearningNotes = {
    'demo-1':'',
    'demo-2':'',
    'demo-3':'',
  };

  function showScreen(html) {
    document.body.classList.add('profile-document');
    const screen = document.getElementById('profile-screen');
    screen.hidden = false;
    screen.innerHTML = html;
    return screen;
  }

  function avatar(profile) {
    return '<span class="profile-avatar profile-' + profile.color + '" aria-hidden="true">' + esc(profile.initials) + '</span>';
  }

  function showPicker() {
    document.title = 'Выбор профиля · ХОД';
    const entries = [...profiles, ...localProfiles()];
    const sections = Object.entries(roles).map(([role, info]) => {
      const cards = entries.filter(profile => profile.role === role).map(profile => {
        const href = '?profile=' + encodeURIComponent(profile.id) + (role === 'admin' ? '#students' : '');
        const detail = role === 'admin' ? 'Ученики и календарь' : profile.detail;
        return '<a class="profile-option" data-profile-search="' + esc([profile.name,detail,info.title].join(' ')) + '" href="' + href + '">' + avatar(profile) +
          '<span class="profile-option-text"><strong>' + esc(profile.name) + '</strong><small>' + esc(detail) + '</small></span>' +
          '<span class="profile-option-icon">' + icon('chevron', 16) + '</span></a>';
      }).join('');
      return '<section class="profile-group profile-group-' + role + '" aria-labelledby="profile-' + role + '">' +
        '<div class="profile-group-header"><span class="profile-group-icon">' + icon(info.glyph) + '</span>' +
        '<div><h2 id="profile-' + role + '">' + esc(info.title) + '</h2><p>' + esc(info.detail) + '</p></div></div>' +
        '<div class="profile-options">' + cards + '</div></section>';
    }).join('');
    const screen = showScreen('<main class="profile-picker"><header class="profile-hero">' +
      '<div class="profile-brand"><img src="mark.svg" alt="" width="42" height="42"><span>ХОД</span></div>' +
      '<div class="profile-title"><h1>Выберите свой кабинет</h1><p>Демонстрационный вход без пароля</p></div></header>' +
      '<label class="profile-search">' + icon('search',20) + '<span class="sr-only">Поиск по имени и направлению</span><input type="search" placeholder="Имя или направление, например плавание" autocomplete="off"></label>' +
      '<p class="profile-empty" role="status" hidden>Профили по этому запросу не найдены.</p><div class="profile-groups">' + sections + '</div></main>');
    const normalize = value => value.toLocaleLowerCase('ru').replaceAll('ё','е').trim();
    screen.querySelector('.profile-search input').addEventListener('input', event => {
      const query = normalize(event.target.value).split(/\s+/).filter(Boolean);
      let count = 0;
      for (const group of screen.querySelectorAll('.profile-group')) {
        let matches = 0;
        for (const card of group.querySelectorAll('a')) {
          const text = normalize(card.dataset.profileSearch);
          card.hidden = query.some(word => !text.includes(word));
          if (!card.hidden) matches++;
        }
        group.hidden = matches === 0;
        count += matches;
      }
      screen.querySelector('.profile-empty').hidden = count > 0;
    });
  }

  function accountMarkup(profile) {
    return '<div class="profile-account">' + avatar(profile) +
      '<span class="profile-account-name"><strong>' + esc(profile.name) + '</strong><small>' + roles[profile.role].label + '</small></span>' +
      '<a class="profile-switch" href="?" aria-label="Сменить профиль">' + icon('switch',17) + '<span>Сменить профиль</span></a></div>';
  }

  function localStudent(profile, catalog) {
    const baseline = initialWorkspace(profile.adminId, catalog);
    const space = readLocal(storageKey(profile.adminId)) || baseline;
    const learner = space.students?.find(student => student.id === profile.recordId);
    const track = space.tracks?.find(item => item.studentId === profile.recordId);
    if (!track || !learner) return {role:'student',learner:{name:learner?.name || profile.name},track:null,lessons:[]};
    const plan = catalog.buildTrack({...track, topics:space.topics, customSubjects:space.customSubjects});
    const practice = demoPractice();
    const notes = Object.values(practice.reports).filter(report => report.studentId === learner.id);
    const completed = new Set([...(track.checked || []), ...notes.flatMap(report => report.completedTopicIds || [])]);
    const topics = plan.topics.map(topic => ({...topic,completed:completed.has(topic.id)}));
    return {
      role:'student', learner:{id:learner.id,name:learner.name,learningProfile:learner.learningProfile},
      track:{id:track.id,name:track.name,goal:track.goal,programId:track.programId,weeks:track.weeks,subjects:plan.subjects,
        topics,agenda:track.agenda,reserveSlots:track.agenda?.reserveSlots},
      lessons:demoLessons(catalog).filter(lesson => lesson.learner.id === learner.id),
      skillRequests:practice.requests.filter(item => item.trackId === track.id), skillChoice:practice.choices?.[track.id] || null,
    };
  }

  const practiceKey = 'hod-cabinet-demo-v1';
  let fallbackPractice;
  function demoPractice() {
    return readLocal(practiceKey) || fallbackPractice || {moves:{},reports:{},requests:[]};
  }

  function demoLessons(catalog) {
    const practice = demoPractice();
    const today = new Date(`${new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Moscow'}).format(new Date())}T15:00:00+03:00`);
    const lessons = [];
    for (const {id} of coreProfiles.filter(item => item.role === 'admin')) {
      const space = readLocal(storageKey(id)) || initialWorkspace(id,catalog);
      for (const [studentIndex,learner] of space.students.entries()) {
        const track = space.tracks.find(item => item.studentId === learner.id);
        if (!track) continue;
        const plan = catalog.buildTrack({...track,topics:space.topics,customSubjects:space.customSubjects});
        plan.subjects.forEach((subject,index) => {
          const tutor = space.tutors.find(item => item.id === track.assigned?.[subject.id]);
          if (!tutor) return;
          const lessonId = 'demo-lesson-' + learner.id + '-' + subject.id;
          const startAt = new Date(today.getTime() + studentIndex * 3600000 + (index + 1) * 86400000).toISOString();
          const report = practice.reports[lessonId];
          const topics = plan.topics.map(topic => ({...topic,completed:track.checked?.includes(topic.id) || false}));
          lessons.push({id:lessonId,title:subject.topics[0]?.name || subject.name,track:{id:track.id,name:track.name},
            tutor:{id:tutor.id,name:tutor.name},learner:{id:learner.id,name:learner.name,learningProfile:learner.learningProfile},
            subjectId:subject.id,subjectName:subject.name,topics,duration:60,format:'online',
            startAt:practice.moves[lessonId] || startAt,status:report ? 'completed' : 'scheduled',report});
        });
      }
    }
    return lessons;
  }

  function updateDemo(profile,catalog,data,payload) {
    const practice = demoPractice();
    const lessons = demoLessons(catalog);
    const lesson = data.lessons.find(item => item.id === (payload.id || payload.lessonId));
    let result;
    if (payload.action === 'choose_skill' && profile.role === 'student' && data.track?.id === payload.trackId) {
      practice.choices ||= {};
      const skillChoice = {nodeId:payload.nodeId,topicIds:payload.topicIds};
      practice.choices[data.track.id] = skillChoice;
      result = {skillChoice};
    } else if (payload.action === 'request_skills' && profile.role === 'student' && data.track?.id === payload.trackId) {
      const rows = (payload.topicIds || []).filter(id => !practice.requests.some(item =>
        item.trackId === data.track.id && item.topicId === id && item.status !== 'declined'));
      for (const topicId of rows) {
        const topic = data.track.topics.find(item => item.id === topicId) || catalog.topics.find(item => item.id === topicId);
        practice.requests.push({id:'demo-request-' + topicId,trackId:data.track.id,studentId:data.learner.id,topicId,
          title:topic?.name || 'Дополнительная тема',subjectId:topic?.subjectId,hours:topic?.hours,status:'pending'});
      }
      result = {skillRequests:practice.requests.filter(item => item.trackId === data.track.id)};
    } else if (lesson && payload.action === 'reschedule' && lesson.status === 'scheduled') {
      const start = Date.parse(payload.startAt);
      const clash = lessons.some(item => item.id !== lesson.id && item.status === 'scheduled' &&
        (item.learner.id === lesson.learner.id || item.tutor.id === lesson.tutor.id) &&
        start < Date.parse(item.startAt) + item.duration * 60000 && start + lesson.duration * 60000 > Date.parse(item.startAt));
      if (!Number.isFinite(start) || start < Date.now() || clash) throw new Error('Выберите свободное время для занятия.');
      if (payload.expectedStartAt && lesson.startAt !== payload.expectedStartAt) throw new Error('Время уже изменилось. Обновите кабинет.');
      practice.moves[lesson.id] = new Date(start).toISOString();
      result = {lesson:{...lesson,startAt:practice.moves[lesson.id]}};
    } else if (lesson && payload.action === 'availability') {
      return {slots:[],duration:lesson.duration};
    } else if (lesson && profile.role === 'tutor' && !payload.action && payload.lessonId) {
      const report = {...payload, studentId:lesson.learner.id, updatedAt:new Date().toISOString()};
      practice.reports[lesson.id] = report;
      result = {report};
    }
    if (!result) throw new Error('Это действие недоступно для выбранного кабинета.');
    fallbackPractice = practice;
    try { localStorage.setItem(practiceKey,JSON.stringify(practice)); } catch {}
    return result;
  }

  async function profileRequest(profile, payload) {
    const response = await fetch('/api/profile-cabinet', {
      method:payload ? 'POST' : 'GET', credentials:'same-origin', cache:'no-store',
      headers:{Accept:'application/json','X-Vektor-Profile':profile.id,...(payload ? {'Content-Type':'application/json'} : {})},
      ...(payload ? {body:JSON.stringify(payload)} : {}),
      signal:AbortSignal.timeout(10000),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      const message = ({calendar_conflict:'Это время занято у ученика или репетитора. Выберите свободный интервал.',
        protected_rest:'Это время оставлено для отдыха. Выберите другую дату.',
        lesson_unavailable:'Занятие изменилось. Откройте его снова в календаре.',lesson_not_found:'Это занятие больше недоступно.',
        invalid_lesson:'Проверьте дату и время занятия.', skill_unavailable:'Этот навык сейчас недоступен.'})[body.error] || 'Не удалось сохранить изменения. Обновите кабинет и попробуйте ещё раз.';
      const error = new Error(message);
      error.code = body.error;
      error.publicMessage = message;
      error.status = response.status;
      throw error;
    }
    return body;
  }

  function showCabinet(profile, catalog) {
    document.title = roles[profile.role].label + ' ' + profile.name + ' · ХОД';
    const screen = showScreen('<header class="profile-cabinet-bar"><div class="profile-brand"><img src="mark.svg" alt="" width="33" height="33">ХОД</div>' +
      accountMarkup(profile) + '</header><div id="profile-cabinet" class="profile-cabinet-host"><p role="status">Открываем кабинет…</p></div>');
    const host = screen.querySelector('#profile-cabinet');
    const localData = () => profile.role === 'student'
      ? localStudent(profile,catalog) : {role:'tutor',tutor:{name:profile.name},lessons:demoLessons(catalog).filter(lesson => lesson.tutor.id === profile.recordId)};
    const render = (data, requestAction, reload) => host.replaceChildren(window.Cabinet.renderAccount(data, {
      requestAction, reload, saveReport:profile.role === 'tutor' && requestAction ? async payload => {
        const {report} = await requestAction(payload);
        return {report,data:await reload().catch(() => null)};
      } : undefined,
    }));
    if (window.location.protocol === 'file:') {
      render(localData(),async payload => updateDemo(profile,catalog,localData(),payload),async () => localData());
      return;
    }
    profileRequest(profile).then(data => {
      if (data.seed) {
        render(localData(),async payload => updateDemo(profile,catalog,localData(),payload),async () => localData());
        return;
      }
      render(data,payload => profileRequest(profile,payload),() => profileRequest(profile));
    }).catch(() => {
      render(localData());
      const status = document.createElement('p');
      status.className = 'profile-cabinet-status';
      status.textContent = 'Показаны данные в этом браузере. Сервер недоступен.';
      host.prepend(status);
    });
  }

  window.VektorProfiles = {profiles, find, current, storageKey, checkpointKey, initialWorkspace, showPicker, showCabinet, accountMarkup};
})();
