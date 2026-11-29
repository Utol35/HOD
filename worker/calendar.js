const SCHEDULE_ACTIONS = new Set(['availability', 'reschedule']);
const LESSON_FORMATS = new Set(['online', 'offline']);
const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;

function calendarConflict(error) {
  return /calendar_conflict|UNIQUE constraint failed: crm_portal_lessons.workspace_id/i
    .test(String(error?.message || error?.cause?.message || ''));
}

function calendarId(ownerId) {
  return ownerId.startsWith('browser:') ? ownerId.slice(0, 72) : ownerId;
}

function protectedAgendaDate(track, timestamp, duration = 0) {
  const agenda = track?.agenda;
  const availability = agenda?.availability;
  if (!availability) return false;
  const start = new Date(Number(timestamp) + 180 * MINUTE);
  const end = new Date(start.getTime() + duration * MINUTE - (duration ? 1 : 0));
  return [start,end].some(day => {
    const date = day.toISOString().slice(0,10);
    const weekday = day.getUTCDay() || 7;
    if ((Array.isArray(availability.excludedDates) && availability.excludedDates.includes(date))
      || (Array.isArray(availability.protectedRestDates) && availability.protectedRestDates.includes(date))
      || (Array.isArray(availability.restDays) && availability.restDays.includes(weekday))) return true;
    const weeks = Number(agenda.weeks || track.weeks);
    if ((agenda.loadPlanId || track.loadPlanId) !== 'taper' || !Number.isInteger(weeks) || weeks < 2) return false;
    const offset = Math.floor((Date.parse(date + 'T00:00:00Z') - Date.parse(availability.startDate + 'T00:00:00Z')) / DAY);
    return offset >= (weeks - 1) * 7 && offset < weeks * 7;
  });
}

function publicReserveSlots(track) {
  const slots = track?.agenda?.reserveSlots;
  if (!Array.isArray(slots)) return [];
  return slots.filter(item => isObject(item) && isKey(item.id) && typeof item.date === 'string'
    && /^\d{4}-\d{2}-\d{2}$/.test(item.date) && typeof item.startAt === 'string' && Number.isFinite(Date.parse(item.startAt))
    && Number.isInteger(item.duration) && item.duration >= 15 && item.duration <= 240
    && ['available','used','protected'].includes(item.status)).map(item => ({
    id:item.id,date:item.date,startAt:new Date(item.startAt).toISOString(),duration:item.duration,kind:'reserve',status:item.status,
  }));
}

function publicAgenda(track, topics) {
  const items = Array.isArray(track.agenda) ? track.agenda : track.agenda?.sessions;
  if (!Array.isArray(items)) return [];
  const subjects = new Set(onlyKeys(track.subjectIds));
  const topicIds = new Set(topics.map(topic => topic.id));
  return items.filter(item => isObject(item) && isKey(item.id) && subjects.has(item.subjectId)
    && typeof item.title === 'string' && typeof item.startAt === 'string' && Number.isFinite(Date.parse(item.startAt))
    && Number.isInteger(item.duration) && item.duration > 0 && item.duration <= 240
    && (LESSON_FORMATS.has(item.format) || item.format === 'self')).map(item => ({
    id:item.id, title:item.title.slice(0, 180), startAt:new Date(item.startAt).toISOString(),
    ...(typeof item.date === 'string' && /^\d{4}-\d\d-\d\d$/.test(item.date) ? {date:item.date} : {}),
    duration:item.duration, format:item.format, subjectId:item.subjectId,
    topicIds:onlyKeys(item.topicIds).filter(id => topicIds.has(id)),
    status:['planned','scheduled','booked','completed','missed'].includes(item.status) ? item.status : 'planned',
    ...(isKey(item.lessonId) ? {lessonId:item.lessonId} : {}),
    ...(isKey(item.reserveSlotId) && ['catch_up','optional'].includes(item.reservePurpose)
      ? {reserveSlotId:item.reserveSlotId,reservePurpose:item.reservePurpose} : {}),
  }));
}

function scheduleLesson(state, input) {
  if (!isObject(input)) return null;
  const {trackId, tutorId, subjectId, duration} = input;
  const title = typeof input.title === 'string' ? input.title.trim() : '';
  const startAt = validLessonTime(input.startAt);
  const format = input.format ?? 'online';
  const topicIds = input.topicIds ?? [];
  const hasReserve = input.reserveSlotId !== undefined || input.reservePurpose !== undefined || input.skillRequestId !== undefined;
  if (![trackId, tutorId, subjectId].every(isKey) || !title || title.length > 180
    || !startAt || !Number.isInteger(duration) || duration < 15 || duration > 240
    || !LESSON_FORMATS.has(format) || !Array.isArray(topicIds) || topicIds.length > 100 || !topicIds.every(isKey)
    || (hasReserve && (!isKey(input.reserveSlotId) || !['catch_up','optional'].includes(input.reservePurpose)
      || (input.reservePurpose === 'optional' ? !isKey(input.skillRequestId) : input.skillRequestId !== undefined)))) return null;
  const track = findRecord(state.tracks, trackId);
  return {
    id: crypto.randomUUID(), track_id: trackId, student_id: track?.studentId,
    tutor_id: tutorId, subject_id: subjectId, title, start_at: startAt, duration,
    reserve_slot_id:hasReserve ? input.reserveSlotId : null, reserve_purpose:hasReserve ? input.reservePurpose : null,
    skill_request_id:hasReserve ? input.skillRequestId ?? null : null,
    format, topic_ids: JSON.stringify([...new Set(topicIds)]), created_at: new Date().toISOString(),
  };
}

async function bookLessons(db, ownerId, inputs, single = false) {
  if (!Array.isArray(inputs) || !inputs.length || inputs.length > 100) return errorJson('invalid_lesson', 400);
  const {state, revision} = await getWorkspace(db, ownerId);
  if (!state) return errorJson('workspace_not_saved', 409);
  const lessons = inputs.map(input => scheduleLesson(state, input));
  if (lessons.some(lesson => !lesson)) return errorJson('invalid_lesson', 400);
  const topicsByTrack = new Map();
  const reserved = new Set();
  const skillRequests = new Set();
  for (const lesson of lessons) {
    const assigned = assignedScope(state, lesson);
    if (!assigned) return errorJson('assignment_required', 409);
    const start = Date.parse(lesson.start_at);
    if (protectedAgendaDate(assigned.track,start,lesson.duration)) return errorJson('protected_rest',409);
    if (lesson.reserve_slot_id) {
      const slot = publicReserveSlots(assigned.track).find(item => item.id === lesson.reserve_slot_id);
      const key = lesson.track_id + '|' + lesson.reserve_slot_id;
      if (!slot || slot.status !== 'available' || slot.startAt !== lesson.start_at
        || slot.duration !== lesson.duration || start <= Date.now() || reserved.has(key)) return errorJson('reserve_unavailable',409);
      reserved.add(key);
    }
    const topicIds = JSON.parse(lesson.topic_ids);
    if (lesson.skill_request_id) {
      if (topicIds.length !== 1 || skillRequests.has(lesson.skill_request_id)) return errorJson('request_unavailable',409);
      skillRequests.add(lesson.skill_request_id);
    }
    if (topicIds.length) {
      if (!topicsByTrack.has(lesson.track_id)) {
        const extra = await approvedSkills(db, ownerId, lesson.track_id, lesson.student_id);
        topicsByTrack.set(lesson.track_id, new Map(allowedTrackTopics(state, assigned.track, extra).map(topic => [topic.id,topic.subjectId])));
      }
      const available = topicsByTrack.get(lesson.track_id);
      if (topicIds.some(id => available.get(id) !== lesson.subject_id)) return errorJson('invalid_topic', 400);
    }
  }

  try {
    const data = JSON.stringify(lessons);
    const insert = db.prepare(`
      INSERT INTO crm_portal_lessons (id, workspace_id, track_id, student_id, tutor_id, subject_id, title,
        start_at, duration, format, topic_ids, created_at, reserve_slot_id, reserve_purpose, skill_request_id)
      SELECT json_extract(value, '$.id'), ?1, json_extract(value, '$.track_id'), json_extract(value, '$.student_id'),
        json_extract(value, '$.tutor_id'), json_extract(value, '$.subject_id'), json_extract(value, '$.title'),
        json_extract(value, '$.start_at'), json_extract(value, '$.duration'), json_extract(value, '$.format'),
        json_extract(value, '$.topic_ids'), json_extract(value, '$.created_at'),
        json_extract(value, '$.reserve_slot_id'), json_extract(value, '$.reserve_purpose'), json_extract(value, '$.skill_request_id')
      FROM json_each(?3)
      WHERE EXISTS (SELECT 1 FROM crm_workspace WHERE user_id = ?1 AND revision = ?2)
        AND NOT EXISTS (
          SELECT 1 FROM json_each(?3) AS requested
          WHERE json_extract(requested.value, '$.skill_request_id') IS NOT NULL AND NOT EXISTS (
            SELECT 1 FROM crm_skill_requests AS skill WHERE skill.workspace_id = ?1 AND skill.status = 'approved' AND skill.lesson_id IS NULL
              AND skill.id = json_extract(requested.value, '$.skill_request_id')
              AND skill.track_id = json_extract(requested.value, '$.track_id')
              AND skill.student_id = json_extract(requested.value, '$.student_id')
              AND skill.subject_id = json_extract(requested.value, '$.subject_id')
              AND skill.topic_id = json_extract(json_extract(requested.value, '$.topic_ids'), '$[0]')
          )
        )
    `).bind(ownerId, revision, data);
    let result;
    if (skillRequests.size) {
      const link = db.prepare(`
        UPDATE crm_skill_requests AS request SET lesson_id = lesson.id
        FROM crm_portal_lessons AS lesson
        WHERE request.workspace_id = ?1 AND lesson.workspace_id = ?1 AND request.id = lesson.skill_request_id
          AND request.lesson_id IS NULL AND lesson.id IN (SELECT json_extract(value, '$.id') FROM json_each(?2))
      `).bind(ownerId,data);
      [result] = await db.batch([insert,link]);
    } else {
      result = await insert.run();
    }
    if (result.meta.changes !== lessons.length) return errorJson(skillRequests.size ? 'request_unavailable' : 'workspace_changed',409);
    return json(single ? {lesson:lessonDto(lessons[0])} : {lessons:lessons.map(lessonDto)}, 201);
  } catch (error) {
    if (calendarConflict(error)) return errorJson('calendar_conflict', 409);
    throw error;
  }
}

async function scheduleScope(db, lessonId, actor) {
  if (!isKey(lessonId)) return {error:errorJson('invalid_lesson', 400)};
  const ownerIds = actor.ownerIds ?? [actor.workspace_id];
  const row = await db.prepare(`
    SELECT lesson.*, EXISTS (SELECT 1 FROM crm_portal_reports WHERE lesson_id = lesson.id) AS reported
    FROM crm_portal_lessons AS lesson WHERE lesson.id = ?1
      AND lesson.workspace_id IN (SELECT value FROM json_each(?2))
  `).bind(lessonId, JSON.stringify(ownerIds)).first();
  if (!row || (actor.role === 'tutor' && row.tutor_id !== actor.tutor_id)
    || ((actor.role === 'student' || actor.role === 'parent')
      && (row.student_id !== actor.student_id || (actor.track_id && row.track_id !== actor.track_id)))) {
    return {error:errorJson('lesson_not_found', 404)};
  }
  const {state, revision} = await getWorkspace(db, row.workspace_id);
  const track = state && assignedScope(state,row)?.track;
  if (!track || row.cancelled_at || row.reported) {
    return {error:errorJson('lesson_unavailable', 409)};
  }
  return {row,state,revision,track};
}

async function scheduleAvailability(db, row, input, track) {
  const now = Date.now();
  const rawFrom = input.from === undefined ? now : Date.parse(validLessonTime(input.from) || '');
  const rawTo = input.to === undefined ? rawFrom + 7 * DAY : Date.parse(validLessonTime(input.to) || '');
  if (!Number.isFinite(rawFrom) || !Number.isFinite(rawTo) || rawTo <= Math.max(rawFrom, now) || rawTo - rawFrom > 14 * DAY) {
    return errorJson('invalid_range', 400);
  }
  const from = Math.max(rawFrom, now);
  const {results:busy} = await db.prepare(`
    SELECT start_ms, end_ms FROM crm_active_calendar WHERE calendar_id = ?1 AND id != ?2
      AND (tutor_id = ?3 OR student_id = ?4) AND start_ms < ?5 AND end_ms > ?6
    ORDER BY start_ms
  `).bind(calendarId(row.workspace_id), row.id, row.tutor_id, row.student_id, rawTo, from).all();

  const slots = [];
  const halfHour = 30 * MINUTE;
  const length = row.duration * MINUTE;
  for (let start = Math.ceil(from / halfHour) * halfHour; start + length <= rawTo; start += halfHour) {
    const moscowMinute = (start / MINUTE + 180) % (24 * 60);
    if (moscowMinute < 9 * 60 || moscowMinute + row.duration > 21 * 60) continue;
    if (protectedAgendaDate(track,start,row.duration)) continue;
    if (busy.some(window => window.start_ms < start + length && window.end_ms > start)) continue;
    slots.push({startAt:new Date(start).toISOString(),duration:row.duration});
  }
  return json({slots,duration:row.duration});
}

async function scheduleAction(db, actor, input) {
  const {row,state,revision,track,error} = await scheduleScope(db, input.id, actor);
  if (error) return error;
  if (input.action === 'availability') return scheduleAvailability(db, row, input, track);
  const startAt = validLessonTime(input.startAt);
  if (!startAt || Date.parse(startAt) <= Date.now()) return errorJson('invalid_lesson', 400);
  if (protectedAgendaDate(track,Date.parse(startAt),row.duration)) return errorJson('protected_rest',409);
  const expected = input.expectedStartAt === undefined ? row.start_at : validLessonTime(input.expectedStartAt);
  if (!expected) return errorJson('invalid_lesson', 400);
  try {
    const lesson = await db.prepare(`
      UPDATE crm_portal_lessons AS lesson SET start_at = ?1
      WHERE id = ?2 AND workspace_id = ?3 AND start_at = ?4 AND cancelled_at IS NULL
        AND NOT EXISTS (SELECT 1 FROM crm_portal_reports WHERE lesson_id = ?2)
        AND EXISTS (SELECT 1 FROM crm_workspace WHERE user_id = ?3 AND revision = ?5)
        AND (?6 IS NULL OR EXISTS (
          SELECT 1 FROM crm_portal_invites AS invite WHERE invite.id = ?6 AND invite.workspace_id = ?3
            AND invite.revoked_at IS NULL AND (
              (invite.role = 'tutor' AND invite.tutor_id = lesson.tutor_id)
              OR (invite.role IN ('student', 'parent') AND invite.track_id = lesson.track_id AND invite.student_id = lesson.student_id)
            )
        ))
      RETURNING *
    `).bind(startAt, row.id, row.workspace_id, expected, revision, actor.inviteId ?? null).first();
    if (!lesson) return errorJson('lesson_unavailable', 409);
    return json({lesson:actor.role === 'admin' ? lessonDto(lesson) : publicLesson(state, lesson)});
  } catch (error) {
    if (calendarConflict(error)) return errorJson('calendar_conflict', 409);
    throw error;
  }
}
