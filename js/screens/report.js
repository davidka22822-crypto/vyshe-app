import { h, ic, ring, bar, html, fmtDateFull } from '../ui.js';
import { tile } from '../icons.js';
import { stages, stageDays, getDay } from '../content.js';
import { state, doneDays, isDone, hasText, stepsOkCount } from '../store.js';
import { daySummary } from '../widgets.js';
import { qaBlock } from './diary.js';

const SECTIONS = [
  { day: 1, title: 'Точка А (день 1)', icon: 'flag' },
  { day: 7, title: 'Мои ориентиры на месяц', icon: 'mind' },
  { day: 15, title: 'Моя система дисциплины', icon: 'discipline' },
  { day: 22, title: 'Мои финансовые правила', icon: 'finance' },
  { day: 29, title: 'План обучения на 14 дней', icon: 'learn' },
  { day: 30, title: 'Итоги и следующий шаг (день 30)', icon: 'trophy' },
];

export function renderReport(root) {
  const done = doneDays();
  const pct = Math.round((done.length / 30) * 100);
  const first = done.map((n) => state.days[n].completedAt).filter(Boolean).sort();
  const screen = h('div', { class: 'screen' });
  screen.append(h('a', { class: 'back', href: '#/home' }, ic('back', { size: 18 }), 'На главную'));
  screen.append(h('div', { class: 'page-head' }, h('div', { class: 'eyebrow' }, 'Финиш · ВЫШЕ'), h('h1', { style: { marginTop: '8px' } }, 'Твои итоги'),
    h('p', null, 'Здесь собрана фактическая работа, которую ты проделал(а). Это отчёт о действиях, а не оценка личности.')));
  screen.append(h('div', { class: 'card hero' }, h('div', { class: 'row', style: { gap: '18px' } }, ring(pct, { size: 96, stroke: 10, label: `${done.length}/30` }),
    h('div', { class: 'grow' }, h('div', { class: 'small', style: { opacity: .8 } }, done.length === 30 ? 'Все дни завершены' : `Завершено ${done.length} из 30 — итоги обновляются по мере прохождения`),
      first.length ? h('div', { class: 'xs', style: { opacity: .65, marginTop: '6px' } }, `${fmtDateFull(first[0])} — ${fmtDateFull(first[first.length - 1])}`) : null))));
  screen.append(h('div', { class: 'stat-grid' },
    h('div', { class: 'stat' }, h('b', null, String(Object.keys(state.days).reduce((s, n) => s + stepsOkCount(Number(n)), 0))), h('span', null, 'шагов практики')),
    h('div', { class: 'stat' }, h('b', null, String(Object.values(state.days).filter(hasText).length)), h('span', null, 'дней с заметками'))));

  screen.append(h('div', { class: 'section-title' }, h('h2', null, 'По направлениям')));
  const dirs = h('div', { class: 'card', style: { margin: 0 } });
  for (const s of stages()) { const ds = stageDays(s); const k = ds.filter(isDone).length; dirs.append(h('div', { class: 'row', style: { padding: '8px 0' } }, html(tile(s.icon, { size: 38, active: k === ds.length })), h('div', { class: 'grow' }, h('div', { class: 'row between' }, h('b', null, s.title), h('span', { class: 'small muted' }, `${k}/${ds.length}`)), h('div', { style: { marginTop: '8px' } }, bar((k / ds.length) * 100))))); }
  screen.append(dirs);

  let any = false;
  for (const sec of SECTIONS) {
    const items = daySummary(sec.day).flatMap((s) => s.items);
    if (!items.length) continue;
    any = true;
    screen.append(h('div', { class: 'section-title' }, h('div', { class: 'row' }, html(tile(sec.icon, { size: 32 })), h('h2', null, sec.title)), h('a', { href: `#/day/${sec.day}` }, 'Открыть')));
    screen.append(h('div', { class: 'card', style: { margin: 0 } }, qaBlock(items)));
  }
  if (!any) screen.append(h('div', { class: 'card empty', style: { marginTop: '20px' } }, h('p', { class: 'muted' }, 'Ключевые записи появятся здесь, когда ты пройдёшь соответствующие дни.')));
  screen.append(h('a', { class: 'btn', href: '#/diary' }, 'Перечитать дневник'));
  root.replaceChildren(screen);
}
