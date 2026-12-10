// Синхронизация: локальные данные — источник скорости, сервер — источник сохранности.
import * as api from './api.js';
import { state, mergeRemote, mergeRemoteActivity, clearDirty, setLastSync, pullApplied, subscribe, setName } from './store.js';
import { applyServerDays } from './content.js';
import { debounce } from './ui.js';

export const sync = { status: api.configured ? 'idle' : 'off', error: '', access: null };
const listeners = new Set();
export const onSync = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
const set = (status, error = '') => { sync.status = status; sync.error = error; listeners.forEach((f) => f(sync)); };

/** Статус доступа с сервера: {activated, blocked, role, display_name, started_at, email} */
export async function loadAccess() {
  const r = await api.rpc('my_status');
  sync.access = Array.isArray(r) ? r[0] : r;
  try { localStorage.setItem('vysh_access', JSON.stringify({ at: Date.now(), ...sync.access })); } catch { /* ignore */ }
  return sync.access;
}
export function cachedAccess() {
  try { return JSON.parse(localStorage.getItem('vysh_access') || 'null'); } catch { return null; }
}

function rowFor(n) {
  const d = state.days[n];
  return {
    user_id: api.currentUser().id, day: n, steps: d.steps || {}, outcome: d.outcome || '', note: d.note || '', reflection: d.reflection || '',
    completed: !!d.done, completed_at: d.completedAt || null, updated_at: d.updatedAt || new Date().toISOString(),
  };
}

let pushing = false, again = false;
export async function pushNow() {
  if (!api.configured || !api.isSignedIn()) return false;
  if (!navigator.onLine) { set('offline'); return false; }
  if (pushing) { again = true; return false; }
  pushing = true;
  try {
    set('syncing');
    const nums = state.dirty.slice();
    if (nums.length) {
      await api.upsert('day_progress', nums.filter((n) => state.days[n]).map(rowFor), 'user_id,day');
      clearDirty(nums);
    }
    const uid = api.currentUser().id;
    const rows = Object.entries(state.log).slice(-120).map(([day, actions]) => ({ user_id: uid, day, actions }));
    if (rows.length) await api.upsert('activity_days', rows, 'user_id,day');
    setLastSync(new Date().toISOString());
    set('ok');
    return true;
  } catch (e) {
    set(e.code === 'network' ? 'offline' : 'error', api.explain(e));
    return false;
  } finally {
    pushing = false;
    if (again) { again = false; schedulePush(); }
  }
}
const schedulePush = debounce(() => { pushNow(); }, 1500);

/** Скачать прогресс и контент программы; объединить с локальным */
export async function pull() {
  if (!api.configured || !api.isSignedIn() || !navigator.onLine) return false;
  try {
    await pushNow(); // сначала отправляем локальное — так ничего не теряется
    const [rows, act, prog] = await Promise.all([
      api.select('day_progress', 'select=day,steps,outcome,note,reflection,completed,completed_at,updated_at'),
      api.select('activity_days', 'select=day,actions&order=day.desc&limit=120'),
      api.select('program_days', 'select=day,content').catch(() => null),
    ]);
    let changed = false;
    for (const r of rows || []) changed = mergeRemote(r) || changed;
    changed = mergeRemoteActivity(act) || changed;
    pullApplied();
    const contentChanged = prog ? applyServerDays(prog) : false;
    if (sync.access?.display_name && !state.name) setName(sync.access.display_name);
    set('ok');
    return changed || contentChanged;
  } catch (e) {
    set(e.code === 'network' ? 'offline' : 'error', api.explain(e));
    return false;
  }
}

export function startAutoSync() {
  if (!api.configured) return;
  subscribe((type) => { if (['step', 'field', 'complete'].includes(type)) schedulePush(); if (type === 'complete') pushNow(); });
  window.addEventListener('online', () => { pull(); });
  window.addEventListener('offline', () => set('offline'));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') pushNow(); });
}

export async function deleteCloudProgress() {
  await api.del('day_progress', 'day=gte.1');
  await api.del('activity_days', 'day=gte.2000-01-01');
}
