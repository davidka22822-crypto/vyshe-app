import { h, ic, ring, bar, fmtDate, joinParts, plural, dateKey } from '../ui.js';
import { tile } from '../icons.js';
import { html } from '../ui.js';
import { state, doneDays, nextDay, stepsOkCount, isDone, hasEntry } from '../store.js';
import { stages, stageDays, getDay } from '../content.js';
import { earned } from '../achievements.js';

export function renderHome(root) {
  const done = doneDays();
  const pct = Math.round((done.length / 30) * 100);
  const n = nextDay();
  const d = getDay(n);
  const finished = done.length === 30;
  const started = hasEntry(n) && !isDone(n);
  const name = state.name?.trim();

  const screen = h('div', { class: 'screen' });

  screen.append(h('div', { class: 'page-head' },
    h('div', { class: 'eyebrow' }, finished ? 'Программа завершена' : done.length ? 'Продолжаем' : 'Твоя программа начинается здесь'),
    h('div', { class: 'hello' }, name ? `Привет, ${name}.` : 'Привет.', h('br'), finished ? 'Ты прошёл(а) все 30 дней.' : 'Продолжим движение?'),
    h('p', null, 'Не нужно быть идеальным. Достаточно делать следующий шаг.')));

  // общий прогресс
  screen.append(h('div', { class: 'card hero' },
    h('div', { class: 'row', style: { gap: '16px' } },
      ring(pct, { size: 84, stroke: 9, label: pct + '%' }),
      h('div', { class: 'grow' }, h('div', { class: 'xs', style: { opacity: .7, letterSpacing: '1.2px' } }, 'ОБЩИЙ ПРОГРЕСС'),
        h('div', { style: { fontSize: '30px', fontWeight: 800, letterSpacing: '-1px' } }, `${done.length}/30`),
        h('div', { class: 'small', style: { opacity: .7 } }, done.length === 0 ? 'Пока ни одного дня — всё впереди' : `${done.length} ${plural(done.length, 'день завершён', 'дня завершено', 'дней завершено')}`)))));

  // карточка текущего дня
  if (finished) {
    screen.append(h('div', { class: 'card' }, h('div', { class: 'eyebrow' }, 'Итоги'), h('h2', { style: { marginTop: '6px' } }, 'Посмотри, что получилось'),
      h('p', { class: 'small muted', style: { marginTop: '6px' } }, 'Собраны твои реальные записи и ответы за 30 дней.'),
      h('a', { class: 'btn', href: '#/report' }, 'Открыть итоги ', ic('arrowRight', { size: 20 }))));
  } else {
    const okc = stepsOkCount(n);
    screen.append(h('div', { class: 'card' },
      h('div', { class: 'row between' }, h('div', { class: 'eyebrow' }, 'Следующий шаг'), h('span', { class: 'pill' }, ic('timer', { size: 14 }), d.estimated_time)),
      h('h2', { style: { marginTop: '8px', fontSize: '22px' } }, `День ${n}. ${d.title}`),
      h('p', { class: 'small muted', style: { marginTop: '6px' } }, d.intro.length > 120 ? d.intro.slice(0, 117).replace(/\s+\S*$/, '') + '…' : d.intro),
      started ? h('div', { style: { marginTop: '12px' } }, bar((okc / d.steps.length) * 100), h('div', { class: 'xs muted', style: { marginTop: '6px' } }, `Выполнено шагов: ${okc} из ${d.steps.length}`)) : null,
      h('a', { class: 'btn', href: `#/day/${n}` }, started ? 'Продолжить' : done.length ? 'Открыть день' : 'Начать', ic('arrowRight', { size: 20 }))));
  }

  // четыре направления
  screen.append(h('div', { class: 'section-title' }, h('h2', null, 'Четыре направления'), h('a', { href: '#/program' }, 'Вся программа')));
  const tiles = h('div', { class: 'tiles' });
  for (const s of stages()) {
    const ds = stageDays(s); const k = ds.filter(isDone).length;
    tiles.append(h('a', { class: 'dir', href: `#/program` },
      html(tile(s.icon, { size: 44, active: k > 0 })), h('b', null, s.title), h('div', { class: 'xs' }, `Дни ${s.from}–${s.to}`), bar((k / ds.length) * 100), h('div', { class: 'xs' }, `${k} из ${ds.length}`)));
  }
  screen.append(tiles);

  // активность за неделю (реальные данные)
  const today = new Date();
  const wd = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
  const days7 = Array.from({ length: 7 }, (_, i) => { const dt = new Date(today); dt.setDate(today.getDate() - (6 - i)); return dt; });
  const activeCount = days7.filter((dt) => state.log[dateKey(dt)]).length;
  screen.append(h('div', { class: 'section-title' }, h('h2', null, 'Активность'), h('a', { href: '#/stats' }, 'Статистика')));
  screen.append(h('div', { class: 'card', style: { margin: 0 } },
    h('div', { class: 'small muted' }, activeCount ? `За последние 7 дней — дней с занятиями: ${activeCount}` : 'За последние 7 дней занятий пока нет. Это нормально — возвращайся, когда будешь готов.'),
    h('div', { class: 'week' }, days7.map((dt, i) => h('div', { class: i === 6 ? 'today' : '' }, h('i', { class: state.log[dateKey(dt)] ? 'on' : '' }), wd[dt.getDay()])))));

  // достижения
  const ach = earned().slice(0, 3);
  screen.append(h('div', { class: 'section-title' }, h('h2', null, 'Последние достижения')));
  screen.append(h('div', { class: 'card', style: { margin: 0, paddingTop: '6px', paddingBottom: '6px' } },
    ach.length ? ach.map((a) => h('div', { class: 'ach' }, html(tile(a.icon, { size: 42, active: true })), h('div', { class: 'grow' }, h('b', null, a.title), h('div', { class: 'xs muted' }, joinParts(' · ', a.desc, fmtDate(state.achAt[a.id]))))))
      : h('div', { class: 'small muted', style: { padding: '12px 0' } }, 'Достижения появляются за реальные действия. Первое — после завершения первого дня.')));

  root.replaceChildren(screen);
}
