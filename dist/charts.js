(function () {
  'use strict'

  let nextChartId = 0
  const formatNumber = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 })
  const dateFormat = new Intl.DateTimeFormat('sv-SE', {timeZone:'Europe/Moscow'})
  const weekDateFormat = new Intl.DateTimeFormat('ru-RU', {day:'numeric',month:'short',timeZone:'UTC'})
  const series = [['done','Выполнено'],['plan','Запланировано'],['missed','Пропущено'],['reserve','Свободный резерв']]

  function number(value) {
    return formatNumber.format(Number(value) || 0)
  }

  function plural(value, forms) {
    const lastTwo = value % 100
    const last = value % 10
    if (lastTwo >= 11 && lastTwo <= 14) return forms[2]
    if (last === 1) return forms[0]
    if (last >= 2 && last <= 4) return forms[1]
    return forms[2]
  }

  function color(value) {
    return /^#[a-f0-9]{3,8}$/i.test(value) ? value : '#87a59b'
  }

  function tickSize(maximum) {
    const raw = maximum / 4
    const base = Math.pow(10, Math.floor(Math.log10(raw)))
    const rounded = [1, 2, 2.5, 3, 4, 5, 6, 8, 10].find((step) => base * step >= raw)
    return Math.max(1, rounded * base)
  }

  function iconOf(icon, name, size) {
    return typeof icon === 'function' ? icon(name, size) || '' : ''
  }

  function weeklyTotals(track, agenda) {
    const weeks = (track.weekly || []).map(week => ({week:week.week,plan:Number(week.hours) || 0,done:0,missed:0,reserve:0}))
    const start = Date.parse(agenda?.availability?.startDate + 'T00:00:00Z')
    if (!Number.isFinite(start) || !weeks.length) return weeks
    const outlying = new Map()
    const weekMs = 7 * 86400000

    function accumulate(item, field) {
      const date = item.date || (Number.isFinite(Date.parse(item.startAt)) ? dateFormat.format(new Date(item.startAt)) : '')
      const index = Math.floor((Date.parse(date + 'T00:00:00Z') - start) / weekMs)
      if (!Number.isFinite(index)) return
      if (!weeks[index] && !outlying.has(index)) {
        const label = weekDateFormat.format(new Date(start + index * weekMs))
        outlying.set(index,{week:label,label:'Неделя с ' + label,plan:0,done:0,missed:0,reserve:0})
      }
      const week = weeks[index] || outlying.get(index)
      week[field] += (Number(item.duration) || 0) / 60
    }

    const useCalendar = !agenda.loadPlanId || agenda.loadPlanId === track.loadPlan?.id
    if (useCalendar) for (const week of weeks) week.plan = 0
    for (const session of agenda.sessions || []) {
      if (session.status === 'completed') accumulate(session,'done')
      else if (session.status === 'missed') accumulate(session,'missed')
      else if (useCalendar && ['planned','scheduled','booked'].includes(session.status)) accumulate(session,'plan')
    }
    if (!useCalendar) {
      for (const week of weeks) week.plan = Math.max(0, week.plan - week.done - week.missed)
    }
    const now = Date.now()
    for (const slot of agenda.reserveSlots || []) {
      if (slot.status === 'available' && !(Date.parse(slot.startAt) < now)) accumulate(slot,'reserve')
    }
    const outside = [...outlying.entries()].sort(([left],[right]) => left - right)
    return [...outside.filter(([index]) => index < 0).map(([,row]) => row),...weeks,...outside.filter(([index]) => index >= weeks.length).map(([,row]) => row)]
  }

  const weekHours = week => series.reduce((total,[field]) => total + week[field],0)
  const weekTitle = week => week.label || 'Неделя ' + week.week
  const restWeek = (track,week) => track.loadPlan?.id === 'taper' && track.weeks > 1 && week.week === track.weeks

  function weekDetails(week) {
    return series.filter(([field]) => week[field] > 0).map(([field,label]) => [field,label,number(week[field]) + ' ч'])
  }

  function weeklyMarkup(track, weeks, escape) {
    if (!weeks.length || !track.totalHours) {
      return '<div class="tc-empty">Добавьте темы, чтобы увидеть учебную нагрузку.</div>'
    }

    const target = Number(track.weeklyHours) || 0
    const step = tickSize(Math.max(4, target, ...weeks.map(weekHours)))
    const total = step * 4
    const ticks = Array.from({ length: 5 }, (_, index) => number(total - index * step))
    const legend = series.map(([field,label]) => (
      '<span class="tc-key"><i class="tc-series-' + field + '" aria-hidden="true"></i>' + label + '</span>'
    )).join('') + (target > 0 ? '<span class="tc-target-key"><i></i>Ориентир ' + number(target) + ' ч/нед.</span>' : '')
    const bars = weeks.map((week, index) => {
      const rest = restWeek(track,week)
      const stackHours = weekHours(week)
      const parts = series.filter(([field]) => week[field] > 0)
      const breakdown = weekDetails(week).map(([,label,hours]) => label + ' ' + hours).join(', ')
      const ariaLabel = weekTitle(week) + ', ' + (rest ? 'отдых, ' : '') + (breakdown || '0 ч')
      return '<div class="tc-column"><button type="button" class="tc-column-button" tabindex="' + (index === 0 ? '0' : '-1') + '" data-week-index="' + index +
        '"' + (rest ? ' data-rest-week' : '') + ' aria-label="' + escape(ariaLabel) + '"><span aria-hidden="true" class="tc-bar" style="--bar-height:' +
        stackHours / total * 100 + '%">' + parts.map(([field]) => '<i class="tc-segment tc-series-' + field + '" style="--segment-share:' +
          week[field] / stackHours * 100 + '%"></i>').join('') + '</span></button><span class="tc-week-label" aria-hidden="true">' +
        escape(week.week) + '</span></div>'
    }).join('')
    const details = '<details class="tc-week-details"><summary>Данные по неделям</summary><dl>' +
      weeks.map(week => '<div><dt>' + escape(weekTitle(week)) + '</dt><dd>' +
        (weekDetails(week).map(([,label,hours]) => label + ' ' + hours).join(' · ') || (restWeek(track,week) ? 'Отдых перед экзаменом' : 'Без занятий')) +
        '</dd></div>').join('') + '</dl></details>'

    return '<div class="tc-plot-caption">Часы</div><div class="tc-figure"><div class="tc-y-ticks" aria-hidden="true">' +
      ticks.map((tick) => '<span>' + tick + '</span>').join('') +
      '</div><div class="tc-plot-scroll"><div class="tc-plot" style="--weeks:' + weeks.length +
      '"><div class="tc-grid" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div><div class="tc-columns">' + bars +
      '</div>' + (target > 0 ? '<div class="tc-target-line" aria-hidden="true" style="--target:' + (1 - target / total) + '"></div>' : '') +
      '</div></div></div><div class="tc-plot-footer"><div class="tc-legend">' + legend +
      '</div><span class="tc-x-title">Недели</span></div><div class="tc-tooltip" role="tooltip" hidden></div>' + details
  }

  function distributionMarkup(track, escape) {
    const hours = Number(track.totalHours) || 0
    if (!hours) {
      return '<div class="tc-empty">Добавьте темы, чтобы увидеть распределение часов.</div>'
    }

    let previous = 0
    const segments = track.subjects.filter((subject) => subject.hours > 0).map((subject) => {
      const start = previous
      previous += subject.hours / hours * 100
      return color(subject.color) + ' ' + start + '% ' + previous + '%'
    })
    const rows = track.subjects.map((subject) => {
      const percent = subject.hours / hours * 100
      const label = subject.topicCount + ' ' + plural(subject.topicCount, ['тема', 'темы', 'тем'])
      return '<li class="tc-breakdown-row"><div class="tc-breakdown-main"><span class="tc-key"><i style="--subject-color:' +
        color(subject.color) + '"></i>' + escape(subject.name) + '</span><span>' + escape(label) +
        '</span></div><span class="tc-breakdown-hours">' + number(subject.hours) +
        ' ч</span><span class="tc-breakdown-percent">' + number(percent) + '%</span></li>'
    }).join('')

    return '<div class="tc-distribution"><div class="tc-donut" aria-hidden="true" style="--distribution:conic-gradient(' +
      segments.join(',') + ')"><div class="tc-donut-center"><strong>' + number(hours) +
      '</strong><span>всего часов</span></div></div><ul class="tc-breakdown" aria-label="Учебная нагрузка по предметам">' +
      rows + '</ul></div>'
  }

  function topicsMarkup(track, opts, chartId, isChecked) {
    const { escape, icon, onEditTopics, onTopicRemove, reportedTopics } = opts
    const subjectRows = (track.subjects || []).map((subject, index) => {
      const topics = subject.topics || []
      const completed = topics.filter((topic) => isChecked(topic.id)).length
      const count = topics.length
      const topicRows = topics.map((topic) => {
        const id = escape(topic.id)
        const checked = isChecked(topic.id) ? ' checked' : ''
        const reported = reportedTopics?.has(topic.id)
        const remove = onTopicRemove ?
          '<button type="button" class="tc-icon-button" data-topic-remove="' + id + '" aria-label="Убрать тему «' +
            escape(topic.name) + '»" title="Убрать из трека">' + iconOf(icon, 'x', 16) + '</button>' : ''
        return '<li class="tc-lesson"><label><input type="checkbox" data-topic-check="' + id + '"' + checked + (reported ? ' disabled' : '') +
          '><span><strong>' + escape(topic.name) + '</strong>' +
          (topic.description ? '<small>' + escape(topic.description) + '</small>' : '') +
          (reported ? '<small class="tc-report-credit">Отмечено репетитором</small>' : '') +
          '</span></label><span class="tc-lesson-meta">' + number(topic.hours) + ' ч</span>' + remove + '</li>'
      }).join('')
      const progress = count ? Math.round(completed / count * 100) : 0
      return '<div class="tc-subject" style="--subject-color:' + color(subject.color) +
        '"><button type="button" class="tc-subject-toggle" aria-expanded="false" aria-controls="' + chartId +
        '-subject-' + index + '"><span aria-hidden="true" class="tc-subject-icon">' + iconOf(icon, 'book-open', 17) +
        '</span><span class="tc-subject-title"><strong>' + escape(subject.name) + '</strong><small>' +
        count + ' ' + plural(count, ['тема', 'темы', 'тем']) + ' · ' + number(subject.hours) +
        ' ч</small></span><span class="tc-subject-progress"><span class="tc-progress-details">' + completed + ' из ' + count +
        '</span><span class="tc-progress-track" aria-hidden="true"><i style="--progress:' + progress +
        '%"></i></span></span><span class="tc-subject-chevron" aria-hidden="true">' + iconOf(icon, 'chevron-down', 16) +
        '</span></button><ul id="' + chartId + '-subject-' + index + '" class="tc-lessons" hidden>' +
        (topicRows || '<li class="tc-lesson-empty">Темы по этому предмету пока не добавлены.</li>') + '</ul></div>'
    }).join('')

    return '<section class="tc-card tc-topics-card" aria-labelledby="' + chartId + '-topics-title">' +
      '<header class="tc-card-head"><div><h2 id="' + chartId + '-topics-title">Темы программы</h2><p>Содержание трека и прогресс ученика</p></div>' +
      (onEditTopics ? '<button type="button" class="tc-edit-button" data-edit-topics>' +
      iconOf(icon, 'sliders-horizontal', 16) + 'Настроить темы</button>' : '') + '</header>' +
      '<div class="tc-topic-list">' + (subjectRows || '<p class="tc-empty">Выберите предметы, чтобы добавить темы.</p>') + '</div></section>'
  }

  function weekInteractions(root, weeks, escape) {
    const buttons = Array.from(root.querySelectorAll('[data-week-index]'))
    const tooltip = root.querySelector('.tc-tooltip')
    if (!tooltip) return

    const panel = tooltip.parentElement
    let pinned = null

    function show(button) {
      const week = weeks[Number(button.dataset.weekIndex)]
      const amounts = weekDetails(week).map(([field,label,hours]) => '<span class="tc-tooltip-detail"><span><i class="tc-series-' + field +
        '"></i>' + label + '</span><b>' + hours + '</b></span>').join('')
      tooltip.innerHTML = '<strong>' + escape(weekTitle(week)) + '</strong>' +
        (button.hasAttribute('data-rest-week') ? '<span class="tc-tooltip-detail">Отдых перед экзаменом</span>' : '') +
        (amounts || '<span class="tc-tooltip-detail">Без занятий и резерва</span>')
      tooltip.hidden = false

      const panelRect = panel.getBoundingClientRect()
      const buttonRect = button.getBoundingClientRect()
      const barTop = button.querySelector('.tc-bar').getBoundingClientRect().top
      const width = tooltip.offsetWidth
      const centered = buttonRect.left - panelRect.left + buttonRect.width / 2 - width / 2
      tooltip.style.left = Math.max(0, Math.min(centered, panel.clientWidth - width)) + 'px'
      tooltip.style.top = Math.max(-4, barTop - panelRect.top - tooltip.offsetHeight - 8) + 'px'
      buttons.forEach((item) => item.classList.toggle('tc-column-active', item === button))
    }

    function hide() {
      tooltip.hidden = true
      buttons.forEach((button) => button.classList.remove('tc-column-active'))
    }

    buttons.forEach((button, index) => {
      button.addEventListener('mouseenter', () => show(button))
      button.addEventListener('mouseleave', () => {
        if (pinned) show(pinned)
        else if (document.activeElement !== button) hide()
      })
      button.addEventListener('focus', () => {
        buttons.forEach(item => { item.tabIndex = item === button ? 0 : -1 })
        show(button)
      })
      button.addEventListener('blur', () => {
        if (pinned) show(pinned)
        else hide()
      })
      button.addEventListener('click', () => {
        if (pinned === button) {
          pinned = null
          hide()
        } else {
          pinned = button
          show(button)
        }
      })
      button.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') {
          pinned = null
          hide()
        } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
          event.preventDefault()
          const direction = event.key === 'ArrowLeft' ? -1 : 1
          buttons[(index + direction + buttons.length) % buttons.length].focus()
        }
      })
    })
    root.querySelector('.tc-plot-scroll').addEventListener('scroll', () => {
      pinned = null
      hide()
    }, { passive: true })
  }

  function renderOccupancy(plan, days, sessionsByDay, reserveByDay, escape) {
    const topicById = new Map((plan.inputs?.topics || []).map(topic => [topic.id, topic.name]))
    const hues = [264, 202, 166, 323, 233, 146, 348, 188, 290, 219, 172, 308]
    const lightness = [51, 43, 60]
    const colors = new Map()
    const dayFormat = new Intl.DateTimeFormat('ru-RU', {weekday:'short',day:'numeric',month:'short',timeZone:'UTC'})
    const timeFormat = new Intl.DateTimeFormat('ru-RU', {hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'Europe/Moscow'})
    const statuses = new Set(['planned','scheduled','booked','completed'])

    function topicColor(key) {
      if (!colors.has(key)) {
        const index = colors.size
        const hue = hues[index % hues.length]
        const shade = lightness[Math.floor(index / hues.length) % lightness.length]
        colors.set(key, 'hsl(' + hue + ' 54% ' + shade + '%)')
      }
      return colors.get(key)
    }

    function lessonParts(lesson, duration) {
      const ids = lesson.topicIds || []
      const known = ids.filter(id => topicById.has(id))
      const label = lesson.title || 'Занятие'
      if (known.length < 2 || known.length !== ids.length ||
          !known.every(id => Number(lesson.topicMinutes?.[id]) > 0)) {
        return [{key:ids[0] || label, title:known.length === 1 ? topicById.get(known[0]) : label, minutes:duration}]
      }
      let remaining = duration
      return known.flatMap((id, index) => {
        const amount = index === known.length - 1 ? remaining : Math.min(remaining,Number(lesson.topicMinutes[id]))
        remaining -= amount
        return amount ? [{key:id,title:topicById.get(id),minutes:amount}] : []
      })
    }

    for (const id of topicById.keys()) topicColor(id)
    for (const lesson of plan.sessions || []) {
      if (statuses.has(lesson.status)) {
        for (const part of lessonParts(lesson,Number(lesson.duration) || 0)) topicColor(part.key)
      }
    }

    const rows = days.map(date => {
      const lessons = (sessionsByDay.get(date) || []).filter(lesson => statuses.has(lesson.status))
      const reserves = (reserveByDay.get(date) || []).filter(slot => slot.status === 'available')
      const items = [...lessons.map(lesson => ({lesson,reserve:false})),...reserves.map(lesson => ({lesson,reserve:true}))]
        .sort((a,b) => Date.parse(a.lesson.startAt) - Date.parse(b.lesson.startAt))
      const dateLabel = dayFormat.format(new Date(date + 'T00:00:00Z'))
      const segments = items.flatMap(({lesson,reserve}) => {
        const start = Date.parse(lesson.startAt)
        const duration = Number(lesson.duration)
        if (!Number.isFinite(start) || !Number.isFinite(duration) || duration <= 0) return []
        const when = dateLabel + ', ' + timeFormat.format(start) + '–' + timeFormat.format(start + duration * 60000) + ' МСК'
        const parts = reserve ? [{title:'Резерв',minutes:duration}] : lessonParts(lesson,duration)
        return parts.map(part => ({...part,when,reserve}))
      })
      return {dateLabel,segments,total:segments.reduce((sum,part) => sum + part.minutes,0)}
    })
    if (!rows.some(row => row.total)) return null

    const scale = tickSize(Math.max(...rows.map(row => row.total)) / 60) * 4
    const root = document.createElement('section')
    const titleId = 'time-occupancy-' + ++nextChartId
    root.className = 'tc-occupancy'
    root.setAttribute('aria-labelledby', titleId)
    root.innerHTML = '<header><h3 id="' + titleId + '">Занятость по дням</h3>' +
      '<span class="tc-occupancy-key"><i aria-hidden="true"></i>Резерв</span></header>' +
      '<div class="tc-occupancy-figure"><div class="tc-occupancy-ticks" aria-hidden="true">' +
      [1,.75,.5,.25,0].map(fraction => '<span>' + number(scale * fraction) + ' ч</span>').join('') +
      '</div><div class="tc-occupancy-columns">' + rows.map(row =>
        '<div class="tc-occupancy-day"><div class="tc-occupancy-plot"><div class="tc-occupancy-bar">' +
        row.segments.map(part => '<button type="button" class="tc-occupancy-segment' + (part.reserve ? ' is-reserve' : '') +
          '" tabindex="-1" style="--part-height:' + (part.minutes / 60 / scale * 100) + '%;' +
          (part.reserve ? '' : '--part-color:' + topicColor(part.key)) + '" data-topic="' + escape(part.title) +
          '" data-when="' + escape(part.when) + '" aria-label="' + escape(part.title + ', ' + part.when) + '"></button>').join('') +
        '</div></div><span class="tc-occupancy-day-label">' + escape(row.dateLabel) + '</span></div>').join('') +
      '</div></div><div class="tc-occupancy-tooltip" role="tooltip" hidden><strong></strong><span></span></div>'

    const tooltip = root.querySelector('.tc-occupancy-tooltip')
    const buttons = [...root.querySelectorAll('.tc-occupancy-segment')]
    buttons[0].tabIndex = 0
    function reveal(button) {
      tooltip.querySelector('strong').textContent = button.dataset.topic
      tooltip.querySelector('span').textContent = button.dataset.when
      tooltip.hidden = false
      const panel = root.getBoundingClientRect()
      const segment = button.getBoundingClientRect()
      tooltip.style.left = Math.max(0,Math.min(segment.left - panel.left + (segment.width - tooltip.offsetWidth) / 2,
        root.clientWidth - tooltip.offsetWidth)) + 'px'
      tooltip.style.top = Math.max(28,segment.top - panel.top - tooltip.offsetHeight - 6) + 'px'
    }
    const hide = () => { tooltip.hidden = true }
    buttons.forEach((button,index) => {
      button.addEventListener('mouseenter', () => reveal(button))
      button.addEventListener('mouseleave', () => {
        if (document.activeElement !== button) hide()
      })
      button.addEventListener('focus', () => {
        buttons.forEach(item => { item.tabIndex = item === button ? 0 : -1 })
        reveal(button)
      })
      button.addEventListener('blur', hide)
      button.addEventListener('click', () => reveal(button))
      button.addEventListener('keydown', event => {
        if (event.key === 'Escape') hide()
        if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)) {
          event.preventDefault()
          const direction = ['ArrowLeft','ArrowUp'].includes(event.key) ? -1 : 1
          buttons[(index + direction + buttons.length) % buttons.length].focus()
        }
      })
    })
    return root
  }

  function render(track, options) {
    const opts = { checkedTopics: [], ...options }
    const { icon, escape, checkedTopics, onTopicToggle, onTopicRemove, onEditTopics, onModeChange, onChooseLoadPlan } = opts
    const chartId = 'track-chart-' + ++nextChartId
    const isChecked = (id) => {
      if (checkedTopics?.has) return checkedTopics.has(id)
      if (Array.isArray(checkedTopics)) return checkedTopics.includes(id)
      return Boolean(checkedTopics?.[id])
    }
    const mode = opts.chartMode === 'distribution' ? 'distribution' : 'weekly'
    const weeks = weeklyTotals(track, opts.agenda)
    const root = document.createElement('div')
    root.className = 'tc-stack'
    root.innerHTML = '<section class="tc-card tc-chart-card" aria-labelledby="' + chartId +
      '-title"><header class="tc-card-head"><div><h2 id="' + chartId +
      '-title">График нагрузки</h2></div><div class="tc-tabs" role="tablist" aria-label="Вид графика">' +
      '<button id="' + chartId + '-weekly-tab" type="button" role="tab" aria-controls="' + chartId +
      '-weekly" data-chart-mode="weekly">' + iconOf(icon, 'chart-no-axes-column', 15) + 'По неделям</button>' +
      '<button id="' + chartId + '-distribution-tab" type="button" role="tab" aria-controls="' + chartId +
      '-distribution" data-chart-mode="distribution">' + iconOf(icon, 'pie-chart', 15) + 'Распределение</button></div></header>' +
      (onChooseLoadPlan ? '<div class="tc-plan-strip"><div><strong>' + escape(track.loadPlan.name) + '</strong>' +
        (track.totalHours ? '<span> · Пик ' + number(track.peakWeeklyHours) + ' ч/нед.</span>' : '') +
        '</div><button type="button" class="tc-edit-button" data-choose-load-plan>' + iconOf(icon, 'chart-no-axes-column', 16) +
        'План нагрузки' + iconOf(icon, 'chevron-down', 14) + '</button></div>' : '') +
      '<div id="' + chartId + '-weekly" class="tc-panel" role="tabpanel" aria-labelledby="' + chartId + '-weekly-tab" data-chart-panel="weekly">' +
      (opts.agenda?.loadPlanId && opts.agenda.loadPlanId !== track.loadPlan?.id
        ? '<p class="tc-replan-note">Новый график нагрузки выбран. Перепланируйте занятия, чтобы применить его к календарю.</p>' : '') +
      weeklyMarkup(track, weeks, escape) + '</div><div id="' + chartId + '-distribution" class="tc-panel" role="tabpanel" tabindex="0" aria-labelledby="' +
      chartId + '-distribution-tab" data-chart-panel="distribution">' + distributionMarkup(track, escape) + '</div></section>' +
      topicsMarkup(track, opts, chartId, isChecked)

    const tabs = Array.from(root.querySelectorAll('[data-chart-mode]'))
    const panels = root.querySelectorAll('[data-chart-panel]')
    function selectMode(selected, doNotify) {
      tabs.forEach((tab) => {
        const active = tab.dataset.chartMode === selected
        tab.setAttribute('aria-selected', String(active))
        tab.tabIndex = active ? 0 : -1
      })
      panels.forEach((panel) => { panel.hidden = panel.dataset.chartPanel !== selected })
      if (doNotify && onModeChange) onModeChange(selected)
    }
    selectMode(mode, false)
    tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => selectMode(tab.dataset.chartMode, true))
      tab.addEventListener('keydown', (event) => {
        const targetIndex = ['ArrowLeft', 'ArrowRight'].includes(event.key) ? 1 - index : ['Home', 'End'].indexOf(event.key)
        if (targetIndex < 0) return
        event.preventDefault()
        const target = tabs[targetIndex]
        selectMode(target.dataset.chartMode, true)
        target.focus()
      })
    })

    weekInteractions(root, weeks, escape)

    root.querySelectorAll('.tc-subject-toggle').forEach((button) => {
      button.addEventListener('click', () => {
        const shouldOpen = button.getAttribute('aria-expanded') === 'false'
        button.setAttribute('aria-expanded', String(shouldOpen))
        button.nextElementSibling.hidden = !shouldOpen
      })
    })

    root.querySelectorAll('[data-topic-check]').forEach((checkbox) => {
      checkbox.addEventListener('change', () => {
        const subject = checkbox.closest('.tc-subject')
        const all = Array.from(subject.querySelectorAll('[data-topic-check]'))
        const complete = all.filter((item) => item.checked).length
        subject.querySelector('.tc-progress-details').textContent = complete + ' из ' + all.length
        subject.querySelector('.tc-progress-track i').style.setProperty('--progress', (complete / all.length * 100) + '%')
        if (onTopicToggle) onTopicToggle(checkbox.dataset.topicCheck, checkbox.checked)
      })
    })
    root.querySelectorAll('[data-topic-remove]').forEach((button) => {
      button.addEventListener('click', () => onTopicRemove(button.dataset.topicRemove))
    })
    if (onEditTopics) root.querySelector('[data-edit-topics]').addEventListener('click', onEditTopics)
    if (onChooseLoadPlan) root.querySelector('[data-choose-load-plan]').addEventListener('click', onChooseLoadPlan)
    return root
  }

  window.TrackCharts = { render, renderOccupancy }
})()
