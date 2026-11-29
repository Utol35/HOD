(() => {
  'use strict';

  const DAY = 86400000;
  const zone = 'Europe/Moscow';
  const calendarDate = new Intl.DateTimeFormat('en-CA', {
    timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  });
  const monthText = new Intl.DateTimeFormat('ru-RU', { timeZone: 'UTC', month: 'long', year: 'numeric' });
  const dayText = new Intl.DateTimeFormat('ru-RU', { timeZone: 'UTC', day: 'numeric', month: 'long' });
  const weekText = new Intl.DateTimeFormat('ru-RU', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' });
  const timeText = new Intl.DateTimeFormat('ru-RU', { timeZone: zone, hour: '2-digit', minute: '2-digit' });
  const days = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
  const statuses = {
    scheduled: 'Запланировано', planned: 'В плане', completed: 'Проведено', missed: 'Пропущено',
    cancelled: 'Отменено', reserve: 'Свободный резерв', 'reserve-protected': 'Защищённый резерв'
  };
  const formats = { self: 'Самостоятельно', online: 'Онлайн', offline: 'Очно' };
  const statusOf = lesson => lesson.status === 'canceled' ? 'cancelled' : lesson.report ? 'completed' : (lesson.status || 'scheduled');
  const icons = {
    next: '<path d="m9 6 6 6-6 6"/>',
    prev: '<path d="m15 6-6 6 6 6"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>'
  };
  const icon = (name, size = 17) => `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg>`;
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  const validDay = value => typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value) && Number.isFinite(Date.parse(value));
  const fromDate = value => new Date(value).toISOString().slice(0, 10);
  const capital = value => (value ? value[0].toUpperCase() + value.slice(1) : '');
  const moscowInput = value => {
    const instant = new Date(value);
    if (Number.isNaN(instant.getTime())) return '';
    const p = Object.fromEntries(calendarDate.formatToParts(instant).map(item => [item.type, item.value]));
    return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
  };
  const moscowDay = value => moscowInput(value).slice(0, 10);
  const moscowTime = value => Number.isFinite(Date.parse(value)) ? timeText.format(new Date(value)) : '';
  const toUtc = input => {
    if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(input)) return '';
    const instant = new Date(input + ':00+03:00');
    return Number.isNaN(instant.getTime()) || moscowInput(instant) !== input ? '' : instant.toISOString();
  };
  const weekStart = value => {
    const date = new Date(value);
    return date.getTime() - ((date.getUTCDay() + 6) % 7) * DAY;
  };
  const labelOf = (lesson, describe) => describe?.(lesson) || lesson.subjectName || '';
  const isUpcoming = lesson => statusOf(lesson) === 'scheduled' && Date.parse(lesson.startAt) > Date.now();
  const statusLabel = lesson => lesson.source === 'plan' && statusOf(lesson) === 'completed' ? 'Выполнено' : statuses[statusOf(lesson)];

  function reserveEntries(slots, scope = {}, occupied = new Set()) {
    if (!Array.isArray(slots)) return [];
    return slots
      .filter(slot => slot?.id && !occupied.has(slot.id) && ['available', 'protected'].includes(slot.status) &&
        Number.isFinite(Date.parse(slot.startAt)) && Number(slot.duration) > 0)
      .map(slot => ({
        ...scope,
        id: 'reserve-' + (scope.trackId || '') + '-' + slot.id,
        source: 'reserve',
        status: slot.status === 'protected' ? 'reserve-protected' : 'reserve',
        title: 'Резервное окно',
        startAt: slot.startAt,
        duration: slot.duration
      }));
  }

  function cellRange(key, mode) {
    const current = new Date(key);
    if (mode === 'week') {
      return { from: weekStart(key), count: 7, month: current.getUTCMonth() };
    }
    const month = current.getUTCMonth();
    const first = Date.UTC(current.getUTCFullYear(), month, 1);
    const next = Date.UTC(current.getUTCFullYear(), month + 1, 1);
    const from = weekStart(fromDate(first));
    return { from, count: Math.ceil((next - from) / (7 * DAY)) * 7, month };
  }

  function shiftDay(value, mode, direction) {
    const current = new Date(value);
    if (mode === 'week') return fromDate(current.getTime() + direction * 7 * DAY);
    return fromDate(Date.UTC(current.getUTCFullYear(), current.getUTCMonth() + direction, 1));
  }

  function periodTitle(from, mode, key) {
    if (mode === 'month') return capital(monthText.format(new Date(key)));
    const start = new Date(from);
    const end = new Date(from + 6 * DAY);
    const firstLabel = start.getUTCMonth() === end.getUTCMonth() ? start.getUTCDate() : dayText.format(start);
    return firstLabel + ' – ' + weekText.format(end);
  }

  function render({ lessons = [], state = {}, onSelect, onPickDay, describe, describeStatus }) {
    const root = document.createElement('div');
    root.className = 'vektor-calendar';
    const today = moscowDay(Date.now());
    state.mode = state.mode === 'month' ? 'month' : 'week';
    state.day = validDay(state.day) ? state.day : today;
    state.selected = validDay(state.selected) ? state.selected : state.day;
    const byDay = new Map();
    const byId = new Map();
    lessons.forEach(lesson => {
      const key = moscowDay(lesson.startAt);
      if (!key) return;
      const previous = byDay.get(key) || [];
      previous.push(lesson);
      byDay.set(key, previous);
      byId.set(String(lesson.id), lesson);
    });
    byDay.forEach(items => items.sort((first, second) => Date.parse(first.startAt) - Date.parse(second.startAt)));
    const row = (label, selected, action, value = '') =>
      `<button type="button" class="cal-control" data-cal-action="${action}"${value ? ` data-cal-value="${value}"` : ''}${selected === undefined ? '' : ` aria-pressed="${selected}"`}>${label}</button>`;

    function event(lesson) {
      const currentStatus = statusOf(lesson);
      const style = Object.hasOwn(statuses, currentStatus) ? currentStatus : 'scheduled';
      const subtitle = [labelOf(lesson, describe), formats[lesson.format]].filter(Boolean).join(' · ');
      const title = lesson.title || 'Занятие';
      const time = moscowTime(lesson.startAt);
      const status = describeStatus?.(lesson) || statusLabel(lesson);
      const duration = Number(lesson.duration);
      const end = Number.isFinite(duration) && duration > 0 ? moscowTime(new Date(Date.parse(lesson.startAt) + duration * 60000).toISOString()) : '';
      return `<${onSelect ? 'button type="button"' : 'div'} class="cal-event cal-event-${style} cal-event-wide"${onSelect ? ` data-cal-event="${esc(lesson.id)}"` : ''} aria-label="${esc([time, title, subtitle, status].filter(Boolean).join(' · '))}">
        <span class="cal-event-time"><time datetime="${esc(lesson.startAt)}">${esc(time)}</time>${end ? `<small>до ${esc(end)}</small>` : ''}</span>
        <span class="cal-event-name"><strong>${esc(title)}</strong>${subtitle ? `<small>${esc(subtitle)}</small>` : ''}</span>
        ${status ? `<span class="cal-event-status">${esc(status)}</span>` : ''}
      </${onSelect ? 'button' : 'div'}>`;
    }

    function paint() {
      const { from, count, month } = cellRange(state.day, state.mode);
      const displayed = Array.from({ length: count }, (_, index) => fromDate(from + index * DAY));
      const week = state.mode === 'week';
      const fullWeek = week && !state.dayFocus;
      const agendaDays = (fullWeek ? displayed : [state.selected]).filter(day => byDay.has(day));
      root.innerHTML = `<div class="cal-toolbar">
        <div class="cal-period">
          <button type="button" class="cal-control cal-icon" data-cal-action="back" aria-label="Предыдущий период">${icon('prev')}</button>
          <h3 aria-live="polite">${esc(periodTitle(from, state.mode, state.day))}</h3>
          <button type="button" class="cal-control cal-icon" data-cal-action="next" aria-label="Следующий период">${icon('next')}</button>
        </div>
        <div class="cal-options">
          ${row('Сегодня', undefined, 'today')}
          <div class="cal-segment" aria-label="Представление календаря">
            ${row('Неделя', week, 'mode', 'week')}${row('Месяц', !week, 'mode', 'month')}
          </div>
        </div>
      </div>
      <p class="cal-zone">${icon('clock', 15)}Московское время</p>
      <div class="cal-grid cal-grid-${state.mode}">
        ${days.map(day => `<div class="cal-weekday">${day}</div>`).join('')}
        ${displayed.map(key => {
          const day = new Date(key);
          const lessons = byDay.get(key) || [];
          const todayClass = key === today ? ' cal-current' : '';
          const inactive = !week && day.getUTCMonth() !== month ? ' cal-outside' : '';
          const chosen = key === state.selected && !fullWeek;
          const active = chosen ? ' cal-selected' : '';
          const dayLabel = dayText.format(day);
          const marks = Array.from(new Set(lessons.map(statusOf))).filter(status => Object.hasOwn(statuses, status));
          return `<button type="button" class="cal-day${todayClass}${inactive}${active}" data-cal-day="${key}" aria-label="${dayLabel}${lessons.length ? ' · событий: ' + lessons.length : ''}" aria-pressed="${chosen}"${key === today ? ' aria-current="date"' : ''}>
            <span class="cal-day-number">${day.getUTCDate()}</span>
            ${lessons.length ? `<span class="cal-count" aria-hidden="true">${marks.slice(0, 3).map(status => `<i class="cal-mark-${status}"></i>`).join('')}<strong>${lessons.length}</strong></span>` : ''}
          </button>`;
        }).join('')}
      </div>
      <section class="cal-agenda">
        <div class="cal-agenda-heading"><h4 tabindex="-1">${fullWeek ? 'События недели' : esc(capital(dayText.format(new Date(state.selected))))}</h4>
        ${week && !fullWeek ? row('Вся неделя', undefined, 'week') : ''}</div>
        ${agendaDays.length ? `<div class="cal-agenda-days">${agendaDays.map(key => `<div class="cal-agenda-day">
          ${fullWeek ? `<h5 class="cal-agenda-date">${esc(capital(dayText.format(new Date(key))))}</h5>` : ''}
          <ul>${byDay.get(key).map(lesson => `<li>${event(lesson)}</li>`).join('')}</ul></div>`).join('')}</div>` : '<p class="cal-empty">На выбранный период событий нет.</p>'}
      </section>`;
    }

    root.addEventListener('click', event => {
      const control = event.target.closest('[data-cal-action], [data-cal-day], [data-cal-event]');
      if (!control) return;
      const { calEvent, calDay, calAction, calValue } = control.dataset;
      if (calEvent) {
        const lesson = byId.get(calEvent);
        if (lesson) onSelect?.(lesson, control);
        return;
      }
      if (calDay) {
        state.selected = calDay;
        state.dayFocus = true;
        if (state.mode === 'month' && new Date(calDay).getUTCMonth() !== new Date(state.day).getUTCMonth()) {
          state.day = calDay;
        }
        onPickDay?.(calDay);
        paint();
        root.querySelector(`[data-cal-day="${calDay}"]`)?.focus({ preventScroll: true });
        return;
      }
      if (calAction === 'today') {
        state.day = state.selected = today;
        state.dayFocus = false;
      }
      if (calAction === 'week') state.dayFocus = false;
      if (calAction === 'mode') {
        state.mode = calValue === 'month' ? 'month' : 'week';
        state.day = state.selected;
        state.dayFocus = false;
      }
      if (calAction === 'back' || calAction === 'next') {
        state.day = shiftDay(state.day, state.mode, calAction === 'next' ? 1 : -1);
        state.selected = state.day;
        state.dayFocus = false;
      }
      paint();
      const query = calValue ? `[data-cal-action="${calAction}"][data-cal-value="${calValue}"]` : `[data-cal-action="${calAction}"]`;
      (root.querySelector(query) || root.querySelector('.cal-agenda-heading h4'))?.focus({ preventScroll: true });
    });
    paint();
    return root;
  }

  function openLesson({ lesson, details = '', onMove, loadSlots, onCancel, onReport, reportAction = 'Открыть отчёт', onOpenPlan, opener }) {
    const root = document.createElement('dialog');
    root.className = 'cal-dialog';
    root.setAttribute('aria-labelledby', 'cal-dialog-title');
    const time = moscowTime(lesson.startAt);
    const key = moscowDay(lesson.startAt);
    const date = key ? capital(weekText.format(new Date(key))) : '';
    const move = Boolean(onMove && isUpcoming(lesson));
    const status = statusLabel(lesson);
    const initial = moscowInput(lesson.startAt);
    const nextMinute = moscowInput(Date.now() + 60000);
    root.innerHTML = `<div class="cal-dialog-inner">
      <header class="cal-dialog-header"><span class="cal-dialog-icon">${icon('calendar', 20)}</span>
        <div><p>${esc(status || 'Занятие')}</p><h2 id="cal-dialog-title">${esc(lesson.title || 'Занятие')}</h2></div>
        <button type="button" class="cal-control cal-icon" aria-label="Закрыть" data-cal-dialog="close">${icon('close', 20)}</button>
      </header>
      <div class="cal-dialog-detail"><strong>${esc(date)}${time ? ' · ' + esc(time) + ' МСК' : ''}</strong>${lesson.duration ? `<span>${esc(lesson.duration)} мин</span>` : ''}${formats[lesson.format] ? `<span>${formats[lesson.format]}</span>` : ''}</div>
      ${details ? `<p class="cal-dialog-note">${esc(details)}</p>` : ''}
      <div class="cal-dialog-actions">
        ${move ? '<button type="button" class="cal-control cal-primary" data-cal-dialog="move">Перенести занятие</button>' : ''}
        ${onReport ? `<button type="button" class="cal-control" data-cal-dialog="report">${esc(reportAction)}</button>` : ''}
        ${onOpenPlan ? '<button type="button" class="cal-control" data-cal-dialog="plan">Открыть план подготовки</button>' : ''}
        ${onCancel ? '<button type="button" class="cal-control" data-cal-dialog="cancel">Отменить занятие</button>' : ''}
      </div>
      ${move ? `<form class="cal-move-form" hidden>
        <label>Новое время (МСК)<input name="startAt" type="datetime-local" required min="${esc(nextMinute)}" value="${esc(initial)}"></label>
        <div data-cal-slots aria-live="polite"></div>
        <p class="cal-error" role="alert" hidden></p>
        <div class="cal-dialog-actions">
          <button type="submit" class="cal-control cal-primary">Сохранить время</button>
          <button type="button" class="cal-control" data-cal-dialog="hide-move">Назад</button>
        </div>
      </form>` : ''}
    </div>`;
    const form = root.querySelector('form');
    const button = root.querySelector('[data-cal-dialog="move"]');
    const input = form?.querySelector('input');
    const slotHost = form?.querySelector('[data-cal-slots]');
    const error = form?.querySelector('.cal-error');
    const submit = form?.querySelector('button[type="submit"]');
    const setError = message => { error.hidden = !message; error.textContent = message || ''; };
    let busy = false;
    let availabilityVersion = 0;

    async function showSlots() {
      if (!loadSlots || !slotHost) return;
      const version = ++availabilityVersion;
      slotHost.innerHTML = '<p class="cal-slot-text">Проверяем свободное время…</p>';
      try {
        const day = (input.value || initial).slice(0, 10);
        const earliest = Math.max(Date.parse(toUtc(day + 'T00:00') || ''), Date.now() + 60000);
        const from = new Date(Number.isFinite(earliest) ? earliest : Date.now() + 60000);
        const to = new Date(from.getTime() + 7 * DAY);
        const result = await loadSlots({ id: lesson.id, from: from.toISOString(), to: to.toISOString() });
        if (version !== availabilityVersion) return;
        const slots = Array.isArray(result?.slots) ? result.slots : [];
        const visible = slots.filter(slot => Number.isFinite(Date.parse(slot.startAt)))
          .reduce((groups, slot) => {
            const key = moscowDay(slot.startAt);
            if (!groups.has(key)) groups.set(key, []);
            if (groups.get(key).length < 3) groups.get(key).push(slot);
            return groups;
          }, new Map());
        const items = [...visible.values()].flat().slice(0, 15);
        slotHost.innerHTML = items.length ? `<p class="cal-slot-text">Свободное время на ближайшие семь дней</p><div class="cal-slots">${items.map(slot => {
          const label = moscowDay(slot.startAt);
          return `<button type="button" class="cal-slot" data-cal-slot="${esc(slot.startAt)}">${esc(dayText.format(new Date(label)))} · ${esc(moscowTime(slot.startAt))}</button>`;
        }).join('')}</div>` : '<p class="cal-slot-text">На ближайшие семь дней свободного времени нет.</p>';
      } catch {
        if (version === availabilityVersion) slotHost.innerHTML = '<p class="cal-slot-text">Не удалось загрузить свободные интервалы.</p>';
      }
    }

    root.addEventListener('click', event => {
      const control = event.target.closest('[data-cal-dialog], [data-cal-slot]');
      if (!control || busy) return;
      if (control.dataset.calSlot) {
        input.value = moscowInput(control.dataset.calSlot);
        input.focus();
        setError('');
        return;
      }
      const action = control.dataset.calDialog;
      if (action === 'close') root.close();
      if (action === 'cancel' || action === 'report' || action === 'plan') {
        root.close();
        ({ cancel: onCancel, report: onReport, plan: onOpenPlan })[action]?.(lesson);
      }
      if (action === 'move') {
        form.hidden = false;
        button.hidden = true;
        input.focus();
        void showSlots();
      }
      if (action === 'hide-move') {
        form.hidden = true;
        button.hidden = false;
        button.focus();
      }
    });
    input?.addEventListener('change', () => {
      setError('');
      void showSlots();
    });

    form?.addEventListener('submit', async event => {
      event.preventDefault();
      if (busy) return;
      const startAt = toUtc(input.value);
      if (!startAt || Date.parse(startAt) < Date.now()) {
        setError('Выберите время в будущем.');
        return;
      }
      if (input.value === initial) {
        setError('Укажите новое время занятия.');
        return;
      }
      busy = true;
      submit.disabled = true;
      root.setAttribute('aria-busy', 'true');
      setError('');
      try {
        await onMove({ id: lesson.id, startAt, expectedStartAt: lesson.startAt });
        root.close();
      } catch (reason) {
        setError(reason.publicMessage || reason.message || 'Не удалось перенести занятие.');
        void showSlots();
      } finally {
        busy = false;
        submit.disabled = false;
        root.removeAttribute('aria-busy');
      }
    });
    root.addEventListener('cancel', event => { if (busy) event.preventDefault(); });
    root.addEventListener('close', () => {
      availabilityVersion += 1;
      root.remove();
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    });
    document.body.append(root);
    root.showModal();
    return root;
  }

  window.VektorCalendar = { render, openLesson, moscowInput, moscowDay, toUtc, isUpcoming, reserveEntries };
})();
