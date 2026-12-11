import { h, ic, ring, bar, sheet, toast, haptic, html, plural, stableScroll, revealIn, alignTop } from '../ui.js';
import { tile } from '../icons.js';
import { getDay, stageOf, stages } from '../content.js';
import { state, getDayState, setStep, setField, completeDay, isDone, isBookmarked, toggleBookmark, stepsOkCount, doneDays, nextDay, hasEntry } from '../store.js';
import { mountStep } from '../widgets.js';
import { checkAchievements } from '../achievements.js';

const OUTCOMES = ['Сделал сам', 'Начал, продолжу', 'Понял важное', 'Нужно вернуться'];
const STAGE_DEFS = [
  { id: 'theory', name: 'Теория' },
  { id: 'practice', name: 'Практика' },
  { id: 'task', name: 'Задание' },
  { id: 'result', name: 'Результат' },
];
const lastStage = new Map(); // день → этап, чтобы вернуться туда же в рамках сессии

export function renderDay(root, n) {
  const d = getDay(n);
  if (!d) { location.hash = '#/program'; return; }
  const st = stageOf(n);
  const stageNo = stages().indexOf(st) + 1;
  const total = d.steps.length;
  const taskIdx = total - 1;                                   // последний шаг — «Задание»
  const practiceIdx = Array.from({ length: total - 1 }, (_, i) => i); // остальные — «Практика»
  const defs = STAGE_DEFS.filter((x) => x.id !== 'practice' || practiceIdx.length);
  const ok = (i) => !!getDayState(n).steps[i]?.ok;
  const practiceOk = () => practiceIdx.filter(ok).length;

  const screen = h('div', { class: 'screen' });
  screen.append(h('a', { class: 'back', href: '#/program' }, ic('back', { size: 18 }), 'Все дни'));

  // ---------- шапка ----------
  const bm = h('button', { class: 'bm-btn' + (isBookmarked(n) ? ' on' : ''), 'aria-label': 'Закладка', 'aria-pressed': isBookmarked(n) ? 'true' : 'false', onclick: () => {
    const on = toggleBookmark(n); bm.classList.toggle('on', on); bm.setAttribute('aria-pressed', on); toast(on ? 'Добавлено в закладки' : 'Убрано из закладок', { icon: 'bookmark' });
  } }, ic('bookmark', { size: 22 }));
  const countEl = h('span', { class: 'pill accent' });
  const progEl = h('div');
  screen.append(h('div', { class: 'day-hero' }, bm,
    h('div', { class: 'num' }, `День ${n} из 30 · этап ${stageNo}: ${st.title}`),
    h('h1', null, d.title),
    h('div', { class: 'meta' }, h('span', { class: 'pill' }, ic('timer', { size: 14 }), d.estimated_time), countEl)));
  screen.append(h('div', { class: 'day-prog' }, progEl));

  // ---------- полоса этапов ----------
  const stageBar = h('div', { class: 'stagebar', role: 'tablist', 'aria-label': 'Этапы дня' });
  const tabs = {};
  defs.forEach((x, k) => {
    const num = h('span', { class: 'sn' }, String(k + 1));
    const b = h('button', { type: 'button', class: 'stab', role: 'tab', 'aria-selected': 'false', onclick: () => { haptic(8); showStage(x.id, true); } }, num, h('span', { class: 'sl' }, x.name));
    tabs[x.id] = { b, num }; stageBar.append(b);
  });
  screen.append(stageBar);

  const panels = {};
  const panel = (id, ...kids) => { const el = h('section', { class: 'panel', hidden: true, role: 'tabpanel' }, ...kids); panels[id] = el; return el; };
  const head = (k, title, sub) => h('div', { class: 'p-head' }, h('div', { class: 'eyebrow' }, `Этап ${k} — ${title}`), sub ? h('p', { class: 'small muted' }, sub) : null);
  const nextBtn = (label, to) => h('button', { type: 'button', class: 'btn', onclick: () => { haptic(10); showStage(to, true); } }, label, ic('arrowRight', { size: 20 }));
  const stNo = (id) => defs.findIndex((x) => x.id === id) + 1;

  // ---------- шаги (общий конструктор) ----------
  const stepEls = {};
  function makeStep(i, { collapsible, onNext, nextLabel }) {
    const step = d.steps[i];
    const numEl = h('span', { class: 'step-n' });
    const subEl = h('div', { class: 'step-s' });
    const body = h('div', { class: 'step-b' });
    const work = h('div');
    const nextRow = h('div', { class: 'step-next', hidden: true }, h('button', { type: 'button', class: 'btn', onclick: () => { haptic(10); onNext(i); } }, nextLabel, ic('arrowRight', { size: 20 })));
    body.append(work, nextRow);
    const setStatus = (v) => {
      numEl.replaceChildren(v ? ic('check', { size: 18 }) : String(i + 1));
      subEl.textContent = v ? 'Выполнено' : 'Нужно выполнить';
      el.classList.toggle('ok', !!v);
      nextRow.hidden = !v;
    };
    let mounted = false;
    const mount = () => { // каждый раз заново: варианты зависят от ответов предыдущих шагов
      mounted = true;
      work.replaceChildren(mountStep(n, i, step, getDayState(n).steps[i], (vals, okNow) => {
        const was = ok(i);
        setStep(n, i, vals, okNow);
        setStatus(okNow); refresh();
        if (okNow && !was) haptic(18);
      }));
    };
    const headEl = h(collapsible ? 'button' : 'div', { class: 'step-h' + (collapsible ? '' : ' static'), 'aria-expanded': collapsible ? 'false' : null, onclick: collapsible ? () => setOpen(i, !el.classList.contains('open')) : null },
      numEl, h('span', { class: 'grow' }, h('div', { class: 'step-t' }, step.t), subEl), collapsible ? ic('forward', { size: 18, cls: 'chev' }) : null);
    const el = h('div', { class: 'step' + (collapsible ? '' : ' solo') }, headEl, body);
    el._open = (v, force) => { const was = el.classList.contains('open'); el.classList.toggle('open', v); if (collapsible) headEl.setAttribute('aria-expanded', v); if (v && (!was || !mounted || force)) mount(); };
    setStatus(ok(i));
    stepEls[i] = el;
    return el;
  }
  // раскрытие: одновременно открыт один шаг; страница не «прыгает» — якорем служит сам шаг
  function setOpen(i, willOpen) {
    stableScroll(stepEls[i], () => practiceIdx.forEach((j) => stepEls[j]._open(j === i ? willOpen : false)));
    if (willOpen) revealIn(stepEls[i]);
  }
  function afterPractice(i) {
    // Всегда ведём к первому незавершённому шагу, даже если пользователь открыл
    // практику не по порядку. Так нельзя случайно перескочить через задание.
    const nxt = practiceIdx.find((j) => !ok(j));
    if (nxt != null) setOpen(nxt, true);
    else showStage('task', true);
  }

  // ---------- 1. Теория ----------
  const th = d.theory || {};
  const points = Array.isArray(th.points) ? th.points.filter(Boolean) : [];
  panel('theory',
    head(1, 'ТЕОРИЯ', 'Прочитай за минуту — и переходи к делу.'),
    h('p', { class: 'bodytext lead' }, d.intro),
    th.why ? h('div', { class: 'card theory' }, h('div', { class: 'k' }, 'Зачем это тебе'), h('p', { class: 'bodytext' }, th.why)) : null,
    points.length ? h('div', { class: 'card theory' }, h('div', { class: 'k' }, 'Главное'), h('ul', { class: 'points' }, points.map((t) => h('li', null, t)))) : null,
    th.example ? h('div', { class: 'card theory example' }, h('div', { class: 'k' }, 'Пример из жизни'), h('p', { class: 'bodytext' }, th.example)) : null,
    nextBtn(practiceIdx.length ? 'К практике' : 'К заданию', practiceIdx.length ? 'practice' : 'task'));

  // ---------- 2. Практика ----------
  if (practiceIdx.length) {
    const box = h('div', { class: 'steps' });
    practiceIdx.forEach((i) => box.append(makeStep(i, { collapsible: true, onNext: afterPractice, nextLabel: i === practiceIdx[practiceIdx.length - 1] ? 'К заданию' : 'Следующее упражнение' })));
    panel('practice', head(2, 'ПРАКТИКА', 'Применим теорию: выбирай, заполняй, сопоставляй. Ответы сохраняются сами.'), box);
  }

  // ---------- 3. Задание ----------
  panel('task',
    head(stNo('task'), 'ЗАДАНИЕ', 'Одно конкретное действие и запись результата.'),
    h('div', { class: 'card task' }, h('div', { class: 'k' }, 'Что нужно сделать'), h('p', { class: 'bodytext' }, d.main_practice)),
    h('div', { class: 'steps' }, makeStep(taskIdx, { collapsible: false, onNext: () => showStage('result', true), nextLabel: 'К результату' })));

  // ---------- 4. Результат ----------
  const ds0 = getDayState(n);
  const outBtns = OUTCOMES.map((o) => h('button', { type: 'button', class: 'choice radio' + (ds0.outcome === o ? ' on' : ''), onclick: () => {
    const cur = getDayState(n).outcome; const nv = cur === o ? '' : o; setField(n, 'outcome', nv); outBtns.forEach((b, k) => b.classList.toggle('on', OUTCOMES[k] === nv)); haptic(8); if (nv) toast('Отметка сохранена');
  } }, h('span', { class: 'box' }, ic('check', { size: 14 })), h('span', null, o)));
  const note = h('textarea', { class: 'inp', rows: 2, placeholder: 'Можно добавить пару слов — необязательно', maxlength: 1000, style: { marginTop: '12px' } });
  note.value = ds0.note || '';
  note.addEventListener('input', () => setField(n, 'note', note.value));
  const refl = h('textarea', { class: 'inp', rows: 3, placeholder: 'Если хочется — запиши мысль', maxlength: 1500 });
  refl.value = ds0.reflection || '';
  refl.addEventListener('input', () => setField(n, 'reflection', refl.value));
  const checklist = h('div', { class: 'checks' });
  const doneBanner = h('div', { class: 'card done-card', hidden: true }, h('div', { class: 'row' }, ic('checkCircle', { size: 24, active: true }), h('div', null, h('b', null, 'День завершён'), h('div', { class: 'small muted' }, 'Ответы можно менять — завершение не сбросится.'))));
  const completeBtn = h('button', { type: 'button', class: 'btn', onclick: onComplete });
  const hintEl = h('div', { class: 'hint', style: { textAlign: 'center' } });
  panel('result',
    head(stNo('result'), 'РЕЗУЛЬТАТ', 'Подведём итог и закроем день.'),
    h('div', { class: 'card' }, h('div', { class: 'k' }, 'Что ты должен(на) вынести'), h('p', { class: 'bodytext' }, d.expected_result), checklist),
    h('div', { class: 'card' },
      h('div', { class: 'row between' }, h('h3', null, 'Что получилось сегодня?'), h('span', { class: 'pill' }, 'по желанию')),
      h('div', { class: 'outcome-row', style: { marginTop: '12px' } }, outBtns), note),
    h('details', { class: 'more', open: ds0.reflection ? '' : null }, h('summary', null, 'Дополнительный вопрос · по желанию'), h('div', null, h('p', { class: 'q' }, d.reflection_question), refl)),
    doneBanner, completeBtn, hintEl);
  screen.append(...defs.map((x) => panels[x.id]));

  // ---------- навигация между днями ----------
  screen.append(h('div', { class: 'row between day-nav' },
    n > 1 ? h('a', { class: 'back', href: `#/day/${n - 1}` }, ic('back', { size: 18 }), `День ${n - 1}`) : h('span'),
    n < 30 ? h('a', { class: 'back', href: `#/day/${n + 1}` }, `День ${n + 1}`, ic('forward', { size: 18 })) : h('span')));

  // ---------- состояние ----------
  let cur = null;
  function refresh() {
    const k = stepsOkCount(n), done = isDone(n);
    countEl.textContent = `${k} из ${total} ${plural(5, "шаг", "шага", "шагов")}`;
    progEl.replaceChildren(bar((k / total) * 100));
    const pk = practiceOk();
    const state = { theory: cur && cur !== 'theory' || k > 0, practice: practiceIdx.length > 0 && pk === practiceIdx.length, task: ok(taskIdx), result: done };
    for (const x of defs) {
      const t = tabs[x.id]; const isDone_ = !!state[x.id] && x.id !== cur;
      t.b.classList.toggle('active', x.id === cur); t.b.classList.toggle('done', isDone_);
      t.b.setAttribute('aria-selected', x.id === cur ? 'true' : 'false');
      t.num.replaceChildren(isDone_ ? ic('check', { size: 14 }) : String(defs.indexOf(x) + 1));
    }
    checklist.replaceChildren(...d.steps.map((s, i) => h('div', { class: 'chk' + (ok(i) ? ' on' : '') }, h('span', { class: 'ci' }, ok(i) ? ic('check', { size: 14 }) : null), h('span', null, s.t))));
    doneBanner.hidden = !done;
    if (done) completeBtn.replaceChildren(ic('check', { size: 20 }), 'Сохранено'); else completeBtn.textContent = 'Завершить день';
    completeBtn.classList.toggle('secondary', done);
    completeBtn.classList.toggle('dim', !done && k < total);
    hintEl.textContent = done ? '' : k >= total ? 'Все шаги выполнены — можно завершать.' : `Осталось шагов: ${total - k}. Дополнительные вопросы не обязательны.`;
  }
  function showStage(id, scroll) {
    cur = id; lastStage.set(n, id);
    for (const x of defs) panels[x.id].hidden = x.id !== id;
    if (id === 'task') stepEls[taskIdx]._open(true, true); // свежие варианты из предыдущих шагов
    if (id === 'practice' && !practiceIdx.some((j) => stepEls[j].classList.contains('open'))) { const j = practiceIdx.find((x) => !ok(x)); if (j != null) stepEls[j]._open(true); }
    refresh();
    if (scroll) alignTop(stageBar);
  }
  function onComplete() {
    if (isDone(n)) { location.hash = '#/program'; return; }
    const k = stepsOkCount(n);
    if (k < total) {
      const idx = d.steps.findIndex((_, i) => !ok(i));
      toast(`Осталось шагов: ${total - k}`, { icon: 'info' }); haptic([10, 30, 10]);
      if (idx === taskIdx) showStage('task', true);
      else { showStage('practice', true); setOpen(idx, true); }
      return;
    }
    completeDay(n);
    const fresh = checkAchievements();
    refresh(); haptic([20, 40, 30]);
    celebrate(n, fresh);
  }

  root.replaceChildren(screen);
  const first = isDone(n) ? 'result' : ok(taskIdx) && practiceOk() === practiceIdx.length ? 'result' : practiceIdx.length && practiceOk() === practiceIdx.length ? 'task' : stepsOkCount(n) > 0 || hasEntry(n) ? (practiceIdx.length ? 'practice' : 'task') : 'theory';
  const want = lastStage.get(n);
  showStage(defs.some((x) => x.id === want) ? want : first, false);
}

function celebrate(n, fresh) {
  const done = doneDays().length;
  const finished = done === 30;
  const nxt = nextDay();
  const box = h('div', { class: 'celebrate' },
    ring((done / 30) * 100, { size: 120, stroke: 12, label: `${done}/30`, sub: 'дней' }),
    h('h2', null, finished ? 'Все 30 дней пройдены' : `День ${n} завершён`),
    h('p', { class: 'muted', style: { marginTop: '6px' } }, finished ? 'Это реальная работа, которую ты сделал(а). Посмотри итоги.' : 'Хорошая работа. Можно закончить на сегодня или перейти дальше.'),
    fresh.length ? h('div', { class: 'card', style: { textAlign: 'left', marginTop: '16px' } }, fresh.map((a) => h('div', { class: 'ach' }, html(tile(a.icon, { size: 42, active: true })), h('div', null, h('div', { class: 'xs', style: { color: 'var(--accent)', fontWeight: 800, letterSpacing: '1px' } }, 'НОВОЕ ДОСТИЖЕНИЕ'), h('b', null, a.title), h('div', { class: 'xs muted' }, a.desc))))) : null);
  const s = sheet(box);
  if (finished) box.append(h('a', { class: 'btn', href: '#/report', onclick: () => s.close() }, 'Открыть итоги'));
  else box.append(h('a', { class: 'btn', href: `#/day/${nxt}`, onclick: () => s.close() }, `К дню ${nxt}`, ic('arrowRight', { size: 20 })));
  box.append(h('button', { class: 'btn ghost', onclick: () => { s.close(); location.hash = '#/program'; } }, 'К программе'));
}
