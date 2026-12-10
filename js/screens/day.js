import { h, ic, ring, bar, sheet, toast, haptic, html, fmtDate } from '../ui.js';
import { tile } from '../icons.js';
import { getDay, stageOf, stages } from '../content.js';
import { state, getDayState, setStep, setField, completeDay, isDone, isBookmarked, toggleBookmark, stepsOkCount, doneDays, nextDay } from '../store.js';
import { mountStep } from '../widgets.js';
import { checkAchievements } from '../achievements.js';

const OUTCOMES = ['Сделал сам', 'Начал, продолжу', 'Понял важное', 'Нужно вернуться'];

export function renderDay(root, n) {
  const d = getDay(n);
  if (!d) { location.hash = '#/program'; return; }
  const st = stageOf(n);
  const stageNo = stages().indexOf(st) + 1;
  const total = d.steps.length;
  let firstOpenDone = false;

  const screen = h('div', { class: 'screen' });
  screen.append(h('a', { class: 'back', href: '#/program' }, ic('back', { size: 18 }), 'Все дни'));

  // шапка
  const bm = h('button', { class: 'bm-btn' + (isBookmarked(n) ? ' on' : ''), 'aria-label': 'Закладка', 'aria-pressed': isBookmarked(n) ? 'true' : 'false', onclick: () => {
    const on = toggleBookmark(n); bm.classList.toggle('on', on); bm.setAttribute('aria-pressed', on); toast(on ? 'Добавлено в закладки' : 'Убрано из закладок', { icon: 'bookmark' });
  } }, ic('bookmark', { size: 22 }));
  screen.append(h('div', { class: 'day-hero' }, bm,
    h('div', { class: 'num' }, `День ${n} из 30 · этап ${stageNo}: ${st.title}`),
    h('h1', null, d.title),
    h('div', { class: 'meta' }, h('span', { class: 'pill' }, ic('timer', { size: 14 }), d.estimated_time), h('span', { class: 'pill' }, ic('goal', { size: 14 }), 'Главная практика — 3 шага'))));

  screen.append(h('p', { class: 'bodytext', style: { margin: '16px 2px 0' } }, d.intro));
  screen.append(h('details', { class: 'more' }, h('summary', null, 'Что именно нужно сделать'), h('div', { class: 'bodytext' }, d.main_practice)));

  // прогресс практики
  const countEl = h('span', { class: 'pill accent' });
  const progEl = h('div');
  const updProgress = () => {
    const k = stepsOkCount(n);
    countEl.textContent = `${k}/${total} ${k === 1 ? 'шаг' : k >= 2 && k <= 4 ? 'шага' : 'шагов'}`;
    progEl.replaceChildren(bar((k / total) * 100));
  };
  screen.append(h('div', { class: 'row between', style: { marginTop: '22px' } }, h('h2', null, 'Твоя практика'), countEl));
  screen.append(h('div', { style: { marginTop: '10px' } }, progEl));

  const stepsBox = h('div', { class: 'steps' });
  const stepEls = [];
  d.steps.forEach((step, i) => {
    const ds = getDayState(n);
    const info = ds.steps[i];
    const numEl = h('span', { class: 'step-n' });
    const subEl = h('div', { class: 'step-s' });
    const setStatus = (ok) => {
      numEl.replaceChildren(ok ? ic('check', { size: 18 }) : String(i + 1));
      subEl.textContent = ok ? 'Выполнено' : 'Нужно выполнить';
      el.classList.toggle('ok', !!ok);
    };
    const body = h('div', { class: 'step-b' });
    let mounted = false;
    const mount = () => {
      if (mounted) return; mounted = true;
      body.append(mountStep(n, i, step, getDayState(n).steps[i], (vals, ok) => {
        const wasOk = getDayState(n).steps[i]?.ok;
        setStep(n, i, vals, ok);
        setStatus(ok); updProgress(); updComplete();
        if (ok && !wasOk) { haptic(18); }
      }));
    };
    const head = h('button', { class: 'step-h', 'aria-expanded': 'false', onclick: () => toggle(i) },
      numEl, h('span', { class: 'grow' }, h('div', { class: 'step-t' }, step.t), subEl), ic('forward', { size: 18, cls: 'chev' }));
    const el = h('div', { class: 'step' }, head, body);
    el._open = (v) => { el.classList.toggle('open', v); head.setAttribute('aria-expanded', v); if (v) mount(); };
    setStatus(!!info?.ok);
    stepEls.push(el); stepsBox.append(el);
  });
  const toggle = (i) => { const willOpen = !stepEls[i].classList.contains('open'); stepEls.forEach((e, j) => e._open(j === i ? willOpen : false)); if (willOpen) setTimeout(() => stepEls[i].scrollIntoView({ behavior: 'smooth', block: 'start' }), 50); };
  screen.append(stepsBox);

  // ожидаемый результат + быстрый итог
  const ds0 = getDayState(n);
  const outBtns = OUTCOMES.map((o) => h('button', { type: 'button', class: 'choice radio' + (ds0.outcome === o ? ' on' : ''), onclick: () => {
    const cur = getDayState(n).outcome; const nv = cur === o ? '' : o; setField(n, 'outcome', nv); outBtns.forEach((b, k) => b.classList.toggle('on', OUTCOMES[k] === nv)); haptic(8); if (nv) toast('Отметка сохранена');
  } }, h('span', { class: 'box' }, ic('check', { size: 14 })), h('span', null, o)));
  const note = h('textarea', { class: 'inp', rows: 2, placeholder: 'Можно добавить пару слов — необязательно', maxlength: 1000, style: { marginTop: '12px' } });
  note.value = ds0.note || '';
  note.addEventListener('input', () => setField(n, 'note', note.value));
  screen.append(h('div', { class: 'card' },
    h('div', { class: 'row between' }, h('h3', null, 'Ожидаемый результат'), h('span', { class: 'pill' }, 'необязательно')),
    h('p', { class: 'bodytext small', style: { marginTop: '6px' } }, d.expected_result),
    h('div', { class: 'q', style: { marginTop: '16px' } }, 'Что получилось сегодня?'),
    h('div', { class: 'outcome-row' }, outBtns), note));

  // рефлексия
  const refl = h('textarea', { class: 'inp', rows: 3, placeholder: 'Если хочется — запиши мысль', maxlength: 1500 });
  refl.value = ds0.reflection || '';
  refl.addEventListener('input', () => setField(n, 'reflection', refl.value));
  screen.append(h('details', { class: 'more', open: ds0.reflection ? '' : null }, h('summary', null, 'Дополнительный вопрос · по желанию'), h('div', null, h('p', { class: 'q' }, d.reflection_question), refl)));

  // завершение
  const doneBanner = h('div', { class: 'card', style: { display: 'none', borderColor: 'var(--accent-line)' } }, h('div', { class: 'row' }, ic('checkCircle', { size: 24, active: true, cls: 'x' }), h('div', null, h('b', null, 'День завершён'), h('div', { class: 'small muted' }, 'Ответы можно менять — завершение не сбросится.'))));
  const completeBtn = h('button', { class: 'btn', onclick: onComplete });
  const hintEl = h('div', { class: 'hint', style: { textAlign: 'center' } });
  function updComplete() {
    const k = stepsOkCount(n), all = k >= total, done = isDone(n);
    doneBanner.style.display = done ? 'block' : 'none';
    if (done) {
      completeBtn.replaceChildren(ic('check', { size: 20 }), 'Сохранено');
    } else {
      completeBtn.textContent = 'Завершить день';
    }
    completeBtn.classList.toggle('secondary', done);
    completeBtn.style.opacity = !done && !all ? '.6' : '1';
    hintEl.textContent = done ? '' : all ? 'Все шаги выполнены — можно завершать.' : `Осталось шагов: ${total - k}. Дополнительные вопросы не обязательны.`;
  }
  function onComplete() {
    if (isDone(n)) { location.hash = '#/program'; return; }
    const k = stepsOkCount(n);
    if (k < total) {
      const idx = d.steps.findIndex((_, i) => !getDayState(n).steps[i]?.ok);
      toast(`Осталось шагов: ${total - k}`, { icon: 'info' }); haptic([10, 30, 10]); if (!stepEls[idx].classList.contains('open')) toggle(idx); else stepEls[idx].scrollIntoView({ behavior: 'smooth', block: 'center' }); return;
    }
    completeDay(n);
    const fresh = checkAchievements();
    updComplete(); haptic([20, 40, 30]);
    celebrate(n, fresh);
  }
  screen.append(doneBanner, completeBtn, hintEl);

  // навигация
  const nav = h('div', { class: 'row between', style: { marginTop: '18px' } },
    n > 1 ? h('a', { class: 'back', href: `#/day/${n - 1}` }, ic('back', { size: 18 }), `День ${n - 1}`) : h('span'),
    n < 30 ? h('a', { class: 'back', href: `#/day/${n + 1}` }, `День ${n + 1}`, ic('forward', { size: 18 })) : h('span'));
  screen.append(nav);

  updProgress(); updComplete();
  root.replaceChildren(screen);
  // откроем первый невыполненный шаг, если день не завершён
  if (!isDone(n)) { const idx = d.steps.findIndex((_, i) => !getDayState(n).steps[i]?.ok); if (idx >= 0) stepEls[idx]._open(true); }
  else stepEls[0]._open(false);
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
