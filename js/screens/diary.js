import { h, ic, html, fmtDate, debounce, toast } from '../ui.js';
import { tile } from '../icons.js';
import { stages, stageDays, getDay } from '../content.js';
import { state, hasEntry, isDone, getDayState, setField } from '../store.js';
import { daySummary } from '../widgets.js';

const openSet = new Set();

export function qaBlock(items) {
  return items.map((it) => h('div', { class: 'qa' }, it.k ? h('div', { class: 'k' }, it.k) : null,
    it.list ? h('ul', null, it.list.map((x) => h('li', null, x))) : h('div', { class: 'v' }, it.v)));
}
function plainText(n) {
  const d = getDay(n); const ds = getDayState(n);
  const parts = [d.title, ds.note, ds.reflection, ds.outcome];
  for (const s of daySummary(n)) for (const it of s.items) parts.push(it.k, it.v, ...(it.list || []));
  return parts.filter(Boolean).join(' ').toLowerCase();
}

export function renderDiary(root) {
  const screen = h('div', { class: 'screen' });
  screen.append(h('div', { class: 'page-head' }, h('div', { class: 'eyebrow' }, 'Твои записи'), h('h1', { style: { marginTop: '8px' } }, 'Дневник'),
    h('p', null, 'Все ответы собраны здесь. Их можно перечитывать и менять — завершение дня не сбрасывается.')));

  const total = Array.from({ length: 30 }, (_, i) => i + 1).filter(hasEntry).length;
  const list = h('div');
  if (total === 0) {
    screen.append(h('div', { class: 'card empty' }, html(tile('diary', { size: 56 })), h('h3', null, 'Пока здесь пусто'), h('p', { class: 'small muted', style: { margin: '6px 0 4px' } }, 'Записи появятся после первой практики.'),
      h('a', { class: 'btn', href: '#/day/1' }, 'Начать с первого дня')));
    root.replaceChildren(screen); return;
  }
  const q = h('input', { class: 'inp', type: 'search', placeholder: 'Поиск по записям', 'aria-label': 'Поиск по записям' });
  screen.append(h('div', { class: 'searchbox' }, ic('search', { size: 20 }), q), list);

  const draw = () => {
    const needle = q.value.trim().toLowerCase();
    list.textContent = '';
    let shown = 0;
    for (const s of stages()) {
      const nums = stageDays(s).filter(hasEntry).filter((n) => !needle || plainText(n).includes(needle));
      if (!nums.length) continue;
      shown += nums.length;
      list.append(h('div', { class: 'stage-sec' }, html(tile(s.icon, { size: 32 })), h('h2', null, s.title), h('span', { class: 'pill' }, String(nums.length))));
      for (const n of nums) list.append(entry(n, !!needle));
    }
    if (!shown) list.append(h('div', { class: 'card empty' }, h('p', { class: 'muted' }, 'Ничего не найдено. Попробуй другое слово.')));
  };
  q.addEventListener('input', debounce(draw, 150));
  draw();
  root.replaceChildren(screen);
}

function entry(n, forceOpen) {
  const d = getDay(n); const ds = getDayState(n);
  const el = h('div', { class: 'entry' + (openSet.has(n) || forceOpen ? ' open' : '') });
  const body = h('div', { class: 'entry-b' });
  let built = false;
  const build = () => {
    if (built) return; built = true;
    const sum = daySummary(n);
    for (const s of sum) {
      if (!s.items.length) { body.append(h('div', { class: 'qa' }, h('div', { class: 'k' }, s.title), h('div', { class: 'v muted' }, s.ok ? 'Шаг отмечен выполненным' : ''))); continue; }
      body.append(h('div', { class: 'qa', style: { marginTop: '16px' } }, h('div', { class: 'k', style: { color: 'var(--accent)' } }, `Шаг ${s.step + 1} · ${s.title}`)), ...qaBlock(s.items));
    }
    if (ds.outcome) body.append(h('div', { class: 'qa' }, h('div', { class: 'k' }, 'Итог дня'), h('div', { class: 'v' }, ds.outcome)));
    const mk = (field, lbl, ph) => {
      const t = h('textarea', { class: 'inp', rows: 2, placeholder: ph, maxlength: 1500 });
      t.value = getDayState(n)[field] || '';
      t.addEventListener('input', () => setField(n, field, t.value));
      return h('div', { class: 'qa' }, h('div', { class: 'k' }, lbl), t);
    };
    body.append(mk('note', 'Заметка', 'Добавить заметку'), mk('reflection', d.reflection_question, 'Рефлексия — по желанию'));
    body.append(h('a', { class: 'btn secondary', href: `#/day/${n}`, style: { marginTop: '16px' } }, ic('edit', { size: 18 }), 'Редактировать ответы'));
  };
  const head = h('button', { class: 'entry-h', 'aria-expanded': el.classList.contains('open') ? 'true' : 'false', onclick: () => {
    const open = !el.classList.contains('open'); el.classList.toggle('open', open); head.setAttribute('aria-expanded', open); open ? openSet.add(n) : openSet.delete(n); if (open) build();
  } },
    h('span', { class: 'step-n', style: { background: isDone(n) ? 'var(--accent)' : 'var(--surface-2)', color: isDone(n) ? '#fff' : 'inherit' } }, String(n)),
    h('span', { class: 'grow' }, h('div', { class: 'step-t' }, d.title), h('div', { class: 'step-s' }, isDone(n) ? `Завершён${ds.completedAt ? ' · ' + fmtDate(ds.completedAt) : ''}` : 'В процессе')),
    ic('forward', { size: 18, cls: 'chev' }));
  el.append(head, body);
  if (el.classList.contains('open')) build();
  return el;
}
