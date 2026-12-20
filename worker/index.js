const MAX_BYTES = 768 * 1024;
const MAX_RECORDS = 3_000;
const BROWSER_COOKIE = '__Host-vektor_browser';
const BROWSER_COOKIE_AGE = 365 * 24 * 60 * 60;
const collections = ['students', 'topics', 'tutors', 'tracks'];

const readSnapshot = `
  SELECT revision, content, (
    SELECT json_group_array(json(content)) FROM (
      SELECT content FROM crm_topics WHERE user_id = workspace.user_id ORDER BY position
    )
  ) AS topics
  FROM crm_workspace AS workspace WHERE user_id = ?1
`;

const writeWorkspace = `
  INSERT INTO crm_workspace (user_id, revision, content, write_token)
  SELECT ?1, ?2 + 1, ?3, ?4
  WHERE ?2 = 0 OR EXISTS (SELECT 1 FROM crm_workspace WHERE user_id = ?1)
  ON CONFLICT(user_id) DO UPDATE SET
    revision = excluded.revision,
    content = excluded.content,
    write_token = excluded.write_token
  WHERE crm_workspace.revision = excluded.revision - 1
`;

const removeTopics = `
  DELETE FROM crm_topics WHERE user_id = ?1 AND EXISTS (
    SELECT 1 FROM crm_workspace WHERE user_id = ?1 AND write_token = ?2
  )
`;

const writeTopics = `
  INSERT INTO crm_topics (user_id, id, subject_id, position, content)
  SELECT ?1, json_extract(value, '$.id'), json_extract(value, '$.subjectId'), CAST(key AS INTEGER), value
  FROM json_each(?3)
  WHERE EXISTS (SELECT 1 FROM crm_workspace WHERE user_id = ?1 AND write_token = ?2)
`;

function json(data, status = 200, extraHeaders = {}) {
  return Response.json(data, {
    status,
    headers: {'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', ...extraHeaders},
  });
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isKey(value) {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= 128;
}

function validCollection(value) {
  if (!Array.isArray(value) || value.length > MAX_RECORDS) return false;
  if (!value.every(record => isObject(record) && isKey(record.id))) return false;
  return new Set(value.map(record => record.id)).size === value.length;
}

function validCustomSubjects(value) {
  return validCollection(value) && value.length <= 150 && value.every(subject =>
    typeof subject.name === 'string' && subject.name.trim() && subject.name.length <= 120
    && (subject.color === undefined || (typeof subject.color === 'string' && /^#[a-f\d]{3}(?:[a-f\d]{3})?$/i.test(subject.color))));
}

function validatePayload(payload) {
  if (!isObject(payload) || !Number.isSafeInteger(payload.revision) || payload.revision < 0 || payload.revision === Number.MAX_SAFE_INTEGER) return false;
  const state = payload.state;
  if (!isObject(state) || !isObject(state.draft)) return false;
  if (!collections.every(name => validCollection(state[name]))) return false;
  if (state.customSubjects !== undefined && !validCustomSubjects(state.customSubjects)) return false;
  return state.topics.every(topic => isKey(topic.subjectId) && typeof topic.name === 'string'
    && topic.name.trim() && topic.name.length <= 300 && Number.isFinite(topic.hours) && topic.hours > 0 && topic.hours <= 1000);
}

async function readJson(request) {
  if (!request.body) return {status: 400};
  const declaredSize = Number(request.headers.get('Content-Length'));
  if (Number.isFinite(declaredSize) && declaredSize > MAX_BYTES) return {status: 413};
  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8', {fatal: true});
  let byteLength = 0;
  const text = [];

  try {
    while (true) {
      const {done, value} = await reader.read();
      if (done) break;
      byteLength += value.byteLength;
      if (byteLength > MAX_BYTES) {
        await reader.cancel().catch(() => {});
        return {status: 413};
      }
      text.push(decoder.decode(value, {stream: true}));
    }
    text.push(decoder.decode());
    return {payload: JSON.parse(text.join(''))};
  } catch {
    return {status: 400};
  } finally {
    reader.releaseLock();
  }
}

async function getWorkspace(db, userId) {
  const saved = await db.prepare(readSnapshot).bind(userId).first();
  if (!saved) return {revision: 0, state: null};
  return {revision: saved.revision, state: {...JSON.parse(saved.content), topics: JSON.parse(saved.topics)}};
}

async function saveWorkspace(db, userId, revision, state) {
  const writeToken = crypto.randomUUID();
  const content = JSON.stringify({
    students: state.students, tutors: state.tutors, tracks: state.tracks,
    draft: state.draft, customSubjects: state.customSubjects,
  });
  const [result] = await db.batch([
    db.prepare(writeWorkspace).bind(userId, revision, content, writeToken),
    db.prepare(removeTopics).bind(userId, writeToken),
    db.prepare(writeTopics).bind(userId, writeToken, JSON.stringify(state.topics)),
    db.prepare(revokeRemovedInviteScopes).bind(userId, writeToken, new Date().toISOString(), content),
  ]);

  if (result.meta.changes === 1) return json({revision: revision + 1});
  return json(await getWorkspace(db, userId), 409);
}

function sameOrigin(request, url) {
  const fetchSite = request.headers.get('Sec-Fetch-Site');
  const origin = request.headers.get('Origin');
  return fetchSite !== 'cross-site' && fetchSite !== 'same-site' && (!origin || origin === url.origin);
}

function browserToken(request) {
  return request.headers.get('Cookie')?.match(/(?:^|;\s*)__Host-vektor_browser=([a-f0-9]{64})(?:;|$)/)?.[1];
}

function hex(bytes) {
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
}

async function tokenHash(token) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return hex(new Uint8Array(bytes));
}

async function browserSession(request, db) {
  const token = browserToken(request);
  if (!token) return null;
  const hash = await tokenHash(token);
  const existing = await db.prepare('SELECT 1 FROM crm_browser_sessions WHERE token_hash = ?').bind(hash).first();
  return existing ? {token, hash} : null;
}

async function createBrowserSession(db) {
  const token = hex(crypto.getRandomValues(new Uint8Array(32)));
  const hash = await tokenHash(token);
  await db.prepare('INSERT INTO crm_browser_sessions (token_hash) VALUES (?)').bind(hash).run();
  return {token, hash};
}

function browserCookie(token) {
  return BROWSER_COOKIE + '=' + token + '; Path=/; Max-Age=' + BROWSER_COOKIE_AGE + '; Secure; HttpOnly; SameSite=Lax';
}

function requestedAdmin(request) {
  const profile = CRM_PROFILES.get(request.headers.get('X-Vektor-Profile') ?? 'admin-dima');
  return profile?.role === 'admin' ? profile : null;
}

function adminWorkspaceId(browser, profileId) {
  const legacy = 'browser:' + browser.hash;
  return profileId === 'admin-nikita' ? legacy + ':nikita' : legacy;
}

async function workspace(request, url, env) {
  if (request.method !== 'GET' && request.method !== 'PUT') {
    return json({error: 'method_not_allowed'}, 405, {Allow: 'GET, PUT'});
  }
  if (!sameOrigin(request, url)) return json({error: 'forbidden'}, 403);
  if (!env.DB) return json({error: 'storage_unavailable'}, 503);
  const admin = requestedAdmin(request);
  if (!admin) return json({error:'invalid_profile'}, 403);

  try {
    const browser = await browserSession(request, env.DB);
    if (request.method === 'GET') {
      const session = browser || await createBrowserSession(env.DB);
      const state = browser ? await getWorkspace(env.DB, adminWorkspaceId(session, admin.id)) : {revision:0, state:null};
      return json(state, 200, {'Set-Cookie': browserCookie(session.token)});
    }

    if (!browser) return json({error: 'browser_session_required'}, 401);

    const contentType = request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase();
    if (contentType !== 'application/json') return json({error: 'json_required'}, 415);
    const {status, payload} = await readJson(request);
    if (status === 413) return json({error: 'payload_too_large'}, status);
    if (status || !validatePayload(payload)) return json({error: 'invalid_workspace'}, 400);
    return await saveWorkspace(env.DB, adminWorkspaceId(browser, admin.id), payload.revision, payload.state);
  } catch {
    console.error('Workspace database operation failed', request.method);
    return json({error: 'storage_unavailable'}, 503);
  }
}

function assetResponse(request, path) {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response('Method not allowed', {status: 405, headers: {Allow: 'GET, HEAD'}});
  }
  const cabinet = path === '/cabinet' || path === '/cabinet/' || path === '/cabinet.html';
  const assetPath = cabinet ? '/cabinet.html' : path === '/' ? '/index.html' : path;
  const entry = ASSETS.get(assetPath);
  if (!entry) return new Response('Страница не найдена', {status: 404});
  const [type, content] = entry;
  const body = request.method === 'HEAD' ? null : Uint8Array.from(atob(content), char => char.charCodeAt(0));
  return new Response(body, {
    headers: {
      'Content-Type': type,
      'Cache-Control': type.startsWith('text/html') ? 'private, no-store' : 'private, max-age=300',
      'X-Content-Type-Options': 'nosniff',
      ...(cabinet ? {'Referrer-Policy':'no-referrer', 'X-Robots-Tag':'noindex, nofollow'} : {}),
    },
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/hod") return hodApi(request,url,env);
    if (url.pathname === "/" || url.pathname === "/index.html") return assetResponse(request, "/v16/dashboard.html");
    if (url.pathname === "/v15") return assetResponse(request, "/index.html");
    if (url.pathname === '/api/browser-workspace') return workspace(request, url, env);
    if (url.pathname === '/api/admin-portal') return adminPortal(request, url, env);
    if (url.pathname === '/api/cabinet') return cabinetPortal(request, url, env);
    if (url.pathname === '/api/profile-cabinet') return profileCabinet(request, url, env);
    return assetResponse(request, url.pathname);
  },
};
