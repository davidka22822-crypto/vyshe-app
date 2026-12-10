// Содержание программы: встроенный program.json + серверные правки из админ-панели (если есть).
const OVERRIDE_KEY = 'vysh_program_override';
export let program = null;

export const ICON_BY_STAGE = { mindset: 'mind', discipline: 'discipline', finance: 'finance', learning: 'learn' };

function validDay(d) {
  return d && Number.isInteger(d.day) && d.day >= 1 && d.day <= 30 && typeof d.title === 'string'
    && Array.isArray(d.steps) && d.steps.length > 0 && d.steps.every((s) => s && typeof s.t === 'string' && Array.isArray(s.w));
}

export async function loadProgram() {
  const res = await fetch('data/program.json', { cache: 'no-cache' });
  if (!res.ok) throw new Error('program.json: ' + res.status);
  const base = await res.json();
  let over = {};
  try { over = JSON.parse(localStorage.getItem(OVERRIDE_KEY) || '{}'); } catch { over = {}; }
  base.days = base.days.map((d) => (validDay(over[d.day]) ? { ...d, ...over[d.day], day: d.day, stage: d.stage } : d));
  program = base;
  return program;
}

/** Применить правки с сервера (список {day, content}) и запомнить для офлайна */
export function applyServerDays(rows) {
  if (!program || !Array.isArray(rows)) return false;
  const over = {};
  for (const r of rows) if (validDay({ ...r.content, day: r.day })) over[r.day] = { ...r.content, day: r.day };
  try { localStorage.setItem(OVERRIDE_KEY, JSON.stringify(over)); } catch { /* ignore */ }
  let changed = false;
  program.days = program.days.map((d) => {
    const o = over[d.day];
    if (o && JSON.stringify(o) !== JSON.stringify({ ...d })) { changed = true; return { ...d, ...o, day: d.day, stage: d.stage }; }
    return d;
  });
  return changed;
}

export const days = () => program.days;
export const stages = () => program.stages;
export const getDay = (n) => program.days.find((d) => d.day === Number(n));
export const stageOf = (n) => program.stages.find((s) => n >= s.from && n <= s.to);
export const stageDays = (s) => Array.from({ length: s.to - s.from + 1 }, (_, i) => s.from + i);
