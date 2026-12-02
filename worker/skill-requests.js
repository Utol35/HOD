const SKILL_FIELDS = 'id, workspace_id, track_id, student_id, topic_id, subject_id, title, hours, note, status, created_at, resolved_at, lesson_id';

function skillDto(row) {
  return {
    id:row.id, trackId:row.track_id, studentId:row.student_id, topicId:row.topic_id,
    subjectId:row.subject_id, title:row.title, hours:row.hours, note:row.note,
    status:row.status, createdAt:row.created_at, resolvedAt:row.resolved_at, lessonId:row.lesson_id,
  };
}

async function learnerSkillRequests(db, ownerId, trackId, studentId) {
  const {results} = await db.prepare(`
    SELECT ${SKILL_FIELDS} FROM crm_skill_requests WHERE workspace_id = ? AND track_id = ? AND student_id = ?
    ORDER BY created_at DESC, id
  `).bind(ownerId, trackId, studentId).all();
  return results;
}

async function approvedSkills(db, ownerId, trackId, studentId) {
  return (await learnerSkillRequests(db, ownerId, trackId, studentId)).filter(row => row.status === 'approved').map(row => row.topic_id);
}

function skillOptions(state, track) {
  const subjects = new Set(onlyKeys(track.subjectIds));
  const configured = new Map(allowedTrackTopics(state,track).map(topic => [topic.id,topic]));
  return state.topics.filter(topic => subjects.has(topic.subjectId)).map(item => {
    const topic = configured.get(item.id) || item;
    const subject = subjectInfo(state, topic.subjectId);
    return {
      id:topic.id, subjectId:topic.subjectId, name:topic.name, hours:topic.hours,
      description:typeof topic.description === 'string' ? topic.description : '',
      level:typeof topic.level === 'string' ? topic.level : '',
      subjectName:subject.name, color:subject.color, optional:topic.optional === true,
    };
  });
}

async function requestSkills(db, actor, snapshot, input) {
  const {state, revision} = snapshot;
  if (!state || !actor.student_id || !['student','parent'].includes(actor.role)) return errorJson('forbidden', 403);
  if (!isKey(input.trackId) || !Array.isArray(input.topicIds) || !input.topicIds.length
    || input.topicIds.length > 30 || !input.topicIds.every(isKey)) return errorJson('invalid_request', 400);
  const note = input.note === undefined ? '' : typeof input.note === 'string' ? input.note.trim() : null;
  if (note === null || note.length > 1500) return errorJson('invalid_request', 400);
  const track = findRecord(state.tracks, input.trackId);
  const learner = findRecord(state.students, actor.student_id);
  if (!track || !learner || track.studentId !== learner.id || (actor.track_id && actor.track_id !== track.id)) {
    return errorJson('scope_not_found', 404);
  }
  const selected = [...new Set(input.topicIds)];
  const options = new Map(skillOptions(state, track).map(option => [option.id, option]));
  if (selected.some(id => !options.has(id))) return errorJson('invalid_topic', 400);
  const items = selected.map(id => ({id:crypto.randomUUID(),topicId:id,subjectId:options.get(id).subjectId,
    title:options.get(id).name,hours:options.get(id).hours}));
  const time = new Date().toISOString();

  await db.prepare(`
    INSERT INTO crm_skill_requests (id, workspace_id, track_id, student_id, topic_id, subject_id,
      title, hours, note, status, created_at)
    SELECT json_extract(value, '$.id'), ?1, ?2, ?3, json_extract(value, '$.topicId'),
      json_extract(value, '$.subjectId'), json_extract(value, '$.title'), json_extract(value, '$.hours'),
      ?4, 'pending', ?5
    FROM json_each(?6)
    WHERE EXISTS (SELECT 1 FROM crm_workspace WHERE user_id = ?1 AND revision = ?7)
      AND (?8 IS NULL OR EXISTS (
        SELECT 1 FROM crm_portal_invites WHERE id = ?8 AND workspace_id = ?1 AND track_id = ?2
        AND student_id = ?3 AND role IN ('student','parent') AND revoked_at IS NULL
      ))
    ON CONFLICT(workspace_id, track_id, student_id, topic_id) DO NOTHING
  `).bind(actor.workspace_id, track.id, learner.id, note, time, JSON.stringify(items), revision, actor.inviteId ?? null).run();

  const selection = new Set(selected);
  const rows = (await learnerSkillRequests(db, actor.workspace_id, track.id, learner.id)).filter(item => selection.has(item.topic_id));
  if (rows.length !== selected.length) return errorJson('workspace_changed', 409);
  return json({skillRequests:rows.map(skillDto)}, 201);
}

async function resolveSkill(db, ownerId, input) {
  if (!isKey(input.id) || !['approve','decline'].includes(input.decision)
    || (input.lesson !== undefined && (input.decision !== 'approve' || !isObject(input.lesson)))) {
    return errorJson('invalid_request', 400);
  }

  const request = await db.prepare(`SELECT ${SKILL_FIELDS} FROM crm_skill_requests WHERE workspace_id = ? AND id = ?`)
    .bind(ownerId, input.id).first();
  if (!request) return errorJson('request_not_found', 404);
  if (request.status === 'approved' && input.decision === 'approve' && !input.lesson) return json({skillRequest:skillDto(request)});
  if (request.status !== 'pending' && !(request.status === 'approved' && input.decision === 'approve' && !request.lesson_id)) {
    return errorJson('request_unavailable', 409);
  }

  const {state, revision} = await getWorkspace(db, ownerId);
  const track = findRecord(state?.tracks, request.track_id);
  const topic = findRecord(state?.topics, request.topic_id);
  if (!track || track.studentId !== request.student_id || !findRecord(state?.students, request.student_id)
    || !topic || topic.subjectId !== request.subject_id || !onlyKeys(track.subjectIds).includes(topic.subjectId)) {
    return errorJson('scope_not_found', 404);
  }
  const status = input.decision === 'approve' ? 'approved' : 'declined';
  const time = new Date().toISOString();

  const update = db.prepare(`
    UPDATE crm_skill_requests SET status = ?3, resolved_at = COALESCE(resolved_at, ?4)
    WHERE workspace_id = ?1 AND id = ?2 AND status = ?5 AND lesson_id IS NULL
      AND EXISTS (SELECT 1 FROM crm_workspace WHERE user_id = ?1 AND revision = ?6)
  `).bind(ownerId, request.id, status, time, request.status, revision);

  if (!input.lesson) {
    const result = await update.run();
    if (result.meta.changes !== 1) return errorJson('request_unavailable', 409);
    return json({skillRequest:skillDto({...request,status,resolved_at:request.resolved_at || time})});
  }

  const lesson = scheduleLesson(state, {
    ...input.lesson, trackId:request.track_id, subjectId:request.subject_id,
    title:input.lesson.title ?? request.title, topicIds:[request.topic_id],
  });
  if (!lesson) return errorJson('invalid_lesson', 400);
  if (!assignedScope(state, lesson)) return errorJson('assignment_required', 409);
  if (protectedAgendaDate(track,Date.parse(lesson.start_at),lesson.duration)) return errorJson('protected_rest',409);

  const insert = db.prepare(`
    INSERT INTO crm_portal_lessons (id, workspace_id, track_id, student_id, tutor_id, subject_id, title,
      start_at, duration, format, topic_ids, created_at)
    SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12
    WHERE EXISTS (
      SELECT 1 FROM crm_skill_requests AS request JOIN crm_workspace AS workspace ON workspace.user_id = request.workspace_id
      WHERE request.id = ?13 AND request.workspace_id = ?2 AND request.status = 'approved' AND request.lesson_id IS NULL
      AND workspace.revision = ?14
    )
  `).bind(lesson.id, ownerId, lesson.track_id, lesson.student_id, lesson.tutor_id, lesson.subject_id,
    lesson.title, lesson.start_at, lesson.duration, lesson.format, lesson.topic_ids, lesson.created_at, request.id, revision);
  const link = db.prepare(`
    UPDATE crm_skill_requests SET lesson_id = ?3
    WHERE workspace_id = ?1 AND id = ?2 AND lesson_id IS NULL
      AND EXISTS (SELECT 1 FROM crm_portal_lessons WHERE id = ?3 AND workspace_id = ?1)
  `).bind(ownerId, request.id, lesson.id);

  try {
    const [,saved,linked] = await db.batch([update,insert,link]);
    if (saved.meta.changes !== 1 || linked.meta.changes !== 1) return errorJson('request_unavailable', 409);
    return json({
      skillRequest:skillDto({...request,status,resolved_at:request.resolved_at || time,lesson_id:lesson.id}),
      lesson:lessonDto(lesson),
    });
  } catch (error) {
    if (calendarConflict(error)) return errorJson('calendar_conflict', 409);
    throw error;
  }
}

function skillChoiceDto(row) {
  return row ? {
    trackId:row.track_id,studentId:row.student_id,nodeId:row.node_id,title:row.title,
    topicIds:JSON.parse(row.topic_ids),updatedAt:row.updated_at,
  } : null;
}

async function learnerSkillChoice(db, ownerId, trackId, studentId) {
  const row = await db.prepare(
    'SELECT * FROM crm_skill_choices WHERE workspace_id = ? AND track_id = ? AND student_id = ?'
  ).bind(ownerId,trackId,studentId).first();
  return skillChoiceDto(row);
}

function eligibleNextSkill(track, topics, nodeId) {
  const required = topics.filter(topic => !topic.optional);
  if (required.some(topic => topic.careerId)) {
    const candidate = required.find(topic => nodeId === 'core-' + topic.id);
    if (candidate?.careerId) {
      const prerequisites = new Set(onlyKeys(candidate.prerequisites));
      const locked = required.some(topic => prerequisites.has(topic.id) && !topic.completed);
      return candidate.completed || locked ? null : {id:nodeId,title:candidate.name,topicIds:[candidate.id]};
    }
  }
  const groupSize = Math.max(1, Math.ceil(required.length / 8));
  for (const subjectId of onlyKeys(track.subjectIds)) {
    const subjectTopics = required.filter(topic => topic.subjectId === subjectId);
    for (let index = 0; index < subjectTopics.length; index += groupSize) {
      const group = subjectTopics.slice(index, index + groupSize);
      if (group.every(topic => topic.completed)) continue;
      if (nodeId === 'core-' + group[0].id) return {id:nodeId,title:group[0].name,topicIds:group.map(topic => topic.id)};
      break;
    }
  }
  return null;
}

async function chooseSkill(db, actor, snapshot, input) {
  const {state,revision} = snapshot;
  if (!state || !actor.student_id || !['student','parent'].includes(actor.role)) return errorJson('forbidden',403);
  if (!isKey(input.trackId) || typeof input.nodeId !== 'string' || input.nodeId.length > 133
    || !Array.isArray(input.topicIds) || !input.topicIds.length
    || input.topicIds.length > MAX_RECORDS || !input.topicIds.every(isKey)) return errorJson('invalid_request',400);
  const track = findRecord(state.tracks,input.trackId);
  const learner = findRecord(state.students,actor.student_id);
  if (!track || !learner || track.studentId !== learner.id || (actor.track_id && actor.track_id !== track.id)) {
    return errorJson('scope_not_found',404);
  }

  const [current,approved,{results:reports}] = await Promise.all([
    learnerSkillChoice(db,actor.workspace_id,track.id,learner.id),
    approvedSkills(db,actor.workspace_id,track.id,learner.id),
    db.prepare(LESSONS_QUERY + `
      AND lesson.track_id = ?2 AND lesson.student_id = ?3 AND lesson.cancelled_at IS NULL AND report.lesson_id IS NOT NULL
    `).bind(actor.workspace_id,track.id,learner.id).all(),
  ]);
  const matches = choice => choice?.nodeId === input.nodeId && choice.topicIds.length === input.topicIds.length
    && choice.topicIds.every((id,index) => id === input.topicIds[index]);
  if (matches(current)) return json({skillChoice:current});

  const {topics} = trackProgress(state,track,reports,approved);
  const next = eligibleNextSkill(track,topics,input.nodeId);
  if (!next || !matches({nodeId:next.id,topicIds:next.topicIds})) return errorJson('skill_unavailable',409);
  const time = new Date().toISOString();

  const result = await db.prepare(`
    INSERT INTO crm_skill_choices (workspace_id, track_id, student_id, node_id, title, topic_ids, updated_at)
    SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7
    WHERE EXISTS (SELECT 1 FROM crm_workspace WHERE user_id = ?1 AND revision = ?8)
      AND (?9 IS NULL OR EXISTS (
        SELECT 1 FROM crm_portal_invites WHERE id = ?9 AND workspace_id = ?1 AND track_id = ?2
          AND student_id = ?3 AND role IN ('student','parent') AND revoked_at IS NULL
      ))
    ON CONFLICT (workspace_id, track_id, student_id) DO UPDATE SET
      node_id = excluded.node_id, title = excluded.title, topic_ids = excluded.topic_ids, updated_at = excluded.updated_at
    WHERE crm_skill_choices.node_id != excluded.node_id OR crm_skill_choices.topic_ids != excluded.topic_ids
    RETURNING *
  `).bind(actor.workspace_id,track.id,learner.id,next.id,next.title,JSON.stringify(next.topicIds),time,revision,actor.inviteId ?? null).first();

  const saved = result ? skillChoiceDto(result) : await learnerSkillChoice(db,actor.workspace_id,track.id,learner.id);
  return matches(saved) ? json({skillChoice:saved}) : errorJson('workspace_changed',409);
}
