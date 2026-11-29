(() => {
  const endpoint = '/api/browser-workspace';
  const defaultCheckpointKey = 'vektor-crm.browser-workspace-baseline.v1';
  const requiredCollections = ['students', 'topics', 'tutors', 'tracks'];
  const collections = [...requiredCollections, 'customSubjects'];
  const draftIdentity = ['id', 'studentId', 'programId'];
  const retryDelays = [500, 1800, 5000];
  const missing = Symbol('missing');

  function isObject(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
  }

  function isWorkspace(value) {
    return isObject(value) && requiredCollections.every(key => Array.isArray(value[key])) &&
      (value.customSubjects === undefined || Array.isArray(value.customSubjects)) && isObject(value.draft);
  }

  function same(first, second) {
    if (Object.is(first, second)) return true;
    if (Array.isArray(first) || Array.isArray(second)) {
      return Array.isArray(first) && Array.isArray(second) && first.length === second.length &&
        first.every((item, index) => same(item, second[index]));
    }
    if (!isObject(first) || !isObject(second)) return false;
    const keys = Object.keys(first);
    return keys.length === Object.keys(second).length &&
      keys.every(key => Object.hasOwn(second, key) && same(first[key], second[key]));
  }

  function property(object, key) {
    return Object.hasOwn(object, key) ? object[key] : missing;
  }

  function mergeValue(base, local, remote) {
    if (same(local, base)) return remote;
    if (same(remote, base) || same(local, remote)) return local;
    if (!isObject(local) || !isObject(remote)) return local;

    const previous = isObject(base) ? base : {};
    const keys = new Set([...Object.keys(local), ...Object.keys(remote)]);
    return Object.fromEntries([...keys]
      .map(key => [key, mergeValue(property(previous, key), property(local, key), property(remote, key))])
      .filter(([, value]) => value !== missing));
  }

  function mergeCollection(base, local, remote) {
    if (same(local, base)) return remote;
    if (same(remote, base) || same(local, remote)) return local;

    const before = new Map(base.map(item => [item.id, item]));
    const ours = new Map(local.map(item => [item.id, item]));
    const theirs = new Map(remote.map(item => [item.id, item]));
    const insertedHere = local.filter(item => !before.has(item.id) && !theirs.has(item.id));
    const ids = new Set([...insertedHere, ...remote, ...local].map(item => item.id));
    return [...ids].map(id => mergeValue(
      before.get(id) ?? missing,
      ours.get(id) ?? missing,
      theirs.get(id) ?? missing
    )).filter(item => item !== missing);
  }

  function mergeDraft(base, local, remote) {
    if (!same(local, base) && !same(remote, base) && draftIdentity.some(key => !same(local[key], remote[key]))) {
      return local;
    }
    return mergeValue(base, local, remote);
  }

  function mergeWorkspace(base, local, remote) {
    const merged = Object.fromEntries(collections.map(key => [key, mergeCollection(base[key], local[key], remote[key])]));
    merged.draft = mergeDraft(base.draft, local.draft, remote.draft);
    return merged;
  }

  function copyWorkspace(workspace) {
    const data = Object.fromEntries(collections.map(key => [key, workspace[key] || []]));
    data.draft = workspace.draft;
    return JSON.parse(JSON.stringify(data));
  }

  function readCheckpoint(checkpointKey) {
    try {
      const data = JSON.parse(localStorage.getItem(checkpointKey));
      return isWorkspace(data) ? copyWorkspace(data) : null;
    } catch {
      return null;
    }
  }

  function writeCheckpoint(checkpointKey, state) {
    try {
      localStorage.setItem(checkpointKey, JSON.stringify(state));
    } catch {}
  }

  function requestError(message, retryable = false, unavailable = false) {
    return Object.assign(new Error(message), { retryable, unavailable });
  }

  async function request(profileId, method, body) {
    const headers = { Accept: 'application/json' };
    if (profileId) headers['X-Vektor-Profile'] = profileId;
    if (body) headers['Content-Type'] = 'application/json';
    let response;
    try {
      response = await fetch(endpoint, {
        method, headers, cache: 'no-store', credentials: 'same-origin',
        ...(body ? { body: JSON.stringify(body) } : {}),
        signal: AbortSignal.timeout(10000)
      });
    } catch {
      throw requestError('Workspace request failed', true);
    }

    if ([404, 405, 501].includes(response.status)) {
      throw requestError('Workspace endpoint is unavailable', false, true);
    }
    const conflict = method === 'PUT' && response.status === 409;
    if (!response.ok && !conflict) {
      throw requestError('Workspace rejected the request', response.status >= 500 || response.status === 429 ||
        (method === 'PUT' && response.status === 401));
    }

    let data;
    try {
      data = await response.json();
    } catch {
      throw requestError('Workspace sent an unexpected response', false, method === 'GET');
    }
    const validRevision = Number.isSafeInteger(data?.revision) && data.revision >= 0;
    const hasState = method === 'GET' || conflict;
    if (!validRevision || (hasState && data.state !== null && !isWorkspace(data.state))) {
      throw requestError('Workspace sent an invalid response');
    }
    return { ...data, conflict };
  }

  function create({ getState, applyState, notify, onStatus, baseState, profileId, checkpointKey = defaultCheckpointKey }) {
    const snapshot = () => copyWorkspace(getState());
    const initial = copyWorkspace(baseState || getState());
    let baseline = readCheckpoint(checkpointKey) || initial;
    let revision = null;
    let emptyOnServer = false;
    let started = false;
    let running = false;
    let inFlight;
    let unavailable = false;
    let timer;
    let retryAt = 0;
    let failures = 0;
    let warned = false;
    let currentStatus;
    let ensureSaved = false;

    function status(value) {
      if (currentStatus === value) return;
      currentStatus = value;
      onStatus?.(value);
    }

    function remember(next) {
      baseline = next;
      writeCheckpoint(checkpointKey, baseline);
    }

    function receiveRemote({ revision: nextRevision, state: received }) {
      revision = nextRevision;
      emptyOnServer = received === null;
      if (emptyOnServer) return;

      const remote = copyWorkspace(received);
      const local = snapshot();
      const merged = mergeWorkspace(baseline, local, remote);
      if (!same(merged, local)) applyState(copyWorkspace(merged));
      remember(remote);
    }

    function schedule(delay) {
      if (!started || unavailable || running) return;
      clearTimeout(timer);
      timer = setTimeout(run, delay);
    }

    function run() {
      if (inFlight) return inFlight;
      if (unavailable) return Promise.resolve(false);
      inFlight = synchronize().finally(() => { inFlight = undefined; });
      return inFlight;
    }

    async function synchronize() {
      running = true;
      timer = undefined;
      let retryDelay;
      try {
        if (revision === null) {
          status('loading');
          receiveRemote(await request(profileId,'GET'));
        }
        let conflicts = 0;
        let local = snapshot();
        while ((emptyOnServer && ensureSaved) || !same(local, emptyOnServer ? initial : baseline)) {
          if (conflicts >= 4) throw requestError('Workspace changed repeatedly', true);
          status('saving');
          const result = await request(profileId,'PUT', { revision, state: local });
          if (result.conflict) {
            receiveRemote(result);
            conflicts += 1;
          } else {
            revision = result.revision;
            emptyOnServer = false;
            remember(local);
            conflicts = 0;
          }
          local = snapshot();
        }
        failures = 0;
        retryAt = 0;
        warned = false;
        ensureSaved = false;
        status('online');
        return true;
      } catch (error) {
        revision = null;
        unavailable = Boolean(error.unavailable);
        const delay = retryDelays[Math.min(failures, retryDelays.length - 1)];
        if (error.retryable && failures < retryDelays.length) retryDelay = delay;
        failures += 1;
        retryAt = Date.now() + delay;
        status('offline');
        if (!unavailable && !warned && !same(snapshot(), baseline)) {
          warned = true;
          notify?.('Не удалось синхронизировать изменения с базой');
        }
        return false;
      } finally {
        running = false;
        if (retryDelay !== undefined) schedule(retryDelay);
      }
    }

    function reconnect() {
      if (currentStatus !== 'offline' || unavailable) return;
      failures = 0;
      retryAt = 0;
      schedule(0);
    }

    return {
      start() {
        if (started) return;
        started = true;
        writeCheckpoint(checkpointKey, baseline);
        window.addEventListener('online', reconnect);
        void run();
      },
      save() {
        schedule(Math.max(180, retryAt - Date.now()));
      },
      flush(options = {}) {
        ensureSaved ||= options.ensureSaved === true;
        clearTimeout(timer);
        timer = undefined;
        return run();
      }
    };
  }

  window.WorkspaceSync = { create };
})();
