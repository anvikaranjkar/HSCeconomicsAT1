'use strict';

window.EconomicsStudy = (() => {
  const prefix = 'economics-study-v1';
  const configKey = prefix + ':project';
  const sessionKey = prefix + ':session';
  const events = new EventTarget();
  const memory = new Map();
  const colours = ['yellow', 'green', 'blue', 'pink'];
  const statuses = ['unmarked', 'red', 'amber', 'green'];
  const pages = ['index.html', 'notes.html', 'practice-essay.html', 'exam-guide.html', 'bibliography.html', 'study-topics.html', 'syllabus.html'];
  const ID = /^[a-zA-Z0-9_-]{1,100}$/;
  let storageAvailable = true;
  let syncState = 'local';
  let syncError = '';
  let lastSync = '';
  let timer;
  let activeSync;

  function read(key, fallback) {
    if (memory.has(key)) return memory.get(key);
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      storageAvailable = false;
      return fallback;
    }
  }

  function write(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      memory.delete(key);
    } catch {
      storageAvailable = false;
      memory.set(key, value);
    }
  }

  function makeRevision() {
    if (crypto.randomUUID) return crypto.randomUUID();
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 15) | 64;
    bytes[8] = (bytes[8] & 63) | 128;
    const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
    return hex.replace(/^(........)(....)(....)(....)(............)$/, '$1-$2-$3-$4-$5');
  }

  function normalizeProject(project) {
    let url;
    try {
      url = new URL(project.url.trim());
    } catch {
      throw Error('Enter the Supabase project URL.');
    }
    if (url.protocol !== 'https:' || !/^[a-z0-9-]+\.supabase\.co$/.test(url.hostname) ||
        url.username || url.password || url.port || url.pathname !== '/' || url.search || url.hash) {
      throw Error('Use the HTTPS project URL ending in supabase.co.');
    }
    const key = project.key.trim();
    let publicKey = /^sb_publishable_[\w-]+$/.test(key);
    if (!publicKey) {
      try {
        const parts = key.split('.');
        const encoded = parts[1].replace(/-/g, '+').replace(/_/g, '/');
        publicKey = parts.length === 3 && JSON.parse(atob(encoded)).role === 'anon';
      } catch {
        publicKey = false;
      }
    }
    if (!publicKey) throw Error('Enter a publishable key or the legacy anon key.');
    return { url: url.origin, key };
  }

  function project() {
    const saved = read(configKey, null) || window.ECONOMICS_SUPABASE;
    if (!saved?.url || !saved?.key) return null;
    try { return normalizeProject(saved); } catch { return null; }
  }

  function session() {
    const saved = read(sessionKey, null);
    return saved?.url === project()?.url && saved?.userId ? saved : null;
  }

  function namespace(account = session()) {
    return account ? prefix + ':account:' + account.url + ':' + account.userId : prefix + ':device';
  }

  function emit() {
    events.dispatchEvent(new Event('change'));
  }

  function list(key = namespace()) {
    return read(key, {});
  }

  function setProject(next) {
    const settings = normalizeProject(next);
    if (session() && settings.url !== project().url) throw Error('Sign out before switching projects.');
    write(configKey, settings);
    syncError = '';
    emit();
    if (session()) schedule();
  }

  function dataText(value, limit) {
    return typeof value === 'string' ? value.slice(0, limit) : '';
  }

  function cleanPayload(data) {
    if (!data || typeof data !== 'object') return null;
    const deleted = data.deleted === true;
    if (data.kind === 'checkpoint' && statuses.includes(data.status)) return {kind: 'checkpoint', status: data.status};
    if (data.kind === 'note') {
      if (deleted) return {kind: 'note', deleted: true};
      const body = dataText(data.body, 10000);
      return body.trim() ? {kind: 'note', title: dataText(data.title, 120), body} : null;
    }
    if (data.kind !== 'highlight') return null;
    if (deleted) return {kind: 'highlight', deleted: true};
    const quote = dataText(data.quote, 3200);
    if (!quote.trim() || !colours.includes(data.colour) || !pages.includes(data.page)) return null;
    return {
      kind: 'highlight', colour: data.colour, page: data.page, quote,
      anchor: typeof data.anchor === 'string' && ID.test(data.anchor) ? data.anchor : '',
      heading: dataText(data.heading, 160),
      source: dataText(data.source, 160),
      before: dataText(data.before, 40), after: dataText(data.after, 40),
      offset: Number.isSafeInteger(data.offset) && data.offset >= 0 ? data.offset : 0,
    };
  }

  function revision(data, base) {
    return {data, base: base || null, revision: makeRevision(), updatedAt: new Date().toISOString()};
  }

  function set(id, data) {
    const checked = cleanPayload(data);
    if (!checked) throw Error('This entry could not be saved. Check that it contains text.');
    const key = namespace();
    const entries = list(key);
    entries[id] = revision(checked, entries[id]?.base);
    write(key, entries);
    emit();
    schedule();
  }

  function checkpoint(id, value) {
    if (!ID.test(id) || !statuses.includes(value)) return;
    set('cp-' + id, {kind: 'checkpoint', status: value});
  }

  function statusOf(id, entries = list()) {
    return entries['cp-' + id]?.data.status || 'unmarked';
  }

  function addNote(title, body, id = 'note-' + makeRevision()) {
    set(id, {kind: 'note', title: title.trim(), body: body.trim()});
    return id;
  }

  function addHighlight(data) {
    const existing = Object.entries(list()).find(([, row]) => {
      const saved = row.data;
      return saved.kind === 'highlight' && !saved.deleted &&
        saved.page === data.page && saved.anchor === data.anchor &&
        saved.offset === data.offset && saved.quote === data.quote;
    });
    const id = existing?.[0] || 'highlight-' + makeRevision();
    set(id, {...data, kind: 'highlight'});
    return id;
  }

  function remove(id) {
    const data = list()[id]?.data;
    if (data && !data.deleted && data.kind !== 'checkpoint') set(id, {kind: data.kind, deleted: true});
    return data;
  }

  function mergeBackup(incoming) {
    if (!incoming || incoming.format !== 1 || !Array.isArray(incoming.entries) || incoming.entries.length > 10000) {
      throw Error('Choose an economics study backup file.');
    }
    const key = namespace();
    const entries = list(key);
    let copied = 0;
    for (const item of incoming.entries) {
      const data = cleanPayload(item?.data);
      const id = item?.id;
      if (!data || data.deleted || typeof id !== 'string' || !ID.test(id)) continue;
      if (data.kind === 'checkpoint' && !id.startsWith('cp-')) continue;
      const existing = entries[id];
      if (existing && JSON.stringify(existing.data) === JSON.stringify(data)) continue;
      if (existing && data.kind === 'checkpoint' && existing.updatedAt >= item.updatedAt) continue;
      if (existing && data.kind !== 'checkpoint' && Object.values(entries).some((row) => JSON.stringify(row.data) === JSON.stringify(data))) continue;
      const newId = existing && data.kind !== 'checkpoint' ? data.kind + '-' + makeRevision() : id;
      entries[newId] = revision(data, entries[newId]?.base);
      copied++;
    }
    if (copied) {
      write(key, entries);
      emit();
      schedule();
    }
    return copied;
  }

  function exportBackup(key = namespace()) {
    return {
      format: 1,
      entries: Object.entries(list(key)).filter(([, row]) => !row.data.deleted)
        .map(([id, row]) => ({id, data: row.data, updatedAt: row.updatedAt})),
    };
  }

  async function request(settings, path, { token, body, method = body ? 'POST' : 'GET' } = {}) {
    const headers = new Headers({apikey: settings.key, Accept: 'application/json'});
    if (token) headers.set('Authorization', 'Bearer ' + token);
    if (body) headers.set('Content-Type', 'application/json');
    const response = await fetch(settings.url + path, {
      method, headers, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(12000),
    });
    const result = await response.json().catch(() => null);
    if (response.ok) return result;
    const error = Error('Supabase could not complete the request.');
    error.status = response.status;
    if (result?.code === 'PGRST202' || result?.code === 'PGRST205' || result?.code === '42P01') {
      error.message = 'Run the database setup SQL in Supabase before syncing.';
    } else if (response.status === 429) {
      error.message = 'Supabase is limiting requests. Wait a moment and try again.';
    } else if (path.startsWith('/auth/') && path.includes('password')) {
      error.message = 'Sign-in failed. Check the email, password and project settings.';
    }
    throw error;
  }

  function fromAuth(settings, result) {
    if (!result?.user?.id || !result.access_token || !result.refresh_token) throw Error('Supabase did not return a valid session.');
    return {
      url: settings.url, userId: result.user.id, email: result.user.email || '',
      access: result.access_token, refresh: result.refresh_token,
      expiresAt: (result.expires_at || Date.now() / 1000 + (result.expires_in || 3600)) * 1000,
    };
  }

  async function signIn(email, password) {
    const settings = project();
    if (!settings) throw Error('Save your Supabase project settings first.');
    const result = await request(settings, '/auth/v1/token?grant_type=password', {body: {email, password}});
    const account = fromAuth(settings, result);
    if (settings.url !== project()?.url) throw Error('Project settings changed during sign-in.');
    write(sessionKey, account);
    syncState = 'waiting';
    syncError = '';
    lastSync = '';
    emit();
    schedule(0);
  }

  async function signOut() {
    const settings = project();
    const account = session();
    write(sessionKey, null);
    syncState = 'local';
    syncError = '';
    lastSync = '';
    emit();
    if (account?.access) {
      await request(settings, '/auth/v1/logout?scope=local', {token: account.access, method: 'POST'}).catch(() => {});
    }
  }

  async function accessToken(settings, account, force = false) {
    const latest = session();
    if (latest?.url !== account.url || latest.userId !== account.userId) throw Error('The signed-in account changed.');
    if (latest.needsLogin) throw Error('Sign in again to resume sync. Your changes are on this device.');
    if (!force && latest.expiresAt > Date.now() + 60000) return latest.access;
    try {
      const result = await request(settings, '/auth/v1/token?grant_type=refresh_token', {body: {refresh_token: latest.refresh}});
      const refreshed = fromAuth(settings, result);
      if (session()?.refresh === latest.refresh) write(sessionKey, refreshed);
      const current = session();
      if (!current || current.userId !== account.userId) throw Error('The signed-in account changed.');
      return current.access;
    } catch (error) {
      if (session()?.refresh !== latest.refresh && session()?.userId === account.userId) return session().access;
      if ([400, 401, 403].includes(error.status) && session()?.refresh === latest.refresh) {
        write(sessionKey, {...latest, needsLogin: true, access: '', refresh: ''});
        throw Error('Sign in again to resume sync. Your changes are on this device.');
      }
      throw error;
    }
  }

  function mergeRemote(key, rows, sent = []) {
    const entries = list(key);
    const attempted = new Map(sent.map((item) => [item.entry_id, item]));
    for (const server of rows) {
      const data = cleanPayload(server.payload);
      const id = server.entry_id;
      if (!data || typeof id !== 'string' || !ID.test(id) || !server.revision) continue;
      const remote = {data, revision: server.revision, base: server.revision, updatedAt: server.updated_at};
      const current = entries[id];
      if (!current || current.base === current.revision || current.revision === remote.revision) {
        entries[id] = remote;
        continue;
      }
      const sentRow = attempted.get(id);
      if (sentRow && sentRow.revision === remote.revision && sentRow.base === current.base) {
        current.base = remote.revision;
        continue;
      }
      if (current.base === remote.revision) continue;
      if (current.data.kind === 'checkpoint') {
        if (current.data.status === remote.data.status) entries[id] = remote;
        else current.base = remote.revision;
        continue;
      }
      if (JSON.stringify(current.data) !== JSON.stringify(remote.data) && !current.data.deleted) {
        const copy = {...current.data};
        if (copy.kind === 'note') copy.title = ((copy.title || 'Note').slice(0, 106)) + ' (local copy)';
        entries[copy.kind + '-' + makeRevision()] = revision(copy);
      }
      entries[id] = remote;
    }
    write(key, entries);
  }

  async function doSync(settings, account) {
    const key = namespace(account);
    let token = await accessToken(settings, account);
    const send = async (path, options) => {
      try { return await request(settings, path, {...options, token}); }
      catch (error) {
        if (error.status !== 401) throw error;
        token = await accessToken(settings, account, true);
        return request(settings, path, {...options, token});
      }
    };
    const pending = Object.entries(list(key)).filter(([, row]) => row.base !== row.revision);
    for (let offset = 0; offset < pending.length; offset += 25) {
      const changes = pending.slice(offset, offset + 25).map(([id, row]) => ({
        entry_id: id, revision: row.revision, base: row.base, updated_at: row.updatedAt, payload: row.data,
      }));
      const result = await send('/rest/v1/rpc/economics_apply_study_entries', {body: {changes}});
      if (!Array.isArray(result)) throw Error('Supabase did not confirm the saved records.');
      mergeRemote(key, result, changes);
    }
    const records = [];
    let lastId = '';
    while (true) {
      const filter = lastId ? '&entry_id=gt.' + encodeURIComponent(lastId) : '';
      const page = await send('/rest/v1/economics_study_entries?select=entry_id,revision,updated_at,payload&order=entry_id&limit=200' + filter);
      if (!Array.isArray(page)) throw Error('Supabase did not return the saved records.');
      records.push(...page);
      if (page.length < 200) break;
      lastId = page.at(-1).entry_id;
    }
    mergeRemote(key, records);
  }

  function schedule(delay = 650) {
    clearTimeout(timer);
    if (session() && !session().needsLogin && navigator.onLine !== false) timer = setTimeout(sync, delay);
  }

  function sync() {
    if (activeSync) return activeSync;
    const account = session();
    const settings = project();
    if (!account || !settings || account.needsLogin || navigator.onLine === false) {
      emit();
      return Promise.resolve();
    }
    syncState = 'working';
    syncError = '';
    emit();
    const run = () => doSync(settings, account);
    const operation = navigator.locks
      ? navigator.locks.request(prefix + ':sync:' + account.url + ':' + account.userId, run)
      : run();
    activeSync = operation.then(() => {
      if (namespace() !== namespace(account)) return;
      syncState = 'synced';
      lastSync = new Date().toISOString();
      if (Object.values(list()).some((row) => row.base !== row.revision)) schedule();
    }).catch((error) => {
      if (namespace() !== namespace(account)) return;
      syncState = 'error';
      syncError = error.message || 'Sync paused. Try again when you are online.';
    }).finally(() => {
      activeSync = null;
      emit();
    });
    return activeSync;
  }

  function info() {
    const account = session();
    return {
      account,
      hasProject: Boolean(project()),
      storageAvailable,
      online: navigator.onLine !== false,
      state: syncState,
      error: syncError,
      lastSync,
      pending: account ? Object.values(list()).filter((row) => row.base !== row.revision).length : 0,
      deviceCount: exportBackup(prefix + ':device').entries.filter((item) => item.data.kind !== 'checkpoint' || item.data.status !== 'unmarked').length,
    };
  }

  window.addEventListener('storage', (event) => {
    if (event.key?.startsWith(prefix)) {
      emit();
      if (event.key === sessionKey || event.key === configKey) schedule();
    }
  });
  window.addEventListener('online', () => { emit(); schedule(0); });
  window.addEventListener('offline', emit);
  window.addEventListener('focus', () => schedule());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') schedule();
  });
  schedule(0);

  return {
    events, list, checkpoint, statusOf, addNote, addHighlight, remove, set,
    setProject, project, signIn, signOut, sync, info, exportBackup, mergeBackup,
    importDevice: () => mergeBackup(exportBackup(prefix + ':device')),
  };
})();
