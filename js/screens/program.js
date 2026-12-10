import { h, ic, bar, html } from '../ui.js';
import { tile } from '../icons.js';
import { state, isDone, nextDay, isBookmarked, stepsOkCount } from '../store.js';
import { stages, stageDays, getDay } from '../content.js';

export function renderProgram(root) {
  const nxt = nextDay();
  const screen = h('div', { class: 'screen' });
  screen.append(h('div', { class: 'page-head' }, h('div', { class: 'eyebrow' }, '30 дней · 4 этапа'), h('h1', { style: { marginTop: '8px' } }, 'Твоя программа'),
    h('p', null, 'Все дни открыты. Рекомендуем идти по порядку, но можно вернуться к любому. Ничего не сбрасывается.')));

  const bms = state.bookmarks.slice().sort((a, b) => a - b);
  if (bms.length) {
    screen.append(h('div', { class: 'card' }, h('div', { class: 'row', style: { marginBottom: '8px' } }, ic('bookmark', { size: 20, active: true }), h('b', null, 'Закладки')),
      h('div', { class: 'chips' }, bms.map((n) => h('a', { class: 'chip on', href: `#/day/${n}`, style: { textDecoration: 'none', color: 'inherit' } }, `День ${n}`)))));
  }

  for (const s of stages()) {
    const ds = stageDays(s); const k = ds.filter(isDone).length;
    const grid = h('div', { class: 'days' }, ds.map((n) => {
      const d = getDay(n); const done = isDone(n); const part = !done && stepsOkCount(n) > 0;
      return h('a', { class: 'day-cell' + (done ? ' done' : n === nxt ? ' next' : ''), href: `#/day/${n}`, 'aria-label': `День ${n}. ${d.title}${done ? ', завершён' : ''}` },
        done ? ic('check', { size: 16 }) : null, h('span', null, String(n).padStart(2, '0')),
        isBookmarked(n) ? h('span', { class: 'bm' }, ic('bookmark', { size: 12 })) : null, part ? h('span', { class: 'part' }) : null);
    }));
    screen.append(h('section', { class: 'stage' },
      h('div', { class: 'stage-head' }, html(tile(s.icon, { size: 52, active: k > 0 })),
        h('div', { class: 'grow' }, h('div', { class: 'row between' }, h('h3', null, s.title), h('span', { class: 'pill' + (k === ds.length ? ' accent' : '') }, `${k}/${ds.length}`)),
          h('div', { class: 'small muted', style: { marginTop: '2px' } }, `Дни ${s.from}–${s.to} · ${s.desc}`), bar((k / ds.length) * 100))),
      grid));
  }
  screen.append(h('div', { class: 'legend' }, h('span', null, h('i', { class: 'd' }), 'завершён'), h('span', null, h('i', { class: 'n' }), 'следующий'), h('span', null, h('i'), 'доступен')));
  root.replaceChildren(screen);
}
