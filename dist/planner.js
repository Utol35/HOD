(() => {
  'use strict';

  const TIMEZONE = 'Europe/Moscow';
  const DAY_MS = 24 * 60 * 60 * 1000;
  const MINIMUM_MINUTES = 15;
  const MAXIMUM_SESSIONS = 520;
  const moscowParts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  });
  const shortDate = new Intl.DateTimeFormat('ru-RU', {timeZone: TIMEZONE, day: 'numeric', month: 'short'});
  const fullDate = new Intl.DateTimeFormat('ru-RU', {timeZone: TIMEZONE, day: 'numeric', month: 'long'});
  const formatLabels = {self: 'Самостоятельно', online: 'Онлайн с преподавателем', offline: 'Очно с преподавателем'};
  const statusLabels = {planned: 'Запланировано', completed: 'Выполнено', missed: 'Пропущено'};
  const weekDays = ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
  const fullWeekDays = ['понедельник','вторник','среда','четверг','пятница','суббота','воскресенье'];
  const defaultEscape = value => String(value ?? '').replace(/[&<>"']/g, character =>
    ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[character]);

  function safeNumber(value, fallback, minimum, maximum) {
    const number = Number(value);
    return Number.isFinite(number) && number > 0 ? Math.min(maximum, Math.max(minimum, number)) : fallback;
  }

  function dateParts(value) {
    const parts = moscowParts.formatToParts(new Date(value));
    return Object.fromEntries(parts.filter(part => part.type !== 'literal').map(part => [part.type, part.value]));
  }

  function moscowDate(value = new Date()) {
    const {year, month, day} = dateParts(value);
    return year + '-' + month + '-' + day;
  }

  function localTime(value) {
    const {hour, minute} = dateParts(value);
    return hour + ':' + minute;
  }

  function validDate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const timestamp = Date.parse(value + 'T00:00:00Z');
    return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0,10) === value;
  }

  function addDays(date, days) {
    return new Date(Date.parse(date + 'T00:00:00Z') + DAY_MS * days).toISOString().slice(0,10);
  }

  function weekday(date) {
    return new Date(date + 'T00:00:00Z').getUTCDay() || 7;
  }

  function dateDifference(first, last) {
    return Math.round((Date.parse(last + 'T00:00:00Z') - Date.parse(first + 'T00:00:00Z')) / DAY_MS);
  }

  function minutes(time) {
    if (typeof time !== 'string' || !/^\d{1,2}:\d{2}$/.test(time)) return null;
    const [hour, minute] = time.split(':').map(Number);
    if (hour === 24 && minute === 0) return 1440;
    return hour >= 0 && hour < 24 && minute >= 0 && minute < 60 ? hour * 60 + minute : null;
  }

  function timeString(value) {
    return String(Math.floor(value / 60)).padStart(2,'0') + ':' + String(value % 60).padStart(2,'0');
  }

  function startTimestamp(date, minute) {
    return Date.parse(date + 'T00:00:00+03:00') + minute * 60000;
  }

  function normalizeDays(days) {
    return [...new Set((Array.isArray(days) ? days : []).map(Number).filter(day => Number.isInteger(day) && day >= 1 && day <= 7))]
      .sort((first, last) => first - last);
  }

  function normalizeAvailability(value, today = moscowDate()) {
    const availability = value || {};
    const date = validDate(availability.startDate) ? availability.startDate : today;
    const duration = Math.round(safeNumber(availability.duration, 60, MINIMUM_MINUTES, 240));
    const inputStart = minutes(availability.startTime);
    const start = inputStart === null || inputStart >= 1440 ? 18 * 60 : inputStart;
    const suppliedDays = normalizeDays(availability.days);
    const maxSessionsPerWeek = safeNumber(availability.maxSessionsPerWeek,null,1,40);
    const maxSessionsPerDay = safeNumber(availability.maxSessionsPerDay,null,1,40);
    const suppliedWindows = Array.isArray(availability.windows) ? availability.windows : [];
    const rawReserves = Array.isArray(availability.reserveWindows) ? availability.reserveWindows : [];
    const windows = [...suppliedWindows,...rawReserves.map(window => ({...window,kind:'reserve'}))].flatMap(window => {
      const days = normalizeDays(window?.days || (window?.day ? [window.day] : []));
      const min = minutes(window?.startTime);
      const max = minutes(window?.endTime);
      return days.length && min !== null && max !== null && max > min
        ? [{days, startTime:timeString(min), endTime:timeString(max),kind:window.kind === 'reserve' ? 'reserve' : 'required'}] : [];
    });
    const unique = [...new Map(windows.map(window => [[window.kind,window.days.join(','),window.startTime,window.endTime].join('|'),window])).values()];
    const explicit = Array.isArray(availability.windows) || Array.isArray(availability.reserveWindows);
    const days = unique.length ? normalizeDays(unique.flatMap(window => window.days)) : suppliedDays.length ? suppliedDays : [1,3,5];
    const schedule = explicit ? unique : [{days,startTime:timeString(start),endTime:timeString(Math.min(start + duration,1440)),kind:'required'}];
    return {
      startDate: date, days, startTime: timeString(schedule.length ? minutes(schedule[0].startTime) : start),
      duration, timezone:TIMEZONE, format: Object.hasOwn(formatLabels,availability.format) ? availability.format : 'self',
      endDate:validDate(availability.endDate) ? availability.endDate : null,
      maxSessionsPerWeek:maxSessionsPerWeek ? Math.round(maxSessionsPerWeek) : null,
      maxSessionsPerDay:maxSessionsPerDay ? Math.round(maxSessionsPerDay) : null,
      dayLimitConfirmed:availability.dayLimitConfirmed === true,
      fixedDuration:availability.fixedDuration === true,
      busyDays:normalizeDays(availability.busyDays),
      restDays:normalizeDays(availability.restDays),
      restBeforeDays:Number.isInteger(availability.restBeforeDays) ? Math.min(30,Math.max(0,availability.restBeforeDays)) : null,
      reserveCount:Number.isInteger(availability.reserveCount) ? Math.min(40,Math.max(0,availability.reserveCount)) : null,
      excludedDates:[...new Set((Array.isArray(availability.excludedDates) ? availability.excludedDates : []).filter(validDate))].slice(0,365),
      protectedRestDates:[...new Set((Array.isArray(availability.protectedRestDates) ? availability.protectedRestDates : []).filter(validDate))].slice(0,365),
      windows:schedule,
      reserveWindows:schedule.filter(window => window.kind === 'reserve'),
    };
  }

  function toInterval(session) {
    if (!session || ['cancelled','canceled','missed','reserve','protected'].includes(session.status)) return null;
    const start = Date.parse(session.startAt);
    const duration = Number(session.duration ?? session.durationMinutes);
    const explicitEnd = Date.parse(session.endAt);
    const end = Number.isFinite(explicitEnd) ? explicitEnd : start + duration * 60000;
    return Number.isFinite(start) && Number.isFinite(end) && end > start ? {start,end} : null;
  }

  function mergeIntervals(windows, mergeAdjacent = true) {
    const merged = [];
    for (const interval of windows.sort((first, last) => first.start - last.start)) {
      const last = merged.at(-1);
      if (last && (interval.start < last.end || mergeAdjacent && interval.start === last.end)) last.end = Math.max(last.end, interval.end);
      else merged.push({...interval});
    }
    return merged;
  }

  function freeIntervals(windows, busy, lowerBound) {
    let blocks = windows.map(interval => ({start:Math.max(interval.start,lowerBound),end:interval.end})).filter(interval => interval.start < interval.end);
    for (const obstacle of busy) {
      if (!blocks.length || obstacle.start >= blocks.at(-1).end) break;
      blocks = blocks.flatMap(block => {
        if (obstacle.end <= block.start || obstacle.start >= block.end) return [block];
        const portions = [];
        if (block.start < obstacle.start) portions.push({start:block.start,end:obstacle.start});
        if (obstacle.end < block.end) portions.push({start:obstacle.end,end:block.end});
        return portions;
      });
    }
    return blocks;
  }

  function dailyIntervals(date, windows) {
    const day = weekday(date);
    return mergeIntervals(windows.filter(window => window.days.includes(day)).map(window => ({
      start:startTimestamp(date,minutes(window.startTime)), end:startTimestamp(date,minutes(window.endTime)),
    })),false);
  }

  function stableId(key) {
    let hash = 2166136261;
    for (const point of key) hash = Math.imul(hash ^ point.codePointAt(0),16777619);
    return (hash >>> 0).toString(36);
  }

  function topicQueues(topics, fullyCompleted, importedHistory) {
    const map = new Map();
    for (const topic of topics) {
      if (!topic?.id || !topic.subjectId || map.has(topic.id)) continue;
      const amount = Math.max(0,Math.round(Number(topic.hours) * 60));
      if (!amount || !Number.isFinite(amount)) continue;
      map.set(topic.id,{
        id:topic.id, subjectId:topic.subjectId, name:String(topic.name || 'Подготовка по треку'),
        initial:amount, remaining:fullyCompleted.has(topic.id) ? 0 : amount,
      });
    }
    creditSessions(map, importedHistory.filter(session => session.status === 'completed' && session.reservePurpose !== 'optional'));
    return [...map.values()];
  }

  function creditSessions(map, sessions) {
    for (const session of sessions) {
      const listed = Array.isArray(session.topicIds) ? session.topicIds : [];
      let minutesLeft = Math.max(0,Math.round(Number(session.duration) || 0));
      for (const id of listed) {
        const topic = map.get(id);
        if (!topic) continue;
        const credited = Math.max(0,Math.round(Number(session.topicMinutes?.[id] ?? Math.min(topic.remaining,minutesLeft)) || 0));
        const used = Math.min(minutesLeft,credited);
        minutesLeft -= used;
        topic.remaining = Math.max(0,topic.remaining - used);
      }
    }
  }

  function durationLabel(minutes, showZero = true) {
    const value = Math.max(0,Math.round(Number(minutes) || 0));
    if (!value) return showZero ? '0 мин' : '';
    const hrs = Math.floor(value / 60);
    const min = value % 60;
    return [hrs ? hrs + ' ч' : '', min ? min + ' мин' : ''].filter(Boolean).join(' ');
  }

  function sumMinutes(sessions) {
    return sessions.reduce((sum, session) => sum + Math.max(0,Number(session.duration) || 0), 0);
  }

  function weeklyBudget(weekly, fallback) {
    const capacities = new Map();
    if (Array.isArray(weekly)) {
      for (const entry of weekly) {
        const week = Number(entry?.week);
        const hours = Number(entry?.hours);
        if (Number.isInteger(week) && week >= 1 && Number.isFinite(hours) && hours >= 0) {
          capacities.set(week - 1, Math.floor(hours * 60 + 1e-8));
        }
      }
    }
    return week => capacities.get(week) ?? Math.floor(fallback * 60 + Number.EPSILON);
  }

  function reserveStats(slots) {
    return {
      reserveMinutes:sumMinutes(slots.filter(slot => slot.status === 'available')),
      reserveUsedMinutes:sumMinutes(slots.filter(slot => slot.status === 'used')),
      reserveProtectedMinutes:sumMinutes(slots.filter(slot => slot.status === 'protected')),
    };
  }

  function reviewedBudget(track,availability) {
    const duration = availability.duration || MINIMUM_MINUTES;
    const cap = Math.floor(track.weeklyHours * 60);
    return (track.requiredWeekly || []).map(({week,hours}) => ({
      week,hours:Math.min(cap,Math.ceil(Math.round(hours * 60) / duration) * duration) / 60,
    }));
  }

  function programCapacity(track,availability,busySessions,completedTopicIds) {
    const topics = track.topics.filter(topic => !topic.optional);
    const plannedMinutes = topics.reduce((total,topic) => total + Math.round(topic.hours * 60),0);
    const remainingMinutes = topics.filter(topic => !completedTopicIds.includes(topic.id))
      .reduce((total,topic) => total + Math.round(topic.hours * 60),0);
    const usableWeeks = track.weeks - Number(track.loadPlan?.id === 'taper' && track.weeks > 1);
    const estimate = Math.floor(usableWeeks * track.weeklyHours * 60);
    if (!Array.isArray(availability?.windows) && !Array.isArray(availability?.reserveWindows)) {
      return {plannedMinutes,remainingMinutes,availableMinutes:estimate,unscheduledMinutes:Math.max(0,remainingMinutes - estimate),estimated:true};
    }
    const source = {weeks:track.weeks,weeklyHours:track.weeklyHours,availability,busySessions,loadPlanId:track.loadPlan?.id};
    const capacity = build({...source,topics:[{id:'capacity',subjectId:'capacity',hours:estimate / 60 + 1}]});
    const actual = build({...source,topics,rebalance:true,weekly:reviewedBudget(track,availability),completedTopicIds});
    return {plannedMinutes,remainingMinutes,availableMinutes:capacity.reservedMinutes,
      unscheduledMinutes:actual.unscheduledMinutes,estimated:false};
  }

  function fitProgramHours(topics, targetMinutes, completedIds = [], completedByTopic = new Map()) {
    const done = new Set(completedIds);
    const rows = topics.map(topic => {
      const minutes = Math.round(topic.hours * 60);
      const fixed = done.has(topic.id);
      const lower = fixed ? minutes : Math.max(15, Math.min(minutes, completedByTopic.get(topic.id) || 0));
      return {id:topic.id,minutes,lower,upper:fixed ? minutes : Math.max(12000,lower)};
    });
    const sum = key => rows.reduce((total,row)=>total+row[key],0);
    const minimum = sum('lower');
    const maximum = sum('upper');
    if (!rows.length || targetMinutes < minimum || targetMinutes > maximum) return {minimum,maximum};
    const scaled = (row, factor) => Math.min(row.upper, Math.max(row.lower, Math.max(1,row.minutes) * factor));
    let low = 0;
    let high = 12000;
    for (let attempt=0; attempt<55; attempt++) {
      const middle = (low+high)/2;
      const total = rows.reduce((amount,row)=>amount+scaled(row,middle),0);
      if (total <= targetMinutes) low = middle;
      else high = middle;
    }
    let remainder = targetMinutes;
    const result = rows.map(row => {
      const value = scaled(row,low);
      const minutes = Math.floor(value);
      remainder -= minutes;
      return {...row,minutes,fraction:value-minutes};
    });
    for (const row of [...result].sort((a,b)=>b.fraction-a.fraction)) {
      if (!remainder) break;
      if (row.minutes < row.upper) { row.minutes++; remainder--; }
    }
    return {minutesById:new Map(result.map(row=>[row.id,row.minutes]))};
  }

  function isProtectedDate(availability, date, week, weeks, loadPlanId) {
    return availability.excludedDates.includes(date) || availability.protectedRestDates.includes(date) || availability.restDays.includes(weekday(date))
      || (loadPlanId === 'taper' && weeks > 1 && week === weeks - 1);
  }

  function remainingLessonMinutes({topics, completedTopicIds = [], existingSessions = [], replan}) {
    const history = replan ? existingSessions.filter(session => session.status === 'completed') : [];
    const work = topicQueues(topics, new Set(completedTopicIds), history);
    if (replan) {
      const catchUp = existingSessions.filter(session => session.reserveSlotId && session.reservePurpose === 'catch_up' &&
        ['planned','scheduled','booked'].includes(session.status));
      creditSessions(new Map(work.map(topic => [topic.id,topic])), catchUp);
    }
    return work.reduce((sum, topic) => sum + topic.remaining, 0);
  }

  function availableLessonMinutes({availability: input, weeks, loadPlanId, busySessions = [], now = new Date()}) {
    const today = moscowDate(now);
    const availability = normalizeAvailability(input, today);
    const lastDay = addDays(availability.startDate, weeks * 7 - 1);
    const end = availability.endDate && availability.endDate < lastDay ? availability.endDate : lastDay;
    const lowerBound = Math.ceil(now.getTime() / 60000) * 60000;
    const first = today > availability.startDate ? today : availability.startDate;
    const primary = availability.windows.filter(window => window.kind !== 'reserve');
    const busy = mergeIntervals(busySessions.map(toInterval).filter(Boolean));
    const usedByWeek = new Map();
    let total = 0;

    for (let date = first; date <= end; date = addDays(date, 1)) {
      const week = Math.floor(dateDifference(availability.startDate, date) / 7);
      if (isProtectedDate(availability, date, week, weeks, loadPlanId)) continue;
      const obstacles = mergeIntervals([...busy, ...dailyIntervals(date, availability.reserveWindows)]);
      const free = freeIntervals(dailyIntervals(date, primary), obstacles, lowerBound);
      const count = free.reduce((sum, window) => sum + Math.floor((window.end - window.start) / 60000 / availability.duration), 0);
      const used = usedByWeek.get(week) || 0;
      const available = Math.min(count, availability.maxSessionsPerDay || Infinity, (availability.maxSessionsPerWeek || Infinity) - used);
      usedByWeek.set(week, used + available);
      total += available * availability.duration;
    }
    return total;
  }

  function balanceLabel(available, target) {
    const difference = available - target;
    return difference < 0 ? 'Не распределено ' + durationLabel(-difference)
      : difference > 0 ? 'Сверх плана ' + durationLabel(difference) : 'Распределено полностью';
  }

  function reserveCapacity(availability, firstDate, dateCount, dateOffset, weeks, loadPlanId, lowerBound, busy, kept) {
    const slots = new Map();
    const size = availability.duration * 60000;
    for (let index = 0; index < dateCount && slots.size < MAXIMUM_SESSIONS; index += 1) {
      const date = addDays(firstDate,index);
      const week = Math.floor((dateOffset + index) / 7);
      const protectedDay = isProtectedDate(availability,date,week,weeks,loadPlanId);
      const intervals = dailyIntervals(date,availability.reserveWindows);
      const windows = freeIntervals(intervals, protectedDay ? [] : busy, lowerBound);
      const min = availability.fixedDuration ? size : MINIMUM_MINUTES * 60000;
      for (const window of windows) {
        for (let start = window.start; window.end - start >= min && slots.size < MAXIMUM_SESSIONS; start += size) {
          const id = 'reserve-' + start.toString(36);
          slots.set(id,{
            id, date, startAt:new Date(start).toISOString(), kind:'reserve',
            duration:Math.floor(Math.min(size,window.end - start) / 60000),
            status:protectedDay ? 'protected' : 'available',
          });
        }
      }
    }
    for (const session of kept) {
      if (!session.reserveSlotId || !['planned','completed','scheduled','booked'].includes(session.status)) continue;
      slots.set(session.reserveSlotId,{
        id:session.reserveSlotId,date:sessionDate(session),startAt:session.startAt,duration:session.duration,kind:'reserve',status:'used',
      });
    }
    return [...slots.values()].sort((first,last) => first.startAt.localeCompare(last.startAt));
  }

  function build(source = {}) {
    const preferred = allocate(source);
    if (!source.rebalance || !source.weekly?.length || !preferred.unscheduledMinutes) return preferred;
    const step = preferred.availability.duration;
    const cap = Math.floor(preferred.weeklyHours * 60);
    const original = weeklyBudget(source.weekly,preferred.weeklyHours);
    function withRoom(extra) {
      const weekly = Array.from({length:preferred.weeks},(_,index) => ({
        week:index + 1,hours:Math.min(cap,original(index) + extra * step) / 60
      }));
      return allocate({...source,weekly});
    }
    let high = Math.ceil(cap / step);
    let best = withRoom(high);
    if (best.unscheduledMinutes >= preferred.unscheduledMinutes) return preferred;
    let low = 1;
    while (low < high) {
      const middle = Math.floor((low + high) / 2);
      const candidate = withRoom(middle);
      if (candidate.unscheduledMinutes <= best.unscheduledMinutes) {
        best = candidate;
        high = middle;
      } else low = middle + 1;
    }
    return best;
  }

  function allocate(source) {
    const {
      goal = '', name = '', topics = [], completedTopicIds = [], existingSessions = [], busySessions = [], weekly = [],
      replan = false, now = new Date(),
    } = source;
    const today = moscowDate(now);
    const availability = normalizeAvailability(source.availability,today);
    const weeks = Math.round(safeNumber(source.weeks,8,1,104));
    const loadPlanId = source.loadPlanId || source.loadPlan?.id || '';
    const weeklyHours = safeNumber(source.weeklyHours,5,0.25,80);
    const weekBudget = weeklyBudget(weekly,weeklyHours);
    const history = replan ? existingSessions.filter(session => ['completed','missed'].includes(session?.status)) : [];
    const preservedReserve = replan ? existingSessions.filter(session =>
      session?.reserveSlotId && ['planned','scheduled','booked'].includes(session.status)) : [];
    const kept = [...history,...preservedReserve];
    const durationEnd = addDays(availability.startDate,weeks * 7 - 1);
    const planEndDate = availability.endDate && availability.endDate < durationEnd ? availability.endDate : durationEnd;
    const firstDate = today > availability.startDate ? today : availability.startDate;
    const dateCount = Math.max(0,dateDifference(firstDate,planEndDate) + 1);
    const dateOffset = Math.max(0,dateDifference(availability.startDate,firstDate));
    const busy = mergeIntervals([...busySessions,...kept].map(toInterval).filter(Boolean));
    const work = topicQueues(topics,new Set(completedTopicIds),history);
    const totalMinutes = work.reduce((total,topic) => total + topic.initial,0);
    const remainingMinutes = work.reduce((total,topic) => total + topic.remaining,0);
    creditSessions(new Map(work.map(topic => [topic.id,topic])), preservedReserve.filter(session => session.reservePurpose === 'catch_up'));
    const startedAt = Math.ceil(new Date(now).getTime() / 60000) * 60000;
    const planned = [];
    const usedPerWeek = new Map();
    const countPerWeek = new Map();
    const countPerDay = new Map();
    const primary = availability.windows.filter(window => window.kind !== 'reserve');
    const limitPerWeek = availability.maxSessionsPerWeek || Infinity;
    const limitPerDay = availability.maxSessionsPerDay || Infinity;
    for (const session of kept) {
      const date = sessionDate(session);
      if (session.status === 'missed' || !date) continue;
      const index = Math.floor(dateDifference(availability.startDate,date) / 7);
      usedPerWeek.set(index,(usedPerWeek.get(index) || 0) + Math.max(0,Number(session.duration) || 0));
      countPerWeek.set(index,(countPerWeek.get(index) || 0) + 1);
      countPerDay.set(date,(countPerDay.get(date) || 0) + 1);
    }
    let toSchedule = work.reduce((total,topic) => total + topic.remaining,0);
    let topicCursor = 0;

    for (let dayIndex = 0; dayIndex < dateCount && toSchedule > 0 && planned.length < MAXIMUM_SESSIONS; dayIndex += 1) {
      const date = addDays(firstDate,dayIndex);
      const week = Math.floor((dateOffset + dayIndex) / 7);
      if (isProtectedDate(availability,date,week,weeks,loadPlanId)) continue;
      const weeklyMinutes = weekBudget(week);
      let spent = usedPerWeek.get(week) || 0;
      let count = countPerWeek.get(week) || 0;
      let dailyCount = countPerDay.get(date) || 0;
      const minimumDuration = availability.fixedDuration ? availability.duration : MINIMUM_MINUTES;
      if (weeklyMinutes - spent < minimumDuration || count >= limitPerWeek || dailyCount >= limitPerDay) continue;
      const windows = dailyIntervals(date,primary);
      const obstacles = mergeIntervals([...busy,...dailyIntervals(date,availability.reserveWindows)]);
      for (const window of freeIntervals(windows,obstacles,startedAt)) {
        let currentTime = window.start;
        while (toSchedule > 0 && planned.length < MAXIMUM_SESSIONS && count < limitPerWeek && dailyCount < limitPerDay) {
          const maxDuration = Math.floor(Math.min(availability.duration,weeklyMinutes - spent,(window.end - currentTime) / 60000));
          if (maxDuration < minimumDuration) break;
          while (work[topicCursor]?.remaining === 0) topicCursor += 1;
          const topic = work[topicCursor];
          if (!topic) break;
          const shares = new Map();
          let desired = 0;
          for (let cursor = topicCursor; cursor < work.length && desired < maxDuration; cursor += 1) {
            const next = work[cursor];
            if (next.subjectId !== topic.subjectId) break;
            const assigned = Math.min(next.remaining,maxDuration - desired);
            if (!assigned) continue;
            shares.set(next.id,assigned);
            next.remaining -= assigned;
            desired += assigned;
          }
          const duration = Math.max(minimumDuration,desired);
          const startAt = new Date(currentTime).toISOString();
          const topicIds = [...shares.keys()];
          const signature = [source.trackId,goal,name,topic.subjectId,topicIds.join('|'),startAt].join('\u0001');
          planned.push({
            id:'session-' + currentTime.toString(36) + '-' + stableId(signature), date, startAt, duration,
            title:(topic.name + (topicIds.length > 1 ? ' и ещё ' + (topicIds.length - 1) + ' тем.' : '')).slice(0,118),
            subjectId:topic.subjectId, topicIds, topicMinutes:Object.fromEntries(shares), format:availability.format, status:'planned',
          });
          spent += duration;
          count += 1;
          dailyCount += 1;
          toSchedule -= desired;
          currentTime += duration * 60000;
        }
      }
      usedPerWeek.set(week,spent);
      countPerWeek.set(week,count);
    }

    const scheduledMinutes = remainingMinutes - toSchedule;
    const reserveSlots = reserveCapacity(availability,firstDate,dateCount,dateOffset,weeks,loadPlanId,startedAt,busy,kept);
    return {
      goal, name, weeks, weeklyHours, weekly, availability, endDate:planEndDate, loadPlanId,
      sessions:[...kept,...planned].sort((first,last) => String(first.startAt).localeCompare(String(last.startAt))),
      keptIds:history.map(session => session.id), totalMinutes, completedMinutes:totalMinutes - remainingMinutes, remainingMinutes,
      scheduledMinutes, reservedMinutes:sumMinutes(planned), unscheduledMinutes:toSchedule,
      reserveSlots,...reserveStats(reserveSlots),
      backlog:work.filter(topic => topic.remaining > 0).map(topic => ({id:topic.id,subjectId:topic.subjectId,name:topic.name,minutes:topic.remaining})),
      inputs:{goal,name,weeks,weeklyHours,weekly,topics,completedTopicIds,busySessions,trackId:source.trackId,loadPlanId},
    };
  }

  function sessionDate(session) {
    const timestamp = Date.parse(session?.startAt);
    return Number.isFinite(timestamp) ? moscowDate(timestamp) : '';
  }

  function weekOf(date) {
    return addDays(date,1 - weekday(date));
  }

  function datesLabel(start,end) {
    const first = shortDate.format(new Date(start + 'T12:00:00+03:00')).replace(/\.$/, '');
    const last = shortDate.format(new Date(end + 'T12:00:00+03:00')).replace(/\.$/, '');
    return start === end ? first : first + ' – ' + last;
  }

  function formatSessionStatus(session) {
    if (session.status === 'completed' || session.status === 'missed') return session.status;
    return 'planned';
  }

  function overlapping(start,end,intervals) {
    return intervals.some(interval => interval && interval.start < end && interval.end > start);
  }

  function editedSession(plan,session,values) {
    const date = values.date;
    const start = minutes(values.time);
    const duration = Number(values.duration);
    const format = values.format;
    const latest = validDate(plan.endDate) ? plan.endDate : addDays(plan.availability.startDate,Math.round(safeNumber(plan.weeks,8,1,104)) * 7 - 1);
    if (!validDate(date) || start === null || start >= 1440 || !Number.isInteger(duration) ||
      duration < MINIMUM_MINUTES || duration > 240 || !Object.hasOwn(formatLabels,format)) {
      return {error:'Проверьте дату, время, формат и длительность от 15 до 240 минут.'};
    }
    if (plan.availability.fixedDuration && duration !== plan.availability.duration) {
      return {error:'В этом плане каждое занятие длится ' + durationLabel(plan.availability.duration) + '.'};
    }
    if (date < plan.availability.startDate || date > latest || date > (plan.availability.endDate || latest)) {
      return {error:'Выберите дату в пределах срока трека.'};
    }
    const timestamp = startTimestamp(date,start);
    if (timestamp < Date.now()) return {error:'Выберите будущее время для занятия.'};
    const week = Math.floor(dateDifference(plan.availability.startDate,date) / 7);
    if (isProtectedDate(plan.availability,date,week,plan.weeks,plan.loadPlanId)) return {error:'Этот день оставлен для отдыха.'};
    const end = timestamp + duration * 60000;
    if (!dailyIntervals(date,plan.availability.windows.filter(window => window.kind !== 'reserve'))
      .some(window => window.start <= timestamp && window.end >= end)
      || overlapping(timestamp,end,dailyIntervals(date,plan.availability.reserveWindows))) {
      return {error:'Занятие должно помещаться в одно из доступных окон основного плана. Используйте резерв через подтверждение.'};
    }
    const conflicts = [...plan.sessions.filter(item => item.id !== session.id),...(plan.inputs?.busySessions || [])].map(toInterval);
    if (overlapping(timestamp,end,conflicts)) return {error:'В выбранное время уже запланировано другое занятие.'};
    const startDate = plan.availability.startDate;
    const others = plan.sessions.filter(item => item.id !== session.id && formatSessionStatus(item) !== 'missed' &&
      Math.floor(dateDifference(startDate,sessionDate(item)) / 7) === week);
    if (sumMinutes(others) + duration > weeklyBudget(plan.weekly,safeNumber(plan.weeklyHours,5,0.25,80))(week)) {
      return {error:'Такой перенос превышает указанное число часов на неделю.'};
    }
    if (plan.availability.maxSessionsPerWeek && others.length >= plan.availability.maxSessionsPerWeek) {
      return {error:'На выбранной неделе уже запланировано указанное число занятий.'};
    }
    if (plan.availability.maxSessionsPerDay && others.filter(item => sessionDate(item) === date).length >= plan.availability.maxSessionsPerDay) {
      return {error:'На выбранный день уже запланировано указанное число занятий.'};
    }
    if (duration < Object.values(session.topicMinutes || {}).reduce((sum,value) => sum + (Number(value) || 0),0)) {
      return {error:'Это время меньше объёма тем занятия. Для снижения нагрузки пересоберите план.'};
    }
    return {session:{...session,date,startAt:new Date(timestamp).toISOString(),duration,format}};
  }

  function reserveActivities(plan, approvedSkills) {
    const active = plan.sessions.filter(session => !['missed','cancelled','canceled'].includes(session.status));
    const backlog = Array.isArray(plan.backlog) ? plan.backlog : [];
    const missed = plan.sessions.filter(session => session.status === 'missed' && session.reservePurpose !== 'optional'
      && session.subjectId && session.topicIds?.length)
      .map(session => ({
        key:'missed:' + session.id, purpose:'catch_up', sourceSessionId:session.id,
        subjectId:session.subjectId, title:session.title, topicIds:session.topicIds, format:session.format,
        minutes:session.duration - sumMinutes(active.filter(item => item.sourceSessionId === session.id)),
      })).filter(item => item.minutes > 0);
    const unscheduled = backlog.filter(item => item.minutes > 0).map(item => ({
      key:'topic:' + item.id, purpose:'catch_up', subjectId:item.subjectId,
      title:item.name, topicIds:[item.id], minutes:item.minutes, format:plan.availability.format,
    }));
    const optional = (Array.isArray(approvedSkills) ? approvedSkills : []).filter(item =>
      item.status === 'approved' && item.id && item.topicId && item.subjectId && !item.lessonId
      && !active.some(session => session.skillRequestId === item.id)).map(item => ({
      key:'optional:' + item.id, purpose:'optional', subjectId:item.subjectId, title:item.title,
      topicIds:[item.topicId], skillRequestId:item.id, minutes:Number(item.hours) * 60,
      format:plan.availability.format === 'offline' ? 'offline' : 'online',
    }));
    return [...missed,...unscheduled,...optional];
  }

  function useReserve(plan, {id, activity, format} = {}, options = {}) {
    const slot = plan.reserveSlots?.find(item => item.id === id);
    const selection = reserveActivities(plan, options.approvedSkills).find(item => item.key === activity);
    if (!slot || slot.status !== 'available' || !selection) return {error:'Это окно или занятие больше недоступно.'};
    const start = Date.parse(slot.startAt);
    const duration = Number(slot.duration);
    if (!Number.isFinite(start) || start <= (options.now ?? Date.now()) || !Number.isInteger(duration) || duration < MINIMUM_MINUTES || duration > 240) {
      return {error:'Выберите свободное окно в будущем.'};
    }
    const end = start + duration * 60000;
    const availability = normalizeAvailability(plan.availability);
    const date = moscowDate(start);
    const week = Math.floor(dateDifference(availability.startDate,date) / 7);
    if (date < availability.startDate || (plan.endDate && date > plan.endDate)
      || isProtectedDate(availability,date,week,plan.weeks,plan.loadPlanId)
      || !dailyIntervals(date,availability.reserveWindows).some(window => window.start <= start && end <= window.end)) {
      return {error:'Это окно оставлено для отдыха или находится вне учебного периода.'};
    }
    const busy = [...plan.sessions,...(options.busySessions || plan.inputs?.busySessions || [])].map(toInterval);
    if (overlapping(start,end,busy)) return {error:'Окно пересекается с другим занятием.'};
    const mode = format || selection.format;
    if (!Object.hasOwn(formatLabels,mode) || (selection.purpose === 'optional' && mode === 'self')) {
      return {error:'Дополнительное занятие требует выбора формата с преподавателем.'};
    }

    const minutes = Math.min(duration,selection.minutes || duration);
    const backlog = [...(plan.backlog || [])];
    let redistributed = 0;
    const topicMinutes = {};
    let remaining = Math.round(minutes);
    for (const id of selection.topicIds) {
      const index = backlog.findIndex(item => item.id === id);
      if (index < 0 || selection.purpose !== 'catch_up') continue;
      const amount = Math.min(backlog[index].minutes,remaining);
      if (amount <= 0) continue;
      backlog[index] = {...backlog[index],minutes:backlog[index].minutes - amount};
      topicMinutes[id] = amount;
      redistributed += amount;
      remaining -= amount;
    }
    if (remaining > 0 && selection.purpose === 'catch_up' && selection.sourceSessionId) {
      const previous = plan.sessions.find(item => item.id === selection.sourceSessionId);
      for (const id of selection.topicIds) {
        const amount = Math.min(remaining, Number(previous?.topicMinutes?.[id] ?? remaining));
        if (amount > 0) topicMinutes[id] = Number(topicMinutes[id] || 0) + amount;
        remaining -= amount;
      }
    }
    const session = {
      id:'session-' + slot.id,date,startAt:slot.startAt,duration,title:selection.title,
      subjectId:selection.subjectId,topicIds:selection.topicIds,topicMinutes,format:mode,status:'planned',
      reserveSlotId:slot.id,reservePurpose:selection.purpose,
      ...(selection.sourceSessionId ? {sourceSessionId:selection.sourceSessionId} : {}),
      ...(selection.skillRequestId ? {skillRequestId:selection.skillRequestId} : {}),
    };
    const reserveSlots = plan.reserveSlots.map(item => item.id === slot.id ? {...item,status:'used'} : item);
    const sessions = [...plan.sessions,session].sort((first,last) => first.startAt.localeCompare(last.startAt));
    const nextPlan = {
      ...plan,sessions,reserveSlots,...reserveStats(reserveSlots),backlog:backlog.filter(item => item.minutes > 0),
      scheduledMinutes:(Number(plan.scheduledMinutes) || 0) + redistributed,
      unscheduledMinutes:Math.max(0,(Number(plan.unscheduledMinutes) || 0) - redistributed),
      reservedMinutes:sumMinutes(sessions.filter(item => formatSessionStatus(item) === 'planned')),
    };
    return {plan:nextPlan,session};
  }

  function render(options = {}) {
    const {icon = () => '',escape = defaultEscape,onApply,onEdit,onStatusChange,onReschedule,onUseReserve,approvedSkills} = options;
    const canChangeStatus = options.canChangeStatus || (session => !session.lessonId && !session.bookingId);
    const chronological = (first,last) => Date.parse(first.startAt) - Date.parse(last.startAt);
    const filters = {all:'Все',planned:'Запланировано',completed:'Выполнено',missed:'Пропущено',reserve:'Резерв'};
    const pending = new Set();
    let plan = asPlan(options.plan);
    let monitor = Boolean(options.monitor);
    let selectedWeek = initialWeek();
    let selectedDay = '';
    let layout = 'week';
    let filter = 'all';
    let editing = '';
    let inspecting = '';
    let repurposing = '';
    let feedback = null;
    let applying = false;

    const section = document.createElement('section');
    section.className = 'track-planner';

    function asPlan(source = {}) {
      return {
        ...source,
        availability:normalizeAvailability(source.availability),
        sessions:(Array.isArray(source.sessions) ? source.sessions : [])
          .filter(session => sessionDate(session) && !['cancelled','canceled'].includes(session.status)).sort(chronological),
        reserveSlots:(Array.isArray(source.reserveSlots) ? source.reserveSlots : [])
          .filter(slot => sessionDate(slot) && ['available','used','protected'].includes(slot.status)).sort(chronological),
      };
    }

    function nextSession() {
      const now = Date.now();
      return plan.sessions.find(session => formatSessionStatus(session) === 'planned' && Date.parse(session.startAt) >= now);
    }

    function endAt(session) {
      return Date.parse(session.startAt) + Number(session.duration) * 60000;
    }

    function initialWeek() {
      const next = monitor && (nextSession() || plan.reserveSlots.find(slot => slot.status === 'available' && Date.parse(slot.startAt) >= Date.now()));
      if (next) return weekOf(sessionDate(next));
      const {first,last} = limits();
      const current = weekOf(moscowDate());
      return monitor ? (current < first ? first : current > last ? last : current) : first;
    }

    function limits() {
      const dates = [...plan.sessions,...plan.reserveSlots].map(sessionDate).filter(Boolean).sort();
      const start = plan.availability.startDate;
      const end = validDate(plan.endDate) ? plan.endDate : addDays(start,Math.round(safeNumber(plan.weeks,8,1,104)) * 7 - 1);
      return {
        first:weekOf(dates[0] && dates[0] < start ? dates[0] : start),
        last:weekOf(dates.at(-1) && dates.at(-1) > end ? dates.at(-1) : end),
      };
    }

    function counts(sessions) {
      const result = {planned:0,completed:0,missed:0};
      for (const session of sessions) result[formatSessionStatus(session)] += 1;
      return result;
    }

    function lessonsLabel(count) {
      return count + ' ' + (count % 100 > 10 && count % 100 < 15 ? 'занятий' :
        count % 10 === 1 ? 'занятие' : [2,3,4].includes(count % 10) ? 'занятия' : 'занятий');
    }

    function timeRange(session) {
      const end = endAt(session);
      return localTime(session.startAt) + (Number.isFinite(end) ? '–' + localTime(end) : '');
    }

    function dayTitle(date) {
      const title = fullWeekDays[weekday(date) - 1];
      return title.charAt(0).toUpperCase() + title.slice(1) + ', ' + fullDate.format(new Date(date + 'T12:00:00+03:00'));
    }

    function dateSummary(date) {
      const today = moscowDate();
      const label = date === today ? 'Сегодня' : date === addDays(today,1) ? 'Завтра' : '';
      return label ? label + ', ' + fullDate.format(new Date(date + 'T12:00:00+03:00')) : dayTitle(date);
    }

    function describeMode(session) {
      const extension = session.reservePurpose === 'catch_up' ? ' · Из резерва' :
        session.reservePurpose === 'optional' ? ' · Дополнительное занятие' : '';
      return (formatLabels[session.format] || formatLabels.self) + extension;
    }

    function statusBadge(status,session) {
      const label = status === 'planned' && (session.lessonId || session.bookingId) && endAt(session) <= Date.now()
        ? 'Ожидает отчёта' : statusLabels[status];
      return '<span class="tp-status tp-status-' + status + '">' + escape(label) + '</span>';
    }

    function reserveSummary() {
      const reserve = reserveStats(plan.reserveSlots.filter(slot => slot.status !== 'available' || Date.parse(slot.startAt) > Date.now()));
      if (!plan.reserveSlots.length) return '';
      return '<div class="tp-availability"><strong>' + icon('clock',15) + 'Свободный резерв ' + escape(durationLabel(reserve.reserveMinutes)) + '</strong>' +
        (reserve.reserveUsedMinutes ? ' <span>Использовано ' + escape(durationLabel(reserve.reserveUsedMinutes)) + '</span>' : '') +
        (reserve.reserveProtectedMinutes ? ' <span>Отдых ' + escape(durationLabel(reserve.reserveProtectedMinutes)) + '</span>' : '') + '</div>';
    }

    function progressMarkup() {
      const required = plan.sessions.filter(session => session.reservePurpose !== 'optional');
      const states = counts(required);
      const progress = Math.round(states.completed * 100 / Math.max(1,required.length));
      const missedWidth = states.missed * 100 / Math.max(1,required.length);
      const completedTime = sumMinutes(required.filter(session => formatSessionStatus(session) === 'completed'));
      return '<section class="tp-progress-card" aria-label="Прогресс по занятиям"><div class="tp-progress-card-head">' +
        '<div><h3>Прогресс по занятиям</h3><p>' + escape(states.completed + ' из ' + required.length + ' выполнено') +
        (completedTime ? ' · ' + escape(durationLabel(completedTime)) : '') + '</p></div><strong>' + progress + '%</strong></div>' +
        '<div class="tp-progress" role="progressbar" aria-label="Выполненные занятия" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' +
        progress + '"><span style="--tp-done:' + progress + '%;--tp-missed:' + missedWidth + '%"></span></div>' +
        '<div class="tp-progress-keys"><span class="tp-key tp-key-completed">' + states.completed + ' выполнено</span>' +
        '<span class="tp-key tp-key-planned">' + states.planned + ' запланировано</span>' +
        '<span class="tp-key tp-key-missed">' + states.missed + ' пропущено</span></div></section>';
    }

    function nextMarkup() {
      const now = Date.now();
      const ongoing = plan.sessions.find(session => formatSessionStatus(session) === 'planned' && Date.parse(session.startAt) < now && endAt(session) > now);
      const next = ongoing || nextSession();
      const unmarked = plan.sessions.filter(session => formatSessionStatus(session) === 'planned' && endAt(session) <= now
        && !pending.has(session.id) && canChangeStatus(session)).length;
      const title = ongoing ? 'Идёт занятие' : 'Ближайшее занятие';
      return '<section class="tp-next-card" aria-label="' + title + '"><div class="tp-next-heading">' + icon('calendar-days',19) + '<h3>' + title + '</h3></div>' +
        (next ? '<time datetime="' + escape(next.startAt) + '">' + escape(dateSummary(sessionDate(next)) + ' · ' + timeRange(next)) + '</time>' +
          '<strong>' + escape(next.title || 'Занятие по треку') + '</strong><p>' + escape(describeMode(next)) + '</p>' +
          '<button class="tp-small tp-subtle" type="button" data-tp-action="find-session" data-session="' + escape(next.id) + '">Показать в расписании</button>'
          : '<p class="tp-next-empty">Будущих занятий пока нет.</p>') +
        (unmarked ? '<button class="tp-small tp-subtle tp-unmarked" type="button" data-tp-action="find-unmarked">Отметить прошедшие · ' + unmarked + '</button>' : '') +
        '</section>';
    }

    function previewMarkup(days, sessionsByDay) {
      const planned = plan.sessions.filter(session => formatSessionStatus(session) === 'planned');
      const rows = [
        [durationLabel(plan.remainingMinutes), 'Нужно по программе'],
        [durationLabel(plan.scheduledMinutes), 'Распределено по программе'],
        [durationLabel(sumMinutes(planned)), 'Забронировано в календаре'],
      ];
      const weekMinutes = sumMinutes(days.flatMap(date => sessionsByDay.get(date) || [])
        .filter(session => formatSessionStatus(session) !== 'missed'));
      const weeklyTarget = Math.round(plan.weeklyHours * 60);
      return '<div class="tp-stats">' + rows.map(([value,label]) =>
        '<div class="tp-stat"><strong>' + escape(value) + '</strong><span>' + label + '</span></div>').join('') + '</div>' +
        '<div class="tp-load-balance"><span><b>Весь трек</b> · ' +
        escape(balanceLabel(plan.scheduledMinutes, plan.remainingMinutes)) + '</span>' +
        (layout === 'week' ? '<span><b>Выбранная неделя</b> · ' + escape(durationLabel(weekMinutes) + ' из ' +
          durationLabel(weeklyTarget) + ' · ' + balanceLabel(weekMinutes, weeklyTarget)) + '</span>' : '') + '</div>';
    }

    function editMarkup(session) {
      return '<form class="tp-edit" data-tp-edit-form="' + escape(session.id) + '">' +
        '<label>Дата<input type="date" name="date" required value="' + escape(sessionDate(session)) + '"></label>' +
        '<label>Время МСК<input type="time" name="time" required value="' + escape(localTime(session.startAt)) + '"></label>' +
        '<label>Минуты<input type="number" name="duration" min="15" max="240" required value="' + escape(session.duration) + '"' +
        (plan.availability.fixedDuration ? ' readonly' : '') + '></label>' +
        '<label>Формат<select name="format">' + Object.entries(formatLabels).map(([value,label]) =>
          '<option value="' + value + '"' + (session.format === value ? ' selected' : '') + '>' + label + '</option>').join('') + '</select></label>' +
        '<div class="tp-edit-actions"><button type="button" class="tp-small" data-tp-action="close-edit" data-session="' + escape(session.id) + '">Отмена</button>' +
        '<button class="tp-small tp-primary" type="submit">Сохранить время</button></div></form>';
    }

    function sessionTopics(session) {
      const available = new Map((plan.inputs?.topics || []).map(topic => [topic.id,topic]));
      const topics = (session.topicIds || []).map(id => available.get(id)).filter(Boolean);
      return topics.length > 1 ? topics : [];
    }

    function sessionMarkup(session) {
      const status = formatSessionStatus(session);
      const id = escape(session.id);
      const disabled = pending.has(session.id) || applying ? ' disabled' : '';
      const topics = sessionTopics(session);
      const active = editing === session.id;
      const inspect = inspecting === session.id;
      const updateStatus = monitor && typeof onStatusChange === 'function' && canChangeStatus(session);
      const edit = !monitor && status === 'planned';
      const actions = updateStatus ? (status === 'planned'
        ? '<button type="button" class="tp-small tp-status-action" data-tp-action="completed" data-session="' + id + '"' + disabled +
          ' aria-label="Отметить выполненным: ' + escape(session.title || 'Занятие') + '">Выполнено</button>' +
          '<button type="button" class="tp-small tp-miss" data-tp-action="missed" data-session="' + id + '"' + disabled + '>Пропуск</button>'
        : '<button type="button" class="tp-small tp-subtle" data-tp-action="planned" data-session="' + id + '"' + disabled + '>Вернуть в план</button>')
        : edit ? '<button type="button" class="tp-small" data-tp-action="edit" data-session="' + id + '" aria-expanded="' + active + '"' + disabled + '>' +
          icon('pencil',15) + 'Изменить</button>' : '';
      return '<li class="tp-session" data-status="' + status + '" data-tp-row="' + id + '" tabindex="-1"><div class="tp-session-line">' +
        '<time class="tp-time" datetime="' + escape(session.startAt) + '"><strong>' + escape(timeRange(session)) +
        '</strong><span>' + escape(durationLabel(session.duration)) + '</span></time><div class="tp-session-title"><strong>' +
        escape(session.title || 'Занятие по треку') + '</strong><span>' + escape(describeMode(session)) + '</span></div>' + statusBadge(status,session) +
        (topics.length || actions ? '<div class="tp-row-actions">' +
          (topics.length ? '<button type="button" class="tp-small tp-subtle" data-tp-action="inspect" data-session="' + id +
            '" aria-expanded="' + inspect + '" aria-label="Темы занятия: ' + escape(session.title || 'Занятие') + '">Темы</button>' : '') +
          actions + '</div>' : '') + '</div>' +
        (inspect ? '<ul class="tp-topic-list">' + topics.map(topic => '<li>' + escape(topic.name) + '</li>').join('') + '</ul>' : '') +
        (active ? editMarkup(session) : '') + '</li>';
    }

    function reserveMarkup(slots, activities) {
      if (!slots.length) return '';
      return '<ul class="tp-sessions tp-reserve-list" aria-label="Резервные окна">' + slots.map(slot => {
        const available = slot.status === 'available' && Date.parse(slot.startAt) > Date.now();
        const status = slot.status === 'protected' ? 'Защищённый отдых' : available ? 'Свободный резерв' : 'Резерв истёк';
        const id = escape(slot.id);
        const expanded = repurposing === slot.id;
        const button = monitor && onUseReserve && available && activities.length
          ? '<button type="button" class="tp-small" data-tp-action="reserve" data-session="' + id + '" aria-expanded="' + expanded +
            '"' + (applying ? ' disabled' : '') + '>Использовать резерв</button>' : '';
        const activityOptions = activities.map(activity => '<option value="' + escape(activity.key) + '">' + escape(
          (activity.purpose === 'optional' ? 'Дополнительное · ' : 'Восполнить · ') + activity.title) + '</option>').join('');
        const form = expanded ? '<form class="tp-edit tp-reserve-form" data-tp-reserve-form="' + id + '">' +
          '<label>Занятие<select name="activity" required>' + activityOptions + '</select></label>' +
          '<p>Выбранное занятие займёт это окно после проверки пересечений.</p>' +
          '<div class="tp-edit-actions"><button type="button" class="tp-small" data-tp-action="close-reserve" data-session="' + id + '">Отмена</button>' +
          '<button type="submit" class="tp-small tp-primary"' + (applying ? ' disabled' : '') + '>Подтвердить занятие</button></div></form>' : '';
        return '<li class="tp-session tp-reserve" data-status="' + escape(slot.status) + '"><div class="tp-session-line"><time class="tp-time" datetime="' +
          escape(slot.startAt) + '"><strong>' + escape(timeRange(slot)) + '</strong><span>' + escape(durationLabel(slot.duration)) +
          '</span></time><div class="tp-session-title"><strong>' + escape(status) + '</strong></div>' +
          '<span class="tp-status tp-status-reserve">' + (slot.status === 'protected' ? 'Отдых' : 'Резерв') + '</span>' + button + '</div>' + form + '</li>';
      }).join('') + '</ul>';
    }

    function groupByDay(items) {
      const result = new Map();
      for (const item of items) {
        const date = sessionDate(item);
        if (!result.has(date)) result.set(date,[]);
        result.get(date).push(item);
      }
      return result;
    }

    function dayPicker(days, sessionsByDay, reserveByDay) {
      return '<div class="tp-days" aria-label="Дни недели">' + days.map((date,index) => {
        const sessions = sessionsByDay.get(date) || [];
        const reserve = reserveByDay.get(date) || [];
        const states = counts(sessions);
        const dots = Object.entries(states).filter(([,count]) => count).map(([status]) => '<i class="tp-dot tp-key-' + status + '"></i>').join('') +
          (reserve.some(slot => slot.status === 'available') ? '<i class="tp-dot tp-key-reserve"></i>' : '');
        const className = sessions.length ? ' tp-day-busy' : reserve.length ? ' tp-day-reserve' : '';
        return '<button class="tp-day' + className + '" type="button" data-tp-date="' + date +
          '" aria-pressed="' + String(selectedDay === date) + '"' + (date === moscowDate() ? ' aria-current="date"' : '') + ' aria-label="' +
          escape(dayTitle(date) + ', ' + lessonsLabel(sessions.length) + (reserve.length ? ', резервных окон ' + reserve.length : '')) +
          '"><span>' + weekDays[index] + '</span><strong>' + Number(date.slice(-2)) + '</strong><span class="tp-day-dots" aria-hidden="true">' +
          (dots || '<i class="tp-dot tp-key-empty"></i>') + '</span></button>';
      }).join('') + '</div>';
    }

    function weekAgenda(sessionsByDay, reserveByDay, days) {
      const activities = reserveActivities(plan,approvedSkills);
      const known = selectedDay ? [selectedDay] : days;
      const body = known.map(date => {
        const sessions = filter === 'reserve' ? [] : (sessionsByDay.get(date) || []).filter(session =>
          filter === 'all' || formatSessionStatus(session) === filter);
        const slots = filter === 'all' || filter === 'reserve' ? reserveByDay.get(date) || [] : [];
        if (!sessions.length && !slots.length) return '';
        const meta = sessions.length ? lessonsLabel(sessions.length) + ' · ' + durationLabel(sumMinutes(sessions)) :
          slots.every(slot => slot.status === 'protected') ? 'День отдыха' : 'Резерв времени';
        return '<section class="tp-agenda-day"><h3>' + escape(dayTitle(date)) + '<span>' + escape(meta) + '</span></h3>' +
          (sessions.length ? '<ol class="tp-sessions" aria-label="Занятия">' + sessions.map(sessionMarkup).join('') + '</ol>' : '') +
          reserveMarkup(slots,activities) + '</section>';
      }).join('');
      return '<div class="tp-agenda">' + (body || '<p class="tp-empty">' +
        (filter !== 'all' ? 'Нет записей с этим статусом.' : selectedDay ? 'На этот день ничего не запланировано.' : 'На эту неделю ничего не запланировано.') +
        (filter !== 'all' ? ' <button type="button" class="tp-small tp-subtle" data-tp-action="filter" data-filter="all">Показать все</button>' : '') +
        '</p>') + '</div>';
    }

    function weekOverview(first,last,sessionsByDay,reserveByDay) {
      const weeks = Math.max(1,1 + Math.round(dateDifference(first,last) / 7));
      return '<div class="tp-overview" aria-label="Недели плана">' + Array.from({length:weeks},(_,index) => {
        const start = addDays(first,index * 7);
        const days = Array.from({length:7},(_,offset) => addDays(start,offset));
        const sessions = days.flatMap(date => sessionsByDay.get(date) || []);
        const slots = days.flatMap(date => reserveByDay.get(date) || []);
        const states = counts(sessions);
        const reserve = sumMinutes(slots.filter(slot => slot.status === 'available' && Date.parse(slot.startAt) > Date.now()));
        const rest = !sessions.length && (slots.some(slot => slot.status === 'protected') ||
          days.some(date => isProtectedDate(plan.availability,date,Math.floor(dateDifference(plan.availability.startDate,date) / 7),plan.weeks,plan.loadPlanId)));
        const primary = sessions.length ? lessonsLabel(sessions.length) + ' · ' + durationLabel(sumMinutes(sessions)) : rest ? 'Отдых' : 'Занятий нет';
        return '<button type="button" class="tp-week-card" data-tp-action="open-week" data-week="' + start + '"' +
          (start === selectedWeek ? ' aria-current="true"' : '') + '><span>Неделя ' + (index + 1) + '</span><strong>' +
          escape(datesLabel(start,days[6])) + '</strong><span>' + escape(primary) + '</span>' +
          (reserve ? '<span class="tp-week-reserve">Резерв ' + escape(durationLabel(reserve)) + '</span>' : '') +
          (monitor && (states.completed || states.missed) ? '<span>' +
            [states.completed && states.completed + ' выполнено',states.missed && states.missed + ' пропущено'].filter(Boolean).join(' · ') + '</span>' : '') +
          '</button>';
      }).join('') + '</div>';
    }

    function draw() {
      const heading = monitor ? 'Расписание и прогресс' : options.launch ? 'Проверка перед запуском' : 'Предпросмотр расписания';
      const {first,last} = limits();
      const days = Array.from({length:7},(_,index) => addDays(selectedWeek,index));
      const position = Math.max(1,1 + Math.round(dateDifference(first,selectedWeek) / 7));
      const totalWeeks = Math.max(1,1 + Math.round(dateDifference(first,last) / 7));
      const sessionsByDay = groupByDay(plan.sessions);
      const reserveByDay = groupByDay(plan.reserveSlots.filter(slot => slot.status !== 'used'));
      const activeFilters = Object.entries(filters).filter(([key]) => key !== 'reserve' || plan.reserveSlots.length);
      const confirmationText = options.launch ? 'Запустить трек' : 'Подтвердить расписание';
      section.dataset.mode = monitor ? 'monitor' : 'preview';
      section.setAttribute('aria-label',heading);
      section.setAttribute('aria-busy',String(applying));
      section.innerHTML = '<header class="tp-header"><span class="tp-emblem">' + icon('calendar-days',22) + '</span><div><h2 tabindex="-1">' +
        heading + '</h2>' + (plan.name ? '<p>' + escape(plan.name) + '</p>' : '') + '</div><span class="tp-zone">Время МСК</span></header>' +
        (!monitor && options.launchSummary ? '<div class="launch-summary"><strong>' + escape(options.launchSummary.student || '') +
          '</strong><p>' + escape(options.launchSummary.goal || plan.name) + '</p><small>Тем в расписании — ' +
          options.launchSummary.topics + ' · занятий — ' + plan.sessions.length + '</small></div>' : '') +
        (monitor ? '<div class="tp-monitor-summary">' + progressMarkup() + nextMarkup() + '</div>' : previewMarkup(days,sessionsByDay)) +
        reserveSummary() +
        '<div class="tp-toolbar"><div class="tp-view-toggle" aria-label="Масштаб расписания">' +
        '<button type="button" class="tp-small" data-tp-action="view-week" aria-pressed="' + (layout === 'week') + '">Неделя</button>' +
        '<button type="button" class="tp-small" data-tp-action="view-all" aria-pressed="' + (layout === 'all') + '">Весь план</button></div>' +
        (monitor && typeof onReschedule === 'function' ? '<button type="button" class="tp-small" data-tp-action="replan"' +
          (applying || pending.size ? ' disabled' : '') + '>' + icon('calendar-days',15) + 'Перепланировать</button>' : '') + '</div>' +
        (layout === 'all' ? weekOverview(first,last,sessionsByDay,reserveByDay) :
          '<div class="tp-controls"><button type="button" data-tp-action="previous" class="tp-small" aria-label="Предыдущая неделя"' +
          (selectedWeek <= first ? ' disabled' : '') + '>' + (icon('chevron-left',18) || '<span aria-hidden="true">‹</span>') +
          '</button><div><strong tabindex="-1" data-tp-week-heading>' + escape(datesLabel(selectedWeek,days[6])) +
          '</strong><span>Неделя ' + position + ' из ' + totalWeeks + '</span></div><button type="button" data-tp-action="next" class="tp-small" aria-label="Следующая неделя"' +
          (selectedWeek >= last ? ' disabled' : '') + '>' + (icon('chevron-right',18) || '<span aria-hidden="true">›</span>') + '</button></div>' +
          '<div data-tp-occupancy></div>' +
          dayPicker(days,sessionsByDay,reserveByDay) +
          ((monitor || selectedDay) ? '<div class="tp-filter-bar">' +
            (monitor ? '<div class="tp-filters" aria-label="Статусы занятий">' + activeFilters.map(([key,label]) =>
              '<button type="button" class="tp-small" data-tp-action="filter" data-filter="' + key + '" aria-pressed="' +
              (filter === key) + '">' + label + '</button>').join('') + '</div>' : '') +
            (selectedDay ? '<button type="button" class="tp-small tp-subtle" data-tp-action="show-week">Вся неделя</button>' : '') + '</div>' : '') +
          weekAgenda(sessionsByDay,reserveByDay,days)) +
        (plan.unscheduledMinutes > 0 && !monitor ? '<p class="tp-warning">' + icon('info',17) + '<span>Не распределено ' +
          escape(durationLabel(plan.unscheduledMinutes)) + '. Можно добавить основные окна или увеличить срок.</span></p>' : '') +
        (feedback ? '<p class="tp-message' + (feedback.error ? ' tp-message-error' : '') + '" role="' + (feedback.error ? 'alert' : 'status') + '">' +
          escape(feedback.text) + '</p>' : '') +
        (!monitor && typeof onApply === 'function' ? '<div class="tp-footer"><p>После подтверждения здесь появится прогресс по занятиям.</p>' +
          '<button type="button" data-tp-action="apply" class="tp-small tp-primary"' +
          (applying || editing || (options.launch && plan.unscheduledMinutes > 0) || (!plan.sessions.some(item => formatSessionStatus(item) === 'planned') && !plan.reserveSlots.length) ? ' disabled' : '') + '>' +
          icon('check',16) + (applying ? 'Сохраняем…' : confirmationText) + '</button></div>' : '');
      const occupancy = section.querySelector('[data-tp-occupancy]');
      if (occupancy) {
        const chart = window.TrackCharts?.renderOccupancy(plan,days,sessionsByDay,reserveByDay,escape);
        if (chart) occupancy.replaceWith(chart);
        else occupancy.remove();
      }
    }

    function setFeedback(text,error = false) {
      feedback = {text,error};
    }

    function updateSessions(sessions) {
      plan = {...plan,sessions,reservedMinutes:sumMinutes(sessions.filter(item => formatSessionStatus(item) === 'planned'))};
    }

    function findSession(id) {
      const session = plan.sessions.find(item => item.id === id);
      if (!session) return;
      layout = 'week';
      filter = 'all';
      selectedDay = sessionDate(session);
      selectedWeek = weekOf(selectedDay);
      editing = inspecting = repurposing = '';
      draw();
      [...section.querySelectorAll('[data-tp-row]')].find(row => row.dataset.tpRow === id)?.focus();
    }

    function focusAction(action,id = '') {
      [...section.querySelectorAll('[data-tp-action]')].find(button =>
        button.dataset.tpAction === action && (!id || button.dataset.session === id))?.focus();
    }

    section.addEventListener('click', async event => {
      const dayButton = event.target.closest('[data-tp-date]');
      const button = event.target.closest('[data-tp-action]');
      if (applying) return;
      if (dayButton) {
        selectedDay = selectedDay === dayButton.dataset.tpDate ? '' : dayButton.dataset.tpDate;
        editing = inspecting = repurposing = '';
        feedback = null;
        draw();
        section.querySelector('[data-tp-date="' + dayButton.dataset.tpDate + '"]')?.focus();
        return;
      }
      if (!button || button.disabled) return;
      const {tpAction:action,session:id} = button.dataset;
      feedback = null;
      if (action === 'find-session' || action === 'find-unmarked') {
        const target = action === 'find-session' ? id : plan.sessions.findLast(session =>
          formatSessionStatus(session) === 'planned' && endAt(session) <= Date.now() && canChangeStatus(session))?.id;
        findSession(target);
        return;
      }
      if (action === 'previous' || action === 'next' || action === 'open-week') {
        selectedWeek = action === 'open-week' ? button.dataset.week : addDays(selectedWeek,action === 'previous' ? -7 : 7);
        selectedDay = editing = inspecting = repurposing = '';
        layout = 'week';
        draw();
        section.querySelector('[data-tp-week-heading]')?.focus();
        return;
      }
      if (action === 'show-week') {
        selectedDay = editing = inspecting = repurposing = '';
      } else if (action === 'view-week' || action === 'view-all') {
        layout = action === 'view-week' ? 'week' : 'all';
        editing = inspecting = repurposing = '';
      } else if (action === 'filter') {
        filter = Object.hasOwn(filters,button.dataset.filter) ? button.dataset.filter : 'all';
        editing = inspecting = repurposing = '';
      } else if (action === 'edit') {
        editing = editing === id ? '' : id;
        repurposing = '';
      } else if (action === 'close-edit') {
        editing = '';
      } else if (action === 'inspect') {
        inspecting = inspecting === id ? '' : id;
      } else if (action === 'reserve') {
        repurposing = repurposing === id ? '' : id;
        editing = '';
      } else if (action === 'close-reserve') {
        repurposing = '';
      } else if (action === 'apply' || action === 'replan') {
        applying = true;
        draw();
        try {
          const result = await (action === 'apply' ? onApply?.(plan) : onReschedule?.(plan));
          if (result === false || result?.ok === false) throw new Error(result?.message || 'Не удалось сохранить расписание.');
          if (action === 'apply') {
            if (result?.agenda) plan = asPlan(result.agenda);
            monitor = true;
            layout = 'week';
            selectedDay = editing = inspecting = repurposing = '';
            selectedWeek = initialWeek();
            setFeedback('Расписание подтверждено.');
          }
        } catch (error) {
          setFeedback(error?.message || 'Не удалось сохранить расписание.',true);
        } finally {
          applying = false;
          draw();
          if (action === 'apply' && monitor) section.querySelector('h2')?.focus();
          else focusAction(action);
        }
        return;
      } else if (Object.hasOwn(statusLabels,action)) {
        const previous = plan.sessions.find(session => session.id === id);
        if (!previous || pending.has(id) || !canChangeStatus(previous)) return;
        pending.add(id);
        updateSessions(plan.sessions.map(session => session.id === id ? {...session,status:action} : session));
        draw();
        try {
          if (await onStatusChange?.(id,action) === false) throw new Error('Не удалось обновить занятие.');
          setFeedback(action === 'completed' ? 'Занятие отмечено выполненным.' : action === 'missed' ?
            'Пропуск отмечен. Это занятие можно восполнить из резерва.' : 'Занятие возвращено в план.');
        } catch (error) {
          updateSessions(plan.sessions.map(session => session.id === id ? previous : session));
          setFeedback(error?.message || 'Не удалось обновить занятие.',true);
        } finally {
          pending.delete(id);
          draw();
          const row = [...section.querySelectorAll('[data-tp-row]')].find(item => item.dataset.tpRow === id);
          row?.focus();
        }
        return;
      }
      draw();
      if (action === 'edit' && editing) section.querySelector('.tp-edit input')?.focus();
      else if (action === 'reserve' && repurposing) section.querySelector('.tp-reserve-form select')?.focus();
      else if (action === 'close-edit') focusAction('edit',id);
      else if (action === 'close-reserve') focusAction('reserve',id);
      else if (action === 'filter') section.querySelector('[data-tp-action="filter"][data-filter="' + filter + '"]')?.focus();
      else focusAction(action,id);
    });

    section.addEventListener('submit', async event => {
      const reserveForm = event.target.closest('[data-tp-reserve-form]');
      if (reserveForm) {
        event.preventDefault();
        if (!onUseReserve || applying) return;
        const choice = useReserve(plan,{id:reserveForm.dataset.tpReserveForm,activity:reserveForm.querySelector('[name="activity"]')?.value},
          {approvedSkills,busySessions:options.busySessions});
        if (choice.error) {
          setFeedback(choice.error,true);
          draw();
          return;
        }
        applying = true;
        draw();
        try {
          const result = await onUseReserve(choice.plan,choice.session);
          if (result === false || result?.ok === false) throw new Error(result?.message || 'Не удалось использовать резерв.');
          plan = asPlan(result?.agenda || choice.plan);
          repurposing = '';
          setFeedback('Занятие добавлено из резерва.');
        } catch (error) {
          setFeedback(error?.message || 'Не удалось использовать резерв.',true);
        } finally {
          applying = false;
          draw();
        }
        return;
      }
      const form = event.target.closest('[data-tp-edit-form]');
      if (!form) return;
      event.preventDefault();
      const session = plan.sessions.find(item => item.id === form.dataset.tpEditForm);
      if (!session || applying) return;
      const value = name => form.querySelector('[name="' + name + '"]').value;
      const result = editedSession(plan,session,{date:value('date'),time:value('time'),duration:value('duration'),format:value('format')});
      if (result.error) {
        let error = form.querySelector('.tp-edit-error');
        if (!error) {
          error = document.createElement('p');
          error.className = 'tp-edit-error';
          error.setAttribute('role','alert');
          form.append(error);
        }
        error.textContent = result.error;
        return;
      }
      const previous = plan;
      applying = true;
      try {
        updateSessions(plan.sessions.map(item => item.id === session.id ? result.session : item).sort(chronological));
        if (await onEdit?.(plan) === false) throw new Error('Не удалось изменить занятие.');
        editing = '';
        selectedWeek = weekOf(result.session.date);
        selectedDay = selectedDay ? result.session.date : '';
        setFeedback('Время занятия изменено.');
      } catch (error) {
        plan = previous;
        setFeedback(error?.message || 'Не удалось изменить занятие.',true);
      } finally {
        applying = false;
        draw();
        focusAction('edit',session.id);
      }
    });

    draw();
    return section;
  }

  window.TrackPlanner = {build,render,useReserve,normalizeAvailability,moscowDate,reviewedBudget,programCapacity,availableLessonMinutes,remainingLessonMinutes,balanceLabel,durationLabel,fitProgramHours};
})();
