import { h, ic, ring, bar, html, fmtDate, dateKey, plural } from '../ui.js';
import { tile } from '../icons.js';
import { stages, stageDays, getDay } from '../content.js';
import { state, doneDays, stepsOkCount, hasText, isDone } from '../store.js';

export function renderStats(root) {
  const done = doneDays();
  const pct = Math.round((done.length / 30) * 100);
  const steps = Object.keys(state.days).map(Number).reduce((s, n) => s + stepsOkCount(n), 0);
  const notes = Object.values(state.days).filter(hasText).length;
  const screen = h('div', { class: 'screen' });
  screen.append(h('div', { class: 'page-head' }, h('div', { class: 'eyebrow' }, 'Факты, а не оценки'), h('h1', { style: { marginTop: '8px' } }, 'Твоя статистика'),
    h('p', null, 'Только то, что ты действительно сделал. Пропуски ничего не обнуляют.')));

  screen.append(h('div', { class: 'card hero' }, h('div', { class: 'row', style: { gap: '18px' } },
    ring(pct, { size: 104, stroke: 11, label: pct + '%', sub: 'программы' }),
    h('div', { class: 'grow' }, h('div', { style: { fontSize: '34px', fontWeight: 800, letterSpacing: '-1px' } }, `${done.length}/30`), h('div', { class: 'small', style: { opacity: .7 } }, 'завершённых дней'),
      done.length ? h('div', { class: 'small', style: { opacity: .7, marginTop: '6px' } }, state.startedAt ? 'Начало: ' + fmtDate(state.startedAt) : '') : null))));

  screen.append(h('div', { class: 'stat-grid', style: { marginTop: '12px' } },
    h('div', { class: 'stat' }, h('b', null, String(steps)), h('span', null, 'выполненных шагов практики')),
    h('div', { class: 'stat' }, h('b', null, String(done.length)), h('span', null, 'выполненных главных практик')),
    h('div', { class: 'stat' }, h('b', null, String(notes)), h('span', null, `${plural(notes, 'запись', 'записи', 'записей')} и заметок`)),
    h('div', { class: 'stat' }, h('b', null, String(Object.keys(state.log).length)), h('span', null, 'дней с активностью'))));

  // направления
  screen.append(h('div', { class: 'section-title' }, h('h2', null, 'Прогресс по направлениям')));
  const dirs = h('div', { class: 'card', style: { margin: 0 } });
  for (const s of stages()) {
    const ds = stageDays(s); const k = ds.filter(isDone).length;
    dirs.append(h('div', { class: 'row', style: { padding: '8px 0' } }, html(tile(s.icon, { size: 40, active: k > 0 })),
      h('div', { class: 'grow' }, h('div', { class: 'row between' }, h('b', null, s.title), h('span', { class: 'small muted' }, `${k}/${ds.length}`)), h('div', { style: { marginTop: '8px' } }, bar((k / ds.length) * 100)))));
  }
  screen.append(dirs);

  // активность — 14 дней
  const today = new Date();
  const days14 = Array.from({ length: 14 }, (_, i) => { const d = new Date(today); d.setDate(today.getDate() - (13 - i)); return d; });
  const max = Math.max(1, ...days14.map((d) => state.log[dateKey(d)] || 0));
  screen.append(h('div', { class: 'section-title' }, h('h2', null, 'Активность по дням'), h('span', { class: 'xs muted' }, '14 дней')));
  screen.append(h('div', { class: 'card', style: { margin: 0 } }, h('div', { class: 'small muted' }, 'Высота столбца — число действий: выполненных шагов и завершений дней.'),
    h('div', { class: 'bars' }, days14.map((d) => { const v = state.log[dateKey(d)] || 0; const i = h('i', { class: v ? 'on' : '', title: `${fmtDate(d.toISOString())}: ${v}` }); i.style.height = v ? Math.max(8, (v / max) * 100) + '%' : '4px'; return h('div', null, i, h('span', null, String(d.getDate()))); }))));

  // календарь месяца
  const y = today.getFullYear(), m = today.getMonth();
  const first = new Date(y, m, 1), len = new Date(y, m + 1, 0).getDate();
  const offset = (first.getDay() + 6) % 7;
  const cal = h('div', { class: 'cal' }, ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'].map((x) => h('b', null, x)));
  for (let i = 0; i < offset; i++) cal.append(h('i', { class: 'blank' }));
  for (let d = 1; d <= len; d++) {
    const k = dateKey(new Date(y, m, d)); const v = state.log[k] || 0;
    cal.append(h('i', { class: (v ? (v >= 4 ? 'l3' : v >= 2 ? 'l2' : 'l1') : '') + (d === today.getDate() ? ' today' : '') }, String(d)));
  }
  screen.append(h('div', { class: 'section-title' }, h('h2', null, 'Календарь'), h('span', { class: 'xs muted' }, today.toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' }))));
  screen.append(h('div', { class: 'card', style: { margin: 0 } }, cal));

  // история
  screen.append(h('div', { class: 'section-title' }, h('h2', null, 'История прохождения')));
  const hist = done.map((n) => ({ n, at: state.days[n].completedAt })).sort((a, b) => (b.at || '').localeCompare(a.at || ''));
  screen.append(h('div', { class: 'card', style: { margin: 0, paddingTop: '6px', paddingBottom: '6px' } }, hist.length
    ? hist.map(({ n, at }) => h('a', { class: 'hist', href: `#/day/${n}` }, html(tile('checkCircle', { size: 38, active: true })), h('div', { class: 'grow' }, h('b', null, `День ${n}. ${getDay(n).title}`), h('div', { class: 'xs muted' }, at ? `Завершён ${fmtDate(at)}` : 'Завершён')), ic('forward', { size: 18 })))
    : h('div', { class: 'small muted', style: { padding: '14px 0' } }, 'Завершённые дни появятся здесь.')));

  if (done.length === 30) screen.append(h('a', { class: 'btn', href: '#/report' }, 'Открыть итоги программы', ic('arrowRight', { size: 20 })));
  screen.append(h('div', { class: 'hint', style: { textAlign: 'center', marginTop: '18px' } }, 'Пропущенные дни не сбрасывают прогресс. Возвращайся тогда, когда готов(а).'));
  root.replaceChildren(screen);
}
