function withProfileCookie(response, browser, needsCookie) {
  if (!needsCookie) return response;
  const headers = new Headers(response.headers);
  headers.set('Set-Cookie', browserCookie(browser.token));
  return new Response(response.body, {status:response.status, headers});
}

async function readProfileStudent(db, browser, profile) {
  const owner = adminWorkspaceId(browser, profile.adminId);
  const {state} = await getWorkspace(db, owner);
  if (!state) return json({seed:true});
  const learner = findRecord(state.students, profile.recordId);
  const track = state.tracks.filter(track => track.studentId === profile.recordId)
    .sort((a,b) => String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || '')))[0];
  if (!learner || !track) {
    return json({role:'student',learner:{name:learner?.name || profile.name},track:null,lessons:[]});
  }
  return readLearnerCabinet(db, {workspace_id:owner,role:profile.role,track_id:track.id,student_id:learner.id}, state);
}

function profileWorkspaceIds(browser) {
  return ['admin-dima','admin-nikita'].map(id => adminWorkspaceId(browser,id));
}

async function readProfileTutor(db, browser, profile) {
  const views = await Promise.all(profileWorkspaceIds(browser).map(async owner => {
    const {state} = await getWorkspace(db,owner);
    if (!state || !findRecord(state.tutors,profile.recordId)) return [];
    const response = await readTutorCabinet(db,{workspace_id:owner,tutor_id:profile.recordId},state);
    return (await response.json()).lessons || [];
  }));
  return json({role:'tutor',tutor:{id:profile.recordId,name:profile.name},lessons:views.flat().sort((a,b) => a.startAt.localeCompare(b.startAt))});
}

async function saveProfileReport(db, browser, profile, payload) {
  if (!isObject(payload) || !isKey(payload.lessonId)) return errorJson('invalid_report',400);
  const [ownerA,ownerB] = profileWorkspaceIds(browser);
  const lesson = await db.prepare(
    'SELECT workspace_id FROM crm_portal_lessons WHERE id = ? AND tutor_id = ? AND workspace_id IN (?,?)'
  ).bind(payload.lessonId,profile.recordId,ownerA,ownerB).first();
  if (!lesson) return errorJson('lesson_not_found',404);
  const snapshot = await getWorkspace(db,lesson.workspace_id);
  if (!snapshot.state) return errorJson('scope_not_found',404);
  return saveTutorReport(db,{workspace_id:lesson.workspace_id,tutor_id:profile.recordId},snapshot,payload,'browser-profile');
}

async function localTutorProfile(db, browser, id) {
  if (!browser || typeof id !== 'string' || !id.startsWith('local-') || !isKey(id.slice(6))) return null;
  const recordId = id.slice(6);
  for (const ownerId of profileWorkspaceIds(browser)) {
    const {state} = await getWorkspace(db, ownerId);
    const tutor = findRecord(state?.tutors, recordId);
    if (tutor) return {id,recordId,role:'tutor',name:publicPerson(tutor).name};
  }
  return null;
}

async function profileCabinet(request, url, env) {
  const problem = portalRequestError(request,url,env);
  if (problem) return problem;
  const id = request.headers.get('X-Vektor-Profile');
  const db = env.DB;
  try {
    const session = await browserSession(request,db);
    const profile = CRM_PROFILES.get(id) || await localTutorProfile(db,session,id);
    if (!profile || profile.role === 'admin') return errorJson('invalid_profile',403);
    if (request.method === 'GET') {
      const browser = session || await createBrowserSession(db);
      const response = profile.role === 'tutor' ? await readProfileTutor(db,browser,profile) : await readProfileStudent(db,browser,profile);
      return withProfileCookie(response,browser,!session);
    }

    if (!session) return portalCookieRequired();
    const {status,payload} = await readJson(request);
    if (status) return errorJson(status === 413 ? 'payload_too_large' : 'invalid_request',status);
    if (!isObject(payload)) return errorJson('invalid_request',400);
    const actor = profile.role === 'tutor'
      ? {role:'tutor',ownerIds:profileWorkspaceIds(session),tutor_id:profile.recordId}
      : {role:profile.role,workspace_id:adminWorkspaceId(session,profile.adminId),student_id:profile.recordId};
    if (SCHEDULE_ACTIONS.has(payload.action)) return await scheduleAction(db,actor,payload);
    if (payload.action === 'request_skills' && profile.role !== 'tutor') {
      return await requestSkills(db,actor,await getWorkspace(db,actor.workspace_id),payload);
    }
    if (payload.action === 'choose_skill' && profile.role !== 'tutor') {
      return await chooseSkill(db,actor,await getWorkspace(db,actor.workspace_id),payload);
    }
    if (profile.role !== 'tutor') return errorJson('forbidden',403);
    return await saveProfileReport(db,session,profile,payload);
  } catch {
    console.error('Profile cabinet database operation failed',request.method);
    return errorJson('storage_unavailable',503);
  }
}
