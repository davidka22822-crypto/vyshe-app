// Локальное хранилище прогресса. Ключ vysh_data сохранён из версии 2.0.
// Формат v3; данные 2.0 мигрируют автоматически, исходник сохраняется в vysh_data_backup_v2.
import { dateKey } from './ui.js';

export const KEY = 'vysh_data';
const BACKUP_KEY = 'vysh_data_backup_v2';
const listeners = new Set();

const fresh = () => ({
  v: 3, name: '', startedAt: null, days: {}, log: {}, bookmarks: [], achAt: {}, seenAch: [], flags: {},
  settings: { theme: 'dark', motion: 'auto', haptics: true }, dirty: [], lastSync: null,
});

const emptyDay = () => ({ steps: {}, outcome: '', note: '', reflection: '', done: false, completedAt: null, updatedAt: null });

function migrate(raw) {
  const s = fresh();
  if (!raw || typeof raw !== 'object') return s;
  if (raw.v === 3) {
    const m = { ...s, ...raw, settings: { ...s.settings, ...(raw.settings || {}) } };
    for (const k of ['days', 'log', 'achAt', 'flags']) if (!m[k] || typeof m[k] !== 'object') m[k] = {};
    for (const k of ['bookmarks', 'seenAch', 'dirty']) if (!Array.isArray(m[k])) m[k] = [];
    return m;
  }
  // --- данные версии 1.x / 2.0 ---
  try { if (!localStorage.getItem(BACKUP_KEY)) localStorage.setItem(BACKUP_KEY, JSON.stringify(raw)); } catch { /* ignore */ }
  s.name = typeof raw.name === 'string' ? raw.name : '';
  const doneList = Array.isArray(raw.done) ? raw.done.map(Number).filter((n) => n >= 1 && n <= 30) : [];
  const answers = raw.answers && typeof raw.answers === 'object' ? raw.answers : {};
  const now = new Date().toISOString();
  const nums = new Set([...doneList, ...Object.keys(answers).map(Number).filter((n) => n >= 1 && n <= 30)]);
  for (const n of nums) {
    const a = answers[n] || {};
    const d = emptyDay();
    const isDone = doneList.includes(n);
    const marked = Array.isArray(a.steps) ? a.steps : [];
    for (let i = 0; i < 3; i++) if (isDone || marked.includes(i)) d.steps[i] = { v: null, ok: true, legacy: true };
    d.outcome = a.outcome || '';
    d.note = a.answer || '';
    d.reflection = a.reflection || '';
    d.done = isDone;
    d.completedAt = isDone ? now : null;
    d.updatedAt = now;
    s.days[n] = d;
    s.dirty.push(n);
  }
  if (doneList.length) s.startedAt = now;
  return s;
}

function load() {
  let raw = null;
  try { raw = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { raw = null; }
  const s = migrate(raw);
  return s;
}

export let state = load();
try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* ignore */ }

let saveTimer = null;
function writeNow() {
  clearTimeout(saveTimer);
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* quota — игнорируем, данные остаются в памяти */ }
}
export function persist(immediate = false) {
  if (immediate) return writeNow();
  clearTimeout(saveTimer);
  saveTimer = setTimeout(writeNow, 250);
}
window.addEventListener('pagehide', writeNow);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') writeNow(); });

export function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function emit(type, detail) { for (const fn of listeners) { try { fn(type, detail); } catch (e) { console.error(e); } } }

// ---- чтение ----
export const getDayState = (n) => state.days[n] || emptyDay();
export const isDone = (n) => !!state.days[n]?.done;
export const doneDays = () => Object.keys(state.days).map(Number).filter((n) => state.days[n].done).sort((a, b) => a - b);
export const stepOk = (n, i) => !!state.days[n]?.steps?.[i]?.ok;
export const stepsOkCount = (n) => Object.values(state.days[n]?.steps || {}).filter((s) => s.ok).length;
export function nextDay() { for (let n = 1; n <= 30; n++) if (!isDone(n)) return n; return 30; }
export const getBlockVal = (n, i, j) => state.days[n]?.steps?.[i]?.v?.[j];
export const hasText = (d) => !!(d && ((d.note || '').trim() || (d.reflection || '').trim()));
export function hasEntry(n) {
  const d = state.days[n];
  if (!d) return false;
  return d.done || hasText(d) || Object.values(d.steps || {}).some((s) => s.ok || (s.v && Object.keys(s.v).length)) || !!d.outcome;
}

// ---- запись ----
function touch(n) {
  const d = (state.days[n] ||= emptyDay());
  d.updatedAt = new Date().toISOString();
  if (!state.startedAt) state.startedAt = d.updatedAt;
  if (!state.dirty.includes(n)) state.dirty.push(n);
  return d;
}
function logActivity() {
  const k = dateKey();
  state.log[k] = (state.log[k] || 0) + 1;
}

/** Записать значение шага. v — массив значений блоков; ok — шаг выполнен. */
export function setStep(n, i, v, ok) {
  const d = touch(n);
  const prev = d.steps[i];
  d.steps[i] = { v, ok: !!ok };
  if (ok && !prev?.ok) logActivity();
  persist(); emit('step', { n, i, ok });
  return d;
}
export function setField(n, field, value) {
  const d = touch(n);
  d[field] = value;
  if (value && (field === 'note' || field === 'reflection')) state.flags.wroteNote = true;
  persist(); emit('field', { n, field });
}
/** Завершение дня. Только вперёд: правки никогда не снимают завершение. */
export function completeDay(n) {
  const d = touch(n);
  if (d.done) return { first: false };
  const prevDone = doneDays();
  const today = dateKey();
  const lastTouch = Object.entries(state.log).filter(([k]) => k < today).map(([k]) => k).sort().pop();
  if (lastTouch && prevDone.length) {
    const gap = (new Date(today) - new Date(lastTouch)) / 86400000;
    if (gap >= 3) state.flags.returned = true;
  }
  d.done = true;
  d.completedAt = new Date().toISOString();
  logActivity();
  persist(true); emit('complete', { n });
  return { first: true };
}
export function toggleBookmark(n) {
  const i = state.bookmarks.indexOf(n);
  if (i >= 0) state.bookmarks.splice(i, 1); else state.bookmarks.push(n);
  persist(); emit('bookmark', { n });
  return i < 0;
}
export const isBookmarked = (n) => state.bookmarks.includes(n);
export function setName(name) { state.name = name.trim().slice(0, 40); persist(true); emit('name'); }
export function setSetting(k, v) { state.settings[k] = v; persist(true); emit('settings'); }
export function markAchSeen(ids) { for (const id of ids) if (!state.seenAch.includes(id)) state.seenAch.push(id); persist(); emit('ach'); }
export function recordAch(id) { if (!state.achAt[id]) { state.achAt[id] = new Date().toISOString(); persist(true); return true; } return false; }

// ---- синхронизация ----
export function clearDirty(nums) { state.dirty = state.dirty.filter((n) => !nums.includes(n)); persist(true); }
export function setLastSync(iso) { state.lastSync = iso; persist(true); emit('sync'); }

/** Слияние строки с сервера. Правило: завершение монотонно (никогда не снимается). */
export function mergeRemote(row) {
  const n = row.day;
  if (!(n >= 1 && n <= 30)) return false;
  const local = state.days[n];
  const remoteUpd = row.updated_at || null;
  const remote = {
    steps: row.steps && typeof row.steps === 'object' ? row.steps : {},
    outcome: row.outcome || '', note: row.note || '', reflection: row.reflection || '',
    done: !!row.completed, completedAt: row.completed_at || null, updatedAt: remoteUpd,
  };
  if (!local) { state.days[n] = remote; return true; }
  const remoteNewer = !local.updatedAt || (remoteUpd && remoteUpd > local.updatedAt);
  let changed = false;
  if (remoteNewer && !state.dirty.includes(n)) {
    const done = local.done || remote.done;
    const completedAt = [local.completedAt, remote.completedAt].filter(Boolean).sort()[0] || null;
    state.days[n] = { ...remote, done, completedAt };
    changed = true;
  } else if (remote.done && !local.done) {
    local.done = true; local.completedAt = remote.completedAt; changed = true;
    if (!state.dirty.includes(n)) state.dirty.push(n);
  }
  return changed;
}
export function mergeRemoteActivity(rows) {
  let changed = false;
  for (const r of rows || []) { if (r.day && (state.log[r.day] || 0) < r.actions) { state.log[r.day] = r.actions; changed = true; } }
  return changed;
}
export function pullApplied() { persist(true); emit('pull'); }

// ---- экспорт / импорт / сброс ----
export function exportData() {
  return JSON.stringify({ app: 'vyshe', exportedAt: new Date().toISOString(), data: state }, null, 2);
}
export function importData(text) {
  const parsed = JSON.parse(text);
  const data = parsed?.app === 'vyshe' ? parsed.data : parsed;
  if (!data || typeof data !== 'object') throw new Error('Неверный файл');
  const incoming = migrate(data);
  let n = 0;
  for (const [k, d] of Object.entries(incoming.days)) {
    const cur = state.days[k];
    if (!cur || (d.updatedAt || '') > (cur.updatedAt || '') || (d.done && !cur.done)) {
      state.days[k] = { ...d, done: d.done || !!cur?.done }; if (!state.dirty.includes(Number(k))) state.dirty.push(Number(k)); n++;
    }
  }
  for (const [k, v] of Object.entries(incoming.log)) state.log[k] = Math.max(state.log[k] || 0, v);
  for (const b of incoming.bookmarks) if (!state.bookmarks.includes(b)) state.bookmarks.push(b);
  if (!state.name && incoming.name) state.name = incoming.name;
  persist(true); emit('pull');
  return n;
}
export function resetLocal() {
  const keep = { settings: state.settings };
  state = { ...fresh(), ...keep };
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* ignore */ }
  emit('pull');
}
export function allStatePointer() { return state; }
