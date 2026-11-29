(() => {
  const statusColors = {
    new: 'neutral',
    consultation: 'blue',
    proposal: 'amber',
    enrolled: 'green'
  };

  const avatarColors = ['sage', 'lavender', 'blue', 'sand'];
  const plural = (number, forms) => {
    const lastTwo = number % 100;
    if (lastTwo >= 11 && lastTwo <= 14) return forms[2];
    const last = number % 10;
    return last === 1 ? forms[0] : last >= 2 && last <= 4 ? forms[1] : forms[2];
  };

  const formatNumber = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 });
  const formatDate = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Moscow' });
  const term = value => String(value ?? '').toLowerCase().replaceAll('ё', 'е').trim();
  const matches = (query, ...values) => term(values.join(' ')).includes(term(query));
  const initials = name => String(name).trim().split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase()).join('');
  const contrast = color => /^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(color ?? '') ? color : '#116149';
  const safeLink = value => /^https?:\/\//i.test(value || '') ? value : '';

  const pageInfo = {
    students: ['Мои ученики', 'Карточки учеников, заявки и сохранённые треки вашего кабинета.'],
    tracks: ['Образовательные треки', 'Сохранённые планы подготовки для ваших учеников.'],
    tutors: ['База репетиторов', 'Подберите преподавателя по предмету, опыту и стоимости занятий.'],
    topics: ['Библиотека тем', 'Из этих тем собираются программы подготовки.'],
    admissions: ['Вузы и программы', 'Вступительные предметы для программ из демонстрационного каталога.']
  };

  function render(page, context) {
    const { state, catalog, icon: drawIcon, escape, persist, toast, actions } = context;
    const e = escape || (value => String(value ?? '').replace(/[&<>"']/g, char => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[char]));
    const icon = (name, size = 18) => drawIcon?.(name, size) || '';
    const field = (name, label, control, wide = '') =>
      `<label class="cv-field ${wide}"><span>${label}</span>${control.replace('data-field', `name="${name}"`)}</label>`;
    const getSubject = id => catalog.subjects.find(subject => subject.id === id);
    const getUniversity = id => catalog.universities.find(university => university.id === id);
    const getProgram = id => catalog.programs.find(program => program.id === id);
    const options = (items, selected) => items.map(item =>
      `<option value="${e(item.id)}"${item.id === selected ? ' selected' : ''}>${e(item.name)}</option>`
    ).join('');
    const subjectPill = id => {
      const subject = getSubject(id);
      return subject ? `<span class="cv-subject" style="--cv-subject:${contrast(subject.color)}">${e(subject.name)}</span>` : '';
    };
    const toolbar = ({ search, filter, sort }) => `
      <div class="cv-toolbar">
        <label class="cv-search">${icon('search', 17)}<input type="search" placeholder="${e(search)}" aria-label="${e(search)}"></label>
        <div class="cv-filters">${filter || ''}${sort || ''}</div>
      </div>`;
    const filterSelect = (label, items) => `
      <label class="cv-select cv-filter">
        ${icon('filter', 16)}
        <select aria-label="${e(label)}" data-filter><option value="">${e(label)}</option>${options(items)}</select>
      </label>`;
    const empty = (name, title, detail, button = '') =>
      `<div class="cv-empty"><span class="cv-empty-icon">${icon(name, 22)}</span><h2>${title}</h2><p>${detail}</p>${button}</div>`;
    const actionButton = (name, label, symbol, type = 'primary', data = '') =>
      `<button type="button" class="cv-button cv-button-${type}" data-action="${name}" ${data}>${symbol ? icon(symbol, 18) : ''}<span>${label}</span></button>`;
    const avatar = (name, supplied, index = 0, size = '') =>
      `<span class="cv-avatar ${size} cv-avatar-${avatarColors[index % avatarColors.length]}" aria-hidden="true">${e(supplied || initials(name))}</span>`;

    const pageRoot = document.createElement('section');
    pageRoot.className = 'collection-page';
    const [title, description] = pageInfo[page] || pageInfo.tracks;
    const primary = {
      students: actionButton('create-student', 'Добавить ученика', 'plus'),
      tracks: actionButton('create-track', 'Создать трек', 'plus'),
      tutors: actionButton('create-tutor', 'Добавить репетитора', 'plus'),
      topics: actionButton('create-topic', 'Добавить тему', 'plus')
    }[page];

    pageRoot.innerHTML = `
      <header class="cv-header"><div><h1>${title}</h1><p>${description}</p></div>${primary || ''}</header>
      <div class="cv-panel"></div>`;
    const panel = pageRoot.querySelector('.cv-panel');
    const dialogs = document.createElement('div');
    pageRoot.append(dialogs);

    function openDialog(title, body, onSubmit, submitText = 'Сохранить') {
      dialogs.innerHTML = `
        <dialog class="cv-dialog" aria-labelledby="cv-dialog-title">
          <form class="cv-dialog-form">
            <div class="cv-dialog-header"><h2 id="cv-dialog-title">${title}</h2>
              <button type="button" class="cv-icon-button" aria-label="Закрыть" data-close>${icon('x', 21)}<span class="cv-close-text">×</span></button>
            </div>
            <div class="cv-dialog-body">${body}</div>
            <p class="cv-dialog-error" role="alert" hidden></p>
            <div class="cv-dialog-footer">
              <button type="button" class="cv-button cv-button-secondary" data-close>${onSubmit ? 'Отмена' : 'Закрыть'}</button>
              ${onSubmit ? `<button type="submit" class="cv-button cv-button-primary">${submitText}</button>` : ''}
            </div>
          </form>
        </dialog>`;
      const dialog = dialogs.querySelector('dialog');
      const error = dialog.querySelector('.cv-dialog-error');
      dialog.querySelectorAll('[data-close]').forEach(button => button.addEventListener('click', () => dialog.close()));
      dialog.addEventListener('click', event => {
        if (event.target === dialog) dialog.close();
      });
      dialog.addEventListener('close', () => dialog.remove());
      dialog.querySelector('form').addEventListener('submit', event => {
        event.preventDefault();
        if (!onSubmit) return;
        const fields = new FormData(event.currentTarget);
        const message = onSubmit(Object.fromEntries(fields), fields);
        if (message) {
          error.textContent = message;
          error.hidden = false;
          return;
        }
        dialog.close();
        update();
      });
      dialog.showModal();
    }

    function studentDialog(id) {
      const existing = state.students.find(student => student.id === id);
      if (!existing) {
        openDialog('Новый ученик',field('name','Имя ученика','<input data-field required maxlength="100" autocomplete="off">') +
          field('goal','Цель · необязательно','<textarea data-field maxlength="500" rows="2"></textarea>'),data=>{
          const name = data.name.trim();
          if (!name) return 'Введите имя ученика.';
          const student = {id:crypto.randomUUID(),name,goal:data.goal.trim(),status:'new',contact:'',notes:''};
          state.students.unshift(student);
          persist();
          actions.openStudent(student.id);
        },'Добавить и собрать трек');
        return;
      }
      const student = existing;
      const programList = catalog.programs.map(program => ({
        id: program.id,
        name: `${getUniversity(program.universityId)?.short || ''} · ${program.name}`
      }));
      openDialog(existing ? 'Карточка ученика' : 'Новый ученик', `
        <div class="cv-form-grid">
          ${field('name', 'Имя ученика', `<input data-field value="${e(student.name || '')}" placeholder="Имя и фамилия" required maxlength="100">`)}
          ${field('contact', 'Контакт', `<input data-field value="${e(student.contact || '')}" placeholder="Телефон или почта" maxlength="120">`)}
          ${field('goal', 'Цель ученика', `<textarea data-field rows="3" required maxlength="500" placeholder="Например, хочу научиться работать с данными">${e(student.goal || '')}</textarea>`, 'cv-wide')}
          ${field('programId', 'Целевая программа', `<select data-field><option value="">Подобрать по цели</option>${options(programList, student.programId)}</select>`, 'cv-wide')}
          ${field('weeks', 'Недель подготовки', `<input data-field type="number" min="1" max="104" value="${e(student.weeks || catalog.defaults.weeks)}" required>`)}
          ${field('weeklyHours', 'Часов в неделю', `<input data-field type="number" min="1" max="80" step="any" value="${e(student.weeklyHours || catalog.defaults.weeklyHours)}" required>`)}
          ${field('status', 'Статус заявки', `<select data-field>${options(catalog.statuses, student.status || 'new')}</select>`, 'cv-wide')}
          ${field('learningProfile', 'Учебный профиль для репетитора', `<textarea data-field rows="2" maxlength="500" placeholder="Что даётся ученику, с чем нужна помощь и какой формат ему подходит">${e(student.learningProfile || '')}</textarea>`, 'cv-wide')}
          ${field('notes', 'Заметки менеджера', `<textarea data-field rows="2" maxlength="1000">${e(student.notes || '')}</textarea>`, 'cv-wide')}
        </div>`, data => {
        const name = data.name.trim();
        const goal = data.goal.trim();
        if (!name || !goal) return 'Укажите имя ученика и его цель.';
        const parsed = catalog.parseGoal(goal);
        const programId = data.programId || (window.GoalChat.isAdmissionsGoal(goal, catalog) ? parsed.programId : '') || '';
        const next = {
          ...student,
          id: student.id || crypto.randomUUID(),
          name,
          contact: data.contact.trim(),
          goal,
          programId,
          status: data.status,
          weeks: Number(data.weeks),
          weeklyHours: Number(data.weeklyHours),
          learningProfile: data.learningProfile.trim(),
          notes: data.notes.trim()
        };
        state.students = existing ? state.students.map(item => item.id === existing.id ? next : item) : [next, ...state.students];
        persist();
        toast(existing ? 'Карточка ученика сохранена' : 'Ученик добавлен');
      }, existing ? 'Сохранить' : 'Добавить ученика');
    }

    function topicDialog(id) {
      const existing = state.topics.find(topic => topic.id === id);
      const topic = existing || {};
      const levels = [...new Set([...catalog.levels, topic.level].filter(Boolean))].map(level => ({ id: level, name: level }));
      openDialog(existing ? 'Редактировать тему' : 'Новая тема', `
        <div class="cv-form-grid">
          ${field('name', 'Название темы', `<input data-field value="${e(topic.name || '')}" placeholder="Например, термодинамика" required maxlength="110">`, 'cv-wide')}
          ${field('subjectId', 'Предмет', `<select data-field required><option value="">Выберите предмет</option>${options(catalog.subjects, topic.subjectId || panel.querySelector('[data-filter]')?.value)}</select>`, 'cv-wide')}
          ${field('description', 'Содержание', `<textarea data-field rows="3" maxlength="500" placeholder="Что изучит ученик в этой теме?">${e(topic.description || '')}</textarea>`, 'cv-wide')}
          ${field('hours', 'Часы подготовки', `<input data-field type="number" min="0.5" max="200" step="any" value="${e(topic.hours || 4)}" required>`)}
          ${field('level', 'Сложность', `<select data-field>${options(levels, topic.level || catalog.levels[0])}</select>`)}
        </div>`, data => {
        const name = data.name.trim();
        if (!name) return 'Введите название темы.';
        if (state.topics.some(item => item.id !== topic.id && item.subjectId === data.subjectId && term(item.name) === term(name))) {
          return 'Тема с таким названием уже есть в этом предмете.';
        }
        const next = {
          ...topic,
          id: topic.id || crypto.randomUUID(),
          name,
          subjectId: data.subjectId,
          description: data.description.trim(),
          hours: Number(data.hours),
          level: data.level
        };
        state.topics = existing ? state.topics.map(item => item.id === existing.id ? next : item) : [next, ...state.topics];
        persist();
        toast(existing ? 'Тема сохранена' : 'Тема добавлена в библиотеку');
      }, existing ? 'Сохранить' : 'Добавить тему');
    }

    function createTutorDialog() {
      const choices = catalog.subjects.map(subject =>
        `<label><input name="qualifications" type="checkbox" value="${e(subject.id)}"> ${e(subject.name)}</label>`).join('');
      openDialog('Добавить репетитора', `<div class="cv-form-grid">
        ${field('name', 'Имя и фамилия', '<input data-field maxlength="100" required>', 'cv-wide')}
        ${field('experience', 'Опыт, лет', '<input data-field type="number" min="0" max="70" value="0" required>')}
        ${field('price', 'Стоимость часа, ₽', '<input data-field type="number" min="0" max="50000" value="0" required>')}
        <fieldset class="cv-wide cv-subject-options"><legend>Предметы и направления</legend>${choices}</fieldset>
        ${field('bio', 'О репетиторе', '<textarea data-field rows="3" maxlength="500"></textarea>', 'cv-wide')}
      </div>`, (data, fields) => {
        const name = data.name.trim();
        const subjectIds = [...new Set(fields.getAll('qualifications'))].filter(id => getSubject(id));
        if (!name || !subjectIds.length) return 'Укажите имя и выберите хотя бы одно направление.';
        state.tutors = [{
          id: `teacher-${crypto.randomUUID()}`, name, subjectIds, experience:Number(data.experience),
          price:Number(data.price), rating:0, bio:data.bio.trim(), available:true,
        }, ...state.tutors];
        persist();
        toast('Репетитор добавлен');
      }, 'Добавить');
    }

    function tutorDialog(id) {
      const index = state.tutors.findIndex(tutor => tutor.id === id);
      const tutor = state.tutors[index];
      if (!tutor) return;
      const draft = catalog.buildTrack({ ...state.draft, topics: [] });
      const canAssign = tutor.available !== false && tutor.subjectIds.some(subjectId => draft.subjectIds.includes(subjectId));
      openDialog('Профиль репетитора', `
        <div class="cv-profile">
          ${avatar(tutor.name, tutor.initials, index, 'cv-avatar-large')}
          <div><h3>${e(tutor.name)}</h3><div class="cv-pills">${tutor.subjectIds.map(subjectPill).join('')}</div></div>
        </div>
        <div class="cv-profile-facts">
          <span>${tutor.rating > 0 ? icon('star', 16) + formatNumber.format(tutor.rating) : 'Без оценки'}</span>
          <span>${icon('clock', 16)}${tutorExperience(tutor.experience)} опыта</span>
          <span><strong>${formatNumber.format(tutor.price)} ₽</strong> / ч</span>
        </div>
        <p class="cv-profile-bio">${e(tutor.bio)}</p>
        ${tutor.id.startsWith('tutor-') ? `<small class="cv-demo-note">Демонстрационный профиль${tutor.available === false ? ' · Нет свободных мест' : ''}</small>` : ''}
      `, canAssign ? () => { queueMicrotask(() => actions.assignTutor(id)); } : null, 'Назначить в трек');
    }

    function tutorExperience(experience) {
      if (typeof experience !== 'number') return e(experience);
      return `${experience} ${plural(experience, ['год', 'года', 'лет'])}`;
    }
    const idData = id => `data-id="${e(id)}"`;

    const handlers = {
      'create-student': () => studentDialog(),
      'edit-student': id => studentDialog(id),
      'copy-student': id => actions.copyStudentLink(id),
      'student-calendar': id => actions.openCalendar(id),
      'open-student': id => actions.openStudent(id),
      'create-track': () => actions.newTrack(),
      'open-track': id => actions.openTrack(id),
      'create-topic': () => topicDialog(),
      'create-tutor': createTutorDialog,
      'edit-topic': id => topicDialog(id),
      'profile-tutor': id => tutorDialog(id),
      'choose-program': id => {
        const program = getProgram(id);
        const university = getUniversity(program.universityId);
        actions.newTrack(`Хочу поступить в ${university.short}, программа «${program.name}» ${program.code}`);
      }
    };

    pageRoot.addEventListener('click', event => {
      const button = event.target.closest('[data-action]');
      if (button) handlers[button.dataset.action]?.(button.dataset.id);
    });
    pageRoot.addEventListener('change', event => {
      const select = event.target.closest('[data-status-id]');
      if (!select) return;
      state.students = state.students.map(student => student.id === select.dataset.statusId
        ? { ...student, status: select.value }
        : student);
      persist();
      toast('Статус заявки обновлён');
      update();
    });

    const screens = {
      students: () => toolbar({
        search: 'Поиск по имени, контакту или цели',
        filter: filterSelect('Все статусы', catalog.statuses)
      }),
      tracks: () => toolbar({ search: 'Поиск по треку, ученику или вузу' }),
      tutors: () => toolbar({
        search: 'Поиск по имени или предмету',
        filter: filterSelect('Все предметы', catalog.subjects),
        sort: `<label class="cv-select cv-filter"><select aria-label="Сортировка" data-sort>
          <option value="rating">По рейтингу</option><option value="price">По стоимости</option><option value="experience">По опыту</option>
        </select></label>`
      }),
      topics: () => toolbar({
        search: 'Поиск по теме или предмету',
        filter: filterSelect('Все предметы', catalog.subjects)
      }),
      admissions: () => toolbar({
        search: 'Поиск по вузу, программе или городу',
        filter: filterSelect('Все вузы', catalog.universities.map(university => ({ id: university.id, name: university.short })))
      })
    };
    panel.innerHTML = (screens[page]?.() || '') + '<div class="cv-results"></div>';
    const results = panel.querySelector('.cv-results');
    const searchBox = panel.querySelector('input[type="search"]');
    const filterBox = panel.querySelector('[data-filter]');
    const sortBox = panel.querySelector('[data-sort]');

    let summaryFilter = '';
    function renderStudents(query, filter) {
      const rows = state.students.map(student => {
        const track = state.tracks.find(item=>item.studentId===student.id);
        const draft = actions.archived(student.id)?.draft;
        const active = Boolean(track?.agenda && !track.launchPending);
        const sessions = track?.agenda?.sessions || [];
        const live = new Map(actions.lessons().filter(item=>item.trackId===track?.id).map(item=>[item.id,item]));
        const lessons = sessions.map(item=>live.get(item.lessonId) || item);
        const missed = lessons.filter(item=>item.status==='missed' || ['planned','scheduled'].includes(item.status) && Date.parse(item.startAt)+item.duration*60000<Date.now()).length;
        const next = lessons.filter(item=>['scheduled','planned'].includes(item.status) && Date.parse(item.startAt)>Date.now()).sort((a,b)=>a.startAt.localeCompare(b.startAt))[0];
        const opened = actions.invites().some(i=>i.role==='student' && i.trackId===track?.id && !i.revokedAt && i.openedAt);
        const stage = {interview:'Цель и условия',program:'Программа',schedule:'Расписание'};
        const hasDraft = !active || !!draft?.scheduleDirty;
        let detail = 'Черновик · ' + (stage[draft?.builderStep] || 'Цель и условия');
        let label = 'Продолжить', action = 'open-student', id = student.id;
        if (active && !hasDraft) {
          detail = 'Пройдено занятий ' + lessons.filter(item=>item.status==='completed').length + ' из ' + lessons.length;
          if (next) detail += ' · Далее ' + new Date(next.startAt).toLocaleString('ru-RU',{timeZone:'Europe/Moscow',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}) + ' МСК';
          label = 'Открыть трек';
          if (!opened && location.protocol!=='file:') {detail = 'Ожидает входа ученика';label='Скопировать ссылку';action='copy-student';id=track.id;}
          if (missed) {detail='Пропущено занятий — ' + missed;label='Открыть расписание';action='student-calendar';id=track.id;}
        }
        return {student,active,hasDraft,missed,detail,label,action,id};
      });
      const filters = [['attention','Требуют внимания',r=>r.missed>0],['draft','Черновики',r=>r.hasDraft],['active','Активные треки',r=>r.active]];
      const controls = filters.map(([key,title,test])=>'<button class="cv-button cv-button-secondary" type="button" data-summary="'+key+'" aria-pressed="'+(summaryFilter===key)+'">'+title+' · '+rows.filter(test).length+'</button>').join('');
      const visible = rows.filter(r=>(!filter || r.student.status===filter) && matches(query,r.student.name,r.student.goal,r.student.contact) &&
        filters.every(([key,,test])=>summaryFilter!==key || test(r))).sort((a,b)=>Number(b.missed>0)-Number(a.missed>0));
      return '<div class="student-summary">'+controls+'</div>'+(visible.length ? '<div class="cv-table-wrap"><table class="cv-table"><thead><tr><th>Ученик</th><th>Сводка</th><th>Действие</th></tr></thead><tbody>'+visible.map(r=>
        '<tr><td>'+actionButton('edit-student',e(r.student.name),'','text',idData(r.student.id))+'</td><td>'+e(r.detail)+'</td><td>'+actionButton(r.action,r.label,'','text',idData(r.id))+'</td></tr>').join('')+'</tbody></table></div>' : empty('users','Учеников в этом списке пока нет','Можно выбрать другой фильтр или добавить ученика.'));
    }
    panel.addEventListener('click',event=>{
      const button=event.target.closest('[data-summary]');
      if(button){summaryFilter=summaryFilter===button.dataset.summary?'':button.dataset.summary;update();}
    });
    pageRoot.refreshSummary=update;

    function renderTracks(query) {
      const tracks = state.tracks.filter(track => {
        const program = getProgram(track.programId);
        const student = state.students.find(item => item.id === track.studentId);
        return matches(query, track.name, student?.name, track.goal, program?.name, getUniversity(program?.universityId)?.short);
      });
      if (!tracks.length) return query
        ? empty('route', 'Треки не найдены', 'Попробуйте изменить поисковый запрос.')
        : empty('route', 'Пока нет сохранённых треков', 'Соберите программу подготовки и сохраните её в конструкторе.',
          actionButton('create-track', 'Создать трек', 'plus'));
      return `<div class="cv-track-list">${tracks.map(track => {
        const program = getProgram(track.programId);
        const student = state.students.find(item => item.id === track.studentId);
        const university = getUniversity(program?.universityId);
        const date = new Date(track.createdAt);
        const dateLabel = track.createdAt && !Number.isNaN(date.getTime()) ? formatDate.format(date) : '';
        const displayName = track.name || program?.name || 'Трек подготовки';
        const subtitle = [student?.name, university?.short, program?.name !== displayName && program?.name].filter(Boolean).join(' · ');
        return `
          <article class="cv-track-row">
            <span class="cv-row-icon">${icon('route', 22)}</span>
            <div class="cv-list-title"><h2>${e(displayName)}</h2><p>${e(subtitle || track.goal)}</p></div>
            <div class="cv-track-data"><span>${track.weeks} ${plural(track.weeks, ['неделя', 'недели', 'недель'])}</span>
              <span>${track.topicIds?.length ?? 0} ${plural(track.topicIds?.length ?? 0, ['тема', 'темы', 'тем'])}</span>
              ${dateLabel ? `<small>${e(dateLabel)}</small>` : ''}
            </div>
            ${actionButton('open-track', 'Открыть', '', 'secondary', idData(track.id))}
          </article>`;
      }).join('')}</div>`;
    }

    function renderTutors(query, filter, sort) {
      const tutors = state.tutors.filter(tutor => (!filter || tutor.subjectIds.includes(filter)) &&
        matches(query, tutor.name, ...tutor.subjectIds.map(id => getSubject(id)?.name)));
      const sorters = {
        price: (left, right) => left.price - right.price,
        experience: (left, right) => (parseFloat(right.experience) || 0) - (parseFloat(left.experience) || 0),
        rating: (left, right) => right.rating - left.rating
      };
      tutors.sort(sorters[sort] || sorters.rating);
      if (!tutors.length) return empty('user-round', 'Репетиторы не найдены', 'Попробуйте изменить предмет или поисковый запрос.');
      return `
        <div class="cv-tutor-grid">${tutors.map(tutor => `
          <article class="cv-tutor-card">
            <div class="cv-tutor-heading">${avatar(tutor.name, tutor.initials, state.tutors.indexOf(tutor), 'cv-avatar-large')}
              <div><h2>${e(tutor.name)}</h2><span class="cv-tutor-experience">${tutorExperience(tutor.experience)} опыта${tutor.available === false ? ' · Нет мест' : ''}</span></div>
            </div>
            <div class="cv-pills">${tutor.subjectIds.map(subjectPill).join('')}</div>
            <p>${e(tutor.bio)}</p>
            <div class="cv-tutor-facts">
              <span class="cv-rating">${tutor.rating > 0 ? icon('star', 16) + formatNumber.format(tutor.rating) : 'Без оценки'}</span>
              <span><strong>${formatNumber.format(tutor.price)} ₽</strong> / ч</span>
            </div>
            ${actionButton('profile-tutor', 'Смотреть профиль', '', 'secondary', idData(tutor.id))}
          </article>`).join('')}</div>
        <div class="cv-panel-footer">${tutors.length} ${plural(tutors.length, ['репетитор', 'репетитора', 'репетиторов'])}</div>`;
    }

    function renderTopics(query, filter) {
      const topics = state.topics.filter(topic => (!filter || topic.subjectId === filter) &&
        matches(query, topic.name, topic.description, getSubject(topic.subjectId)?.name));
      if (!topics.length) return empty('book-open', 'Темы не найдены', 'Попробуйте изменить запрос или добавьте тему в библиотеку.');
      return `
        <div class="cv-table-wrap"><table class="cv-table cv-topics-table">
          <thead><tr><th scope="col">Тема</th><th scope="col">Предмет</th><th scope="col">Сложность</th><th scope="col">Часы</th><th scope="col"><span class="cv-sr-only">Действия</span></th></tr></thead>
          <tbody>${topics.map(topic => `
            <tr>
              <td class="cv-topic-name"><strong>${e(topic.name)}</strong>${topic.description ? `<small>${e(topic.description)}</small>` : ''}</td>
              <td>${subjectPill(topic.subjectId)}</td><td>${e(topic.level)}</td><td>${formatNumber.format(topic.hours)} ч</td>
              <td><button type="button" class="cv-icon-button" data-action="edit-topic" ${idData(topic.id)} aria-label="Редактировать тему ${e(topic.name)}" title="Редактировать">${icon('pencil', 17)}<span class="cv-edit-text">Изменить</span></button></td>
            </tr>`).join('')}</tbody>
        </table></div>
        <div class="cv-panel-footer">${topics.length} ${plural(topics.length, ['тема', 'темы', 'тем'])}</div>`;
    }

    function renderAdmissions(query, filter) {
      const programs = catalog.programs.filter(program => {
        const university = getUniversity(program.universityId);
        return (!filter || program.universityId === filter) && matches(query, program.name, program.code, university.name, university.short, university.city);
      });
      if (!programs.length) return empty('graduation-cap', 'Программы не найдены', 'Попробуйте выбрать другой вуз или изменить запрос.');
      const universityIds = [...new Set(programs.map(program => program.universityId))];
      return `<div class="cv-admissions-list">${universityIds.map(id => {
        const university = getUniversity(id);
        const site = safeLink(university.url);
        return `<section class="cv-university">
          <header><span class="cv-row-icon">${icon('graduation-cap', 22)}</span>
            <div><h2>${e(university.short)}</h2><p>${e(university.name)} · ${e(university.city)}</p></div>
            ${site ? `<a href="${e(site)}" target="_blank" rel="noreferrer" class="cv-button cv-button-secondary">Приёмная комиссия</a>` : ''}
          </header>
          ${programs.filter(program => program.universityId === id).map(program => `
            <article class="cv-program">
              <div>
                <h3>${e(program.name)}</h3>
                <small>${e(program.code)}</small>
                <div class="cv-pills">${program.subjectIds.map(subjectPill).join('')}</div>
                ${program.additionalExams?.map(exam => `<p class="cv-program-exam">${e(exam.name)}</p>`).join('') || ''}
                ${program.alternateSubjectIds?.length ? `<details class="cv-program-alternatives">
                  <summary>Другие комбинации предметов</summary>
                  ${program.alternateSubjectIds.map(subjectIds => `<div class="cv-pills">${subjectIds.map(subjectPill).join('')}</div>`).join('')}
                </details>` : ''}
              </div>
              ${actionButton('choose-program', 'Собрать трек', '', 'text', idData(program.id))}
            </article>
          `).join('')}
        </section>`;
      }).join('')}</div>`;
    }

    const resultRenderers = {
      students: renderStudents,
      tracks: renderTracks,
      tutors: renderTutors,
      topics: renderTopics,
      admissions: renderAdmissions
    };

    function update() {
      const query = searchBox?.value || '';
      const filter = filterBox?.value || '';
      const sort = sortBox?.value || '';
      results.innerHTML = resultRenderers[page]?.(query, filter, sort) || '';
    }

    searchBox?.addEventListener('input', update);
    filterBox?.addEventListener('change', update);
    sortBox?.addEventListener('change', update);
    update();
    return pageRoot;
  }

  window.AppViews = { render };
})();
