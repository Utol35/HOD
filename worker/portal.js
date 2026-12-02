const PORTAL_ROLES = new Set(['student', 'parent', 'tutor']);
const REPORT_FIELDS = ['summary', 'strengths', 'improvements', 'homework', 'homeworkReason'];
const LESSONS_QUERY = `
  SELECT lesson.*, report.content AS report_content, report.updated_at AS report_updated_at
  FROM crm_portal_lessons AS lesson
  LEFT JOIN crm_portal_reports AS report ON report.lesson_id = lesson.id
  WHERE lesson.workspace_id = ?1
`;

const revokeRemovedInviteScopes = `
  UPDATE crm_portal_invites AS invite SET revoked_at = ?3
  WHERE workspace_id = ?1 AND revoked_at IS NULL
    AND EXISTS (SELECT 1 FROM crm_workspace WHERE user_id = ?1 AND write_token = ?2)
    AND (
      (invite.role = 'tutor' AND NOT EXISTS (
        SELECT 1 FROM json_each(?4, '$.tutors') AS tutor
        WHERE json_extract(tutor.value, '$.id') = invite.tutor_id
      ))
      OR (invite.role != 'tutor' AND (
        NOT EXISTS (
          SELECT 1 FROM json_each(?4, '$.tracks') AS track
          WHERE json_extract(track.value, '$.id') = invite.track_id
            AND json_extract(track.value, '$.studentId') = invite.student_id
        )
        OR NOT EXISTS (
          SELECT 1 FROM json_each(?4, '$.students') AS student
          WHERE json_extract(student.value, '$.id') = invite.student_id
        )
      ))
    )
`;

function inviteDto(row) {
  return {
    id: row.id, role: row.role, studentId: row.student_id, trackId: row.track_id,
    tutorId: row.tutor_id, createdAt: row.created_at, revokedAt: row.revoked_at, openedAt:row.opened_at,
  };
}

function lessonDto(row) {
  return {
    id: row.id, trackId: row.track_id, tutorId: row.tutor_id, studentId: row.student_id,
    subjectId: row.subject_id, title: row.title, startAt: row.start_at, duration: row.duration,
    status: row.cancelled_at ? 'cancelled' : row.report_content ? 'completed' : 'scheduled',
    createdAt: row.created_at, format:row.format || 'online', topicIds:JSON.parse(row.topic_ids || '[]'),
    ...(row.reserve_slot_id ? {reserveSlotId:row.reserve_slot_id,reservePurpose:row.reserve_purpose} : {}),
    ...(row.skill_request_id ? {skillRequestId:row.skill_request_id} : {}),
  };
}

function reportDto(row) {
  if (!row.report_content) return null;
  return {
    lessonId: row.id, trackId: row.track_id, studentId: row.student_id, tutorId: row.tutor_id,
    ...JSON.parse(row.report_content), updatedAt: row.report_updated_at,
  };
}

function errorJson(error, status) {
  return json({error}, status);
}

function findRecord(list, id) {
  return list?.find(item => item.id === id);
}

function onlyKeys(items) {
  return Array.isArray(items) ? items.filter(isKey) : [];
}

function subjectInfo(state, id) {
  const source = findRecord(state.customSubjects, id) || PORTAL_SUBJECTS.get(id);
  return {id, name: source?.name || id, color: source?.color || '#6258d9'};
}

function assignedScope(state, lesson) {
  const track = findRecord(state.tracks, lesson.track_id);
  const learner = findRecord(state.students, lesson.student_id);
  const tutor = findRecord(state.tutors, lesson.tutor_id);
  if (!track || !learner || !tutor || track.studentId !== learner.id
    || !onlyKeys(track.subjectIds).includes(lesson.subject_id)
    || !onlyKeys(tutor.subjectIds).includes(lesson.subject_id)
    || !isObject(track.assigned) || !Object.hasOwn(track.assigned, lesson.subject_id)
    || track.assigned[lesson.subject_id] !== tutor.id) return null;
  return {track, learner, tutor};
}

function allowedTrackTopics(state, track, extraTopicIds = []) {
  const subjectIds = new Set(onlyKeys(track.subjectIds));
  const catalog = new Map(state.topics.map(topic => [topic.id,topic]));
  return [...new Set([...onlyKeys(track.topicIds), ...extraTopicIds])].flatMap(id => {
    const topic = catalog.get(id);
    if (!topic || !subjectIds.has(topic.subjectId)) return [];
    const change = track.topicOverrides?.[id];
    return [isObject(change) ? {...topic,
      ...(Number.isFinite(change.hours) && change.hours > 0 && change.hours <= 200 ? {hours:change.hours} : {}),
      ...(typeof change.optional === 'boolean' ? {optional:change.optional} : {}),
    } : topic];
  });
}

function trackProgress(state, track, reportRows, extraTopicIds = []) {
  const done = new Set(onlyKeys(track.checked));
  reportRows.forEach(row => {
    if (row.cancelled_at || row.track_id !== track.id || row.student_id !== track.studentId) return;
    const report = reportDto(row);
    for (const id of onlyKeys(report?.completedTopicIds)) done.add(id);
  });

  const included = new Set(onlyKeys(track.topicIds));
  const topics = allowedTrackTopics(state, track, extraTopicIds).map(topic => ({
    id: topic.id, subjectId: topic.subjectId, name: topic.name,
    description: typeof topic.description === 'string' ? topic.description : '',
    hours: topic.hours, level: typeof topic.level === 'string' ? topic.level : '', completed: done.has(topic.id),
    ...(isKey(topic.careerId) ? {careerId:topic.careerId, careerSkills:onlyKeys(topic.careerSkills),
      prerequisites:onlyKeys(topic.prerequisites)} : {}),
    ...(topic.optional === true || !included.has(topic.id) ? {optional:true} : {}),
  }));
  const mandatory = topics.filter(topic => !topic.optional);
  const completed = mandatory.filter(topic => topic.completed);
  const totalHours = mandatory.reduce((sum, topic) => sum + topic.hours, 0);
  const completedHours = completed.reduce((sum, topic) => sum + topic.hours, 0);

  return {
    topics, completedTopicIds: topics.filter(topic => topic.completed).map(topic => topic.id),
    progress: {
      completedTopics: completed.length,
      totalTopics: mandatory.length,
      completedHours: Math.round(completedHours * 100) / 100,
      totalHours: Math.round(totalHours * 100) / 100,
      percent: mandatory.length ? Math.round(completed.length * 100 / mandatory.length) : 0,
    },
  };
}

function publicPerson(person) {
  return {id: person.id, name: typeof person.name === 'string' ? person.name : ''};
}

function publicTrackGoal(track) {
  if (typeof track.goal !== 'string') return '';
  return track.goal.replace(/https?:\/\/\S+|www\.\S+|[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:\+?\d[\d ()-]{7,}\d)|@[\w-]+/gi,'')
    .replace(/[\x00-\x1f\x7f]+/g,' ').replace(/\s{2,}/g,' ').trim().slice(0,240);
}

function publicLesson(state, row) {
  const {id, title, subjectId, startAt, duration, status, format, topicIds, reserveSlotId, reservePurpose} = lessonDto(row);
  return {id, title, subjectId, subjectName: subjectInfo(state, subjectId).name, startAt, duration, status, format, topicIds,
    ...(reserveSlotId ? {reserveSlotId,reservePurpose} : {})};
}

function portalCookieRequired() {
  return errorJson('browser_session_required', 401);
}

function portalRequestError(request, url, env) {
  if (request.method !== 'GET' && request.method !== 'POST') {
    return json({error:'method_not_allowed'}, 405, {Allow:'GET, POST'});
  }
  if (!sameOrigin(request, url)) return errorJson('forbidden', 403);
  if (!env.DB) return errorJson('storage_unavailable', 503);
  if (request.method === 'POST' && request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    return errorJson('json_required', 415);
  }
  return null;
}

async function adminPortal(request, url, env) {
  const requestError = portalRequestError(request, url, env);
  if (requestError) return requestError;
  const db = env.DB;
  try {
    const browser = await browserSession(request, db);
    if (!browser) return portalCookieRequired();
    const admin = requestedAdmin(request);
    if (!admin) return errorJson('invalid_profile', 403);
    const ownerId = adminWorkspaceId(browser, admin.id);
    if (request.method === 'GET') {
      const [invites, lessons, skills, choices] = await db.batch([
        db.prepare('SELECT * FROM crm_portal_invites WHERE workspace_id = ? ORDER BY created_at DESC, id').bind(ownerId),
        db.prepare(LESSONS_QUERY + ' ORDER BY lesson.start_at DESC, lesson.id').bind(ownerId),
        db.prepare('SELECT ' + SKILL_FIELDS + ' FROM crm_skill_requests WHERE workspace_id = ? ORDER BY created_at DESC, id').bind(ownerId),
        db.prepare('SELECT * FROM crm_skill_choices WHERE workspace_id = ? ORDER BY updated_at DESC, track_id').bind(ownerId),
      ]);
      return json({
        invites: invites.results.map(inviteDto),
        lessons: lessons.results.map(lessonDto),
        reports: lessons.results.map(reportDto).filter(Boolean),
        skillRequests: skills.results.map(skillDto),
        skillChoices: choices.results.map(skillChoiceDto),
      });
    }

    const {status, payload} = await readJson(request);
    if (status) return errorJson(status === 413 ? 'payload_too_large' : 'invalid_request', status);
    if (!isObject(payload)) return errorJson('invalid_request', 400);
    switch (payload.action) {
      case 'student_link':
        return await ensureStudentLink(db,ownerId,browser.token,payload);
      case 'invite':
        return await createInvite(db, ownerId, payload);
      case 'revoke':
        return await revokeInvite(db, ownerId, payload.id);
      case 'lesson':
        return await bookLessons(db, ownerId, [payload], true);
      case 'book_lessons':
        return await bookLessons(db, ownerId, payload.lessons);
      case 'cancel':
        return await cancelLesson(db, ownerId, payload.id);
      case 'availability':
      case 'reschedule':
        return await scheduleAction(db, {role:'admin',workspace_id:ownerId}, payload);
      case 'resolve_skill':
        return await resolveSkill(db, ownerId, payload);
      default:
        return errorJson('invalid_action', 400);
    }
  } catch {
    console.error('Admin portal database operation failed', request.method);
    return errorJson('storage_unavailable', 503);
  }
}

async function ensureStudentLink(db,ownerId,secret,input) {
  const {state,revision} = await getWorkspace(db,ownerId);
  const track = state && findRecord(state.tracks,input.trackId);
  if (!track?.agenda || !findRecord(state.students,track.studentId)) return errorJson('scope_not_found',404);
  const active = () => db.prepare("SELECT * FROM crm_portal_invites WHERE workspace_id=? AND track_id=? AND student_id=? AND role='student' AND id LIKE 'auto-%' AND revoked_at IS NULL LIMIT 1").bind(ownerId,track.id,track.studentId).first();
  const tokenFor = id => tokenHash(JSON.stringify([secret,ownerId,id]));
  let invite = await active();
  if (!invite) {
    const id = 'auto-' + crypto.randomUUID();
    const hash = await tokenHash(await tokenFor(id));
    await db.prepare(`INSERT INTO crm_portal_invites(id,workspace_id,role,student_id,track_id,token_hash,created_at)
      SELECT ?1,?2,'student',?3,?4,?5,?6 WHERE EXISTS(SELECT 1 FROM crm_workspace WHERE user_id=?2 AND revision=?7)
      AND NOT EXISTS(SELECT 1 FROM crm_portal_invites WHERE workspace_id=?2 AND student_id=?3 AND track_id=?4 AND role='student' AND id LIKE 'auto-%' AND revoked_at IS NULL)`)
      .bind(id,ownerId,track.studentId,track.id,hash,new Date().toISOString(),revision).run();
    invite = await active();
  }
  if (!invite) return errorJson('workspace_changed',409);
  return json({invite:inviteDto(invite),token:await tokenFor(invite.id)});
}

async function createInvite(db, ownerId, input) {
  if (!PORTAL_ROLES.has(input.role)) return errorJson('invalid_role', 400);
  const isTutor = input.role === 'tutor';
  if (isTutor ? !isKey(input.tutorId) : !isKey(input.studentId) || !isKey(input.trackId)) return errorJson('invalid_scope', 400);
  const {state, revision} = await getWorkspace(db, ownerId);
  if (!state) return errorJson('workspace_not_saved', 409);

  if (isTutor) {
    if (!findRecord(state.tutors, input.tutorId)) return errorJson('scope_not_found', 404);
  } else {
    const track = findRecord(state.tracks, input.trackId);
    if (track?.studentId !== input.studentId || !findRecord(state.students, input.studentId)) return errorJson('scope_not_found', 404);
  }

  const token = hex(crypto.getRandomValues(new Uint8Array(32)));
  const hash = await tokenHash(token);
  const invite = {
    id: crypto.randomUUID(), role: input.role, student_id: isTutor ? null : input.studentId,
    track_id: isTutor ? null : input.trackId, tutor_id: isTutor ? input.tutorId : null,
    created_at: new Date().toISOString(), revoked_at: null,
  };
  const result = await db.prepare(`
    INSERT INTO crm_portal_invites (id, workspace_id, role, student_id, track_id, tutor_id, token_hash, created_at)
    SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8
    WHERE EXISTS (SELECT 1 FROM crm_workspace WHERE user_id = ?2 AND revision = ?9)
  `).bind(invite.id, ownerId, invite.role, invite.student_id, invite.track_id, invite.tutor_id, hash, invite.created_at, revision).run();
  if (result.meta.changes !== 1) return errorJson('workspace_changed', 409);
  return json({invite: inviteDto(invite), token}, 201);
}

async function revokeInvite(db, ownerId, id) {
  if (!isKey(id)) return errorJson('invalid_invite', 400);
  const row = await db.prepare(`
    UPDATE crm_portal_invites SET revoked_at = COALESCE(revoked_at, ?3)
    WHERE workspace_id = ?1 AND id = ?2 RETURNING *
  `).bind(ownerId, id, new Date().toISOString()).first();
  return row ? json({invite:inviteDto(row)}) : errorJson('invite_not_found', 404);
}

function validLessonTime(input) {
  if (typeof input !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d(?:\.\d{1,3})?)?(?:Z|[+-]\d\d:\d\d)$/.test(input)) return null;
  const timestamp = Date.parse(input);
  const maxOffset = 2 * 366 * 24 * 60 * 60 * 1000;
  return Number.isFinite(timestamp) && Math.abs(timestamp - Date.now()) <= maxOffset ? new Date(timestamp).toISOString() : null;
}

async function cancelLesson(db, ownerId, id) {
  if (!isKey(id)) return errorJson('invalid_lesson', 400);
  const row = await db.prepare(`
    UPDATE crm_portal_lessons SET cancelled_at = COALESCE(cancelled_at, ?3)
    WHERE workspace_id = ?1 AND id = ?2
      AND NOT EXISTS (SELECT 1 FROM crm_portal_reports WHERE lesson_id = ?2)
    RETURNING *
  `).bind(ownerId, id, new Date().toISOString()).first();
  if (row) return json({lesson:lessonDto(row)});
  const exists = await db.prepare('SELECT 1 FROM crm_portal_lessons WHERE workspace_id = ? AND id = ?').bind(ownerId, id).first();
  return exists ? errorJson('lesson_already_reported', 409) : errorJson('lesson_not_found', 404);
}

async function cabinetPortal(request, url, env) {
  const requestError = portalRequestError(request, url, env);
  if (requestError) return requestError;
  const token = request.headers.get('Authorization')?.match(/^Bearer ([a-f0-9]{64})$/i)?.[1];
  if (!token) return errorJson('invalid_invite', 401);
  const db = env.DB;
  try {
    const hash = await tokenHash(token);
    const invite = await db.prepare('SELECT * FROM crm_portal_invites WHERE token_hash = ? AND revoked_at IS NULL')
      .bind(hash).first();
    if (!invite) return errorJson('invalid_invite', 401);
    const snapshot = await getWorkspace(db, invite.workspace_id);
    if (!snapshot.state) return errorJson('scope_not_found', 404);

    if (request.method === 'GET') {
      if (invite.role === 'student' && !invite.opened_at) {
        await db.prepare('UPDATE crm_portal_invites SET opened_at=? WHERE id=? AND opened_at IS NULL').bind(new Date().toISOString(),invite.id).run();
      }
      return invite.role === 'tutor'
        ? await readTutorCabinet(db, invite, snapshot.state)
        : await readLearnerCabinet(db, invite, snapshot.state);
    }
    const {status, payload} = await readJson(request);
    if (status) return errorJson(status === 413 ? 'payload_too_large' : 'invalid_request', status);
    if (!isObject(payload)) return errorJson('invalid_request', 400);
    const actor = {...invite,inviteId:invite.id};
    if (SCHEDULE_ACTIONS.has(payload.action)) return await scheduleAction(db, actor, payload);
    if (payload.action === 'request_skills') return await requestSkills(db, actor, snapshot, payload);
    if (payload.action === 'choose_skill') return await chooseSkill(db, actor, snapshot, payload);
    if (invite.role !== 'tutor') return errorJson('forbidden', 403);
    return await saveTutorReport(db, invite, snapshot, payload);
  } catch {
    console.error('Cabinet database operation failed', request.method);
    return errorJson('storage_unavailable', 503);
  }
}

async function readLearnerCabinet(db, invite, state) {
  const track = findRecord(state.tracks, invite.track_id);
  const learner = findRecord(state.students, invite.student_id);
  if (!track || !learner || track.studentId !== learner.id) return errorJson('scope_not_found', 404);

  const {results:rows} = await db.prepare(LESSONS_QUERY + `
    AND lesson.track_id = ?2 AND lesson.student_id = ?3
    ORDER BY lesson.start_at, lesson.id
  `).bind(invite.workspace_id, track.id, learner.id).all();
  const [skills, skillChoice] = await Promise.all([
    learnerSkillRequests(db, invite.workspace_id, track.id, learner.id),
    learnerSkillChoice(db, invite.workspace_id, track.id, learner.id),
  ]);
  const approved = skills.filter(item => item.status === 'approved').map(item => item.topic_id);
  const {topics, completedTopicIds, progress} = trackProgress(state, track, rows, approved);
  const newest = rows.filter(row => row.report_content && !row.cancelled_at)
    .sort((first, second) => second.report_updated_at.localeCompare(first.report_updated_at))[0];
  const latestReport = newest ? reportDto(newest) : null;

  return json({
    role: invite.role,
    learner: publicPerson(learner),
    track: {
      id: track.id, name: typeof track.name === 'string' ? track.name : '',
      goal:publicTrackGoal(track),
      programId: isKey(track.programId) ? track.programId : null,
      weeks: Number(track.weeks) || 0, weeklyHours: Number(track.weeklyHours) || 0,
      subjects: onlyKeys(track.subjectIds).map(id => subjectInfo(state, id)),
      topics, completedTopicIds, agenda:publicAgenda(track, topics), reserveSlots:publicReserveSlots(track),
    },
    lessons: rows.map(row => {
      const tutor = findRecord(state.tutors, row.tutor_id);
      return {...publicLesson(state, row), tutor: tutor ? publicPerson(tutor) : null};
    }),
    progress,
    skillRequests:skills.map(skillDto),
    skillOptions:skillOptions(state, track),
    skillChoice,
    homework: latestReport ? {
      task: latestReport.homework, reason: latestReport.homeworkReason,
      lessonTitle: newest.title, date: newest.start_at,
    } : null,
  });
}

async function readTutorCabinet(db, invite, state) {
  const tutor = findRecord(state.tutors, invite.tutor_id);
  if (!tutor) return errorJson('scope_not_found', 404);
  const {results:rows} = await db.prepare(LESSONS_QUERY + `
    AND lesson.tutor_id = ?2 ORDER BY lesson.start_at, lesson.id
  `).bind(invite.workspace_id, tutor.id).all();
  const scopes = rows.map(row => ({row, scope:assignedScope(state, row)})).filter(item => item.scope);
  const targets = [...new Set(scopes.map(({scope}) => scope.track.id))];
  const {results:reports} = targets.length
    ? await db.prepare(LESSONS_QUERY + ` AND report.lesson_id IS NOT NULL AND lesson.cancelled_at IS NULL
      AND lesson.track_id IN (SELECT value FROM json_each(?2))
    `).bind(invite.workspace_id, JSON.stringify(targets)).all()
    : {results:[]};
  const {results:skills} = targets.length
    ? await db.prepare(`
      SELECT ${SKILL_FIELDS} FROM crm_skill_requests WHERE workspace_id = ?1 AND status = 'approved'
        AND track_id IN (SELECT value FROM json_each(?2))
    `).bind(invite.workspace_id, JSON.stringify(targets)).all()
    : {results:[]};

  const progressByTrack = new Map();
  const lessons = scopes.map(({row, scope:{track, learner}}) => {
    if (!progressByTrack.has(track.id)) {
      const approved = skills.filter(item => item.track_id === track.id && item.student_id === learner.id).map(item => item.topic_id);
      progressByTrack.set(track.id, trackProgress(state, track, reports, approved));
    }
    const {topics, progress} = progressByTrack.get(track.id);
    return {
      ...publicLesson(state, row), learner: {
        ...publicPerson(learner),
        learningProfile: typeof learner.learningProfile === 'string' ? learner.learningProfile.trim().slice(0, 500) : '',
      },
      track: {id: track.id, name: typeof track.name === 'string' ? track.name : ''},
      topics: topics.filter(topic => topic.subjectId === row.subject_id),
      report: reportDto(row), progress,
    };
  });
  return json({role:'tutor', tutor:publicPerson(tutor), lessons});
}

function tutorReportInput(payload) {
  if (!isObject(payload) || !isKey(payload.lessonId) || !Array.isArray(payload.completedTopicIds)
    || payload.completedTopicIds.length > MAX_RECORDS || !payload.completedTopicIds.every(isKey)) return null;
  const completedTopicIds = [...new Set(payload.completedTopicIds)];
  const report = {completedTopicIds};
  for (const field of REPORT_FIELDS) {
    if (typeof payload[field] !== 'string') return null;
    const text = payload[field].trim();
    if (!text || text.length > 3000) return null;
    report[field] = text;
  }
  return report;
}

async function saveTutorReport(db, invite, snapshot, payload, access = 'invite') {
  const report = tutorReportInput(payload);
  if (!report) return errorJson('invalid_report', 400);
  const lesson = await db.prepare(`
    SELECT * FROM crm_portal_lessons WHERE workspace_id = ? AND tutor_id = ? AND id = ?
  `).bind(invite.workspace_id, invite.tutor_id, payload.lessonId).first();
  if (!lesson) return errorJson('lesson_not_found', 404);
  const scope = assignedScope(snapshot.state, lesson);
  if (!scope || lesson.cancelled_at) return errorJson('lesson_unavailable', 409);

  const approved = await approvedSkills(db, invite.workspace_id, scope.track.id, scope.learner.id);
  const allowed = new Set(allowedTrackTopics(snapshot.state, scope.track, approved)
    .filter(topic => topic.subjectId === lesson.subject_id)
    .map(topic => topic.id));
  if (report.completedTopicIds.some(id => !allowed.has(id))) return errorJson('invalid_topic', 400);

  const timestamp = new Date().toISOString();
  const content = JSON.stringify(report);
  const result = await db.prepare(`
    INSERT INTO crm_portal_reports (lesson_id, content, updated_at)
    SELECT ?1, ?2, ?3
    WHERE EXISTS (
      SELECT 1 FROM crm_portal_lessons AS lesson
      JOIN crm_workspace AS workspace ON workspace.user_id = lesson.workspace_id
      WHERE lesson.id = ?1 AND lesson.cancelled_at IS NULL AND workspace.revision = ?5
      AND lesson.workspace_id = ?6 AND lesson.tutor_id = ?7
      AND (?4 IS NULL OR EXISTS (
        SELECT 1 FROM crm_portal_invites AS invite
        WHERE invite.workspace_id = workspace.user_id AND invite.id = ?4 AND invite.revoked_at IS NULL
        AND invite.role = 'tutor' AND invite.tutor_id = lesson.tutor_id
      ))
    )
    ON CONFLICT(lesson_id) DO UPDATE SET content = excluded.content, updated_at = excluded.updated_at
  `).bind(lesson.id, content, timestamp, access === 'browser-profile' ? null : invite.id,
    snapshot.revision, invite.workspace_id, invite.tutor_id).run();
  if (result.meta.changes !== 1) return errorJson('lesson_unavailable', 409);
  return json({report:reportDto({...lesson, report_content:content, report_updated_at:timestamp})});
}
