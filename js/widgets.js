// Интерактивные блоки практик. Каждый блок: render / valid / summary.
// Значения блоков хранятся в state.days[n].steps[i].v[j] и целиком JSON-совместимы.
import { h, ic, fmtNum, parseNum, haptic, toast } from './ui.js';
import { getBlockVal, state } from './store.js';
import { getDay } from './content.js';

const str = (v) => (typeof v === 'string' ? v : v == null ? '' : String(v));
const arr = (v) => (Array.isArray(v) ? v : []);
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const filled = (v) => str(v).trim().length > 0;

export function makeCtx(dayN) {
  return { day: dayN, get: (s, b) => getBlockVal(dayN, s, b), getDay: (d, s, b) => getBlockVal(d, s, b) };
}

function optionsOf(spec, ctx) {
  if (Array.isArray(spec.options)) return spec.options;
  if (spec.from) return arr(ctx.get(spec.from.step, spec.from.block)).map(str).filter(filled);
  if (spec.fromFields) {
    const v = obj(ctx.get(spec.fromFields.step, spec.fromFields.block));
    return [...new Set(spec.fromFields.ids.map((id) => str(v[id]).trim()).filter(Boolean))];
  }
  if (spec.fromBucket) {
    const v = obj(ctx.get(spec.fromBucket.step, spec.fromBucket.block));
    return arr(v.items).filter((i) => i.b === spec.fromBucket.bucket).map((i) => str(i.t));
  }
  if (spec.fromBuckets) {
    const v = obj(ctx.get(spec.fromBuckets.step, spec.fromBuckets.block));
    return arr(v.items).map((i) => str(i.t));
  }
  return [];
}

// Пустое место — пустой фрагмент, а не null: нативный append(null) выводит в DOM текст «null».
const nothing = () => document.createDocumentFragment();
const label = (spec) => (spec.label ? h('div', { class: 'q' }, spec.label) : nothing());
const hint = (spec) => (spec.hint ? h('div', { class: 'hint' }, spec.hint) : nothing());
const emptyNote = (t) => h('div', { class: 'hint' }, t);

const W = {};

// ---------- text ----------
W.text = {
  render(spec, val, ctx, on) {
    const ta = h('textarea', { class: 'inp', rows: spec.rows || 2, placeholder: spec.ph || '', maxlength: 600, 'aria-label': spec.label || 'Ответ' });
    ta.value = str(val);
    ta.addEventListener('input', () => on(ta.value));
    const sug = spec.suggest ? h('div', { class: 'chips', style: { marginTop: '8px' } }, spec.suggest.map((s) => h('button', { type: 'button', class: 'chip', onclick: () => { ta.value = s; on(s); ta.focus(); } }, s))) : null;
    return h('div', null, label(spec), ta, sug, hint(spec));
  },
  valid: (spec, v) => spec.req === false || filled(v),
  summary: (spec, v) => (filled(v) ? [{ k: spec.label, v: str(v) }] : []),
};

// ---------- form ----------
function fieldLabel(f, ctx) {
  if (f.labelFrom) {
    const q = str(obj(ctx.get(f.labelFrom.step, f.labelFrom.block))[f.labelFrom.id]).trim();
    return q ? `${f.label}: «${q}»` : f.label;
  }
  return f.label;
}
W.form = {
  render(spec, val, ctx, on) {
    const cur = { ...obj(val) };
    const box = h('div');
    const inputs = {};
    const set = (id, v) => { cur[id] = v; on({ ...cur }); };
    let lastGroup = null;
    for (const f of spec.fields) {
      if (f.group && f.group !== lastGroup) { box.append(h('div', { class: 'q', style: { marginTop: lastGroup ? '20px' : '0' } }, f.group)); lastGroup = f.group; }
      const lbl = h('label', { class: 'lbl' }, fieldLabel(f, ctx));
      let control;
      if (f.type === 'scale') {
        const btns = [1, 2, 3, 4, 5].map((n) => h('button', { type: 'button', class: 'on-off', 'aria-label': String(n), onclick: () => { haptic(8); cur[f.id] = n; btns.forEach((b, i) => b.classList.toggle('on', i + 1 === n)); on({ ...cur }); } }, String(n)));
        btns.forEach((b, i) => { if (cur[f.id] === i + 1) b.classList.add('on'); });
        control = h('div', null, h('div', { class: 'scale' }, btns), f.lo ? h('div', { class: 'scale-l' }, h('span', null, f.lo), h('span', null, f.hi)) : null);
        inputs[f.id] = { setValue(v) { cur[f.id] = v; btns.forEach((b, i) => b.classList.toggle('on', i + 1 === v)); } };
      } else if (f.type === 'chips') {
        const sel = new Set(arr(cur[f.id]));
        const chips = f.options.map((o) => { const b = h('button', { type: 'button', class: 'chip' + (sel.has(o) ? ' on' : ''), onclick: () => { sel.has(o) ? sel.delete(o) : sel.add(o); b.classList.toggle('on', sel.has(o)); haptic(8); set(f.id, [...sel]); } }, o); return b; });
        control = h('div', { class: 'chips' }, chips);
      } else if (f.type === 'number') {
        const i = h('input', { class: 'inp', type: 'text', inputmode: 'decimal', placeholder: f.ph || '0', autocomplete: 'off', 'aria-label': f.label });
        i.value = str(cur[f.id]);
        i.addEventListener('input', () => { i.value = i.value.replace(/[^\d.,\s]/g, ''); set(f.id, i.value); });
        control = i; inputs[f.id] = { setValue(v) { i.value = String(v); cur[f.id] = String(v); } };
      } else {
        const multi = (f.rows || 1) > 1;
        const i = multi ? h('textarea', { class: 'inp', rows: f.rows, placeholder: f.ph || '', maxlength: 600 }) : h('input', { class: 'inp', type: 'text', placeholder: f.ph || '', maxlength: 300 });
        i.value = str(cur[f.id]);
        i.addEventListener('input', () => set(f.id, i.value));
        control = i; inputs[f.id] = { setValue(v) { i.value = v; cur[f.id] = v; } };
      }
      lbl.append(); box.append(lbl, control);
    }
    if (spec.example) {
      box.append(h('button', { type: 'button', class: 'link-btn', style: { marginTop: '14px' }, onclick: () => {
        for (const [id, v] of Object.entries(spec.example)) inputs[id]?.setValue(v);
        on({ ...cur }); toast('Учебный пример подставлен — замени цифрами своими', { icon: 'info' });
      } }, 'Подставить учебный пример'));
    }
    box.append(hint(spec));
    return box;
  },
  valid(spec, v) {
    const o = obj(v);
    if (spec.minFilled) return spec.fields.filter((f) => (f.type === 'chips' ? arr(o[f.id]).length : filled(o[f.id]) || typeof o[f.id] === 'number')).length >= spec.minFilled;
    return spec.fields.every((f) => {
      if (f.req === false) return true;
      if (f.type === 'chips') return arr(o[f.id]).length > 0;
      if (f.type === 'scale') return Number(o[f.id]) >= 1;
      return filled(o[f.id]);
    });
  },
  summary(spec, v, ctx) {
    const o = obj(v); const out = [];
    for (const f of spec.fields) {
      const x = o[f.id];
      if (f.type === 'chips') { if (arr(x).length) out.push({ k: f.label, v: arr(x).join(', ') }); continue; }
      if (!filled(x) && typeof x !== 'number') continue;
      const k = (f.group ? f.group + ' · ' : '') + f.label;
      out.push({ k, v: f.type === 'scale' ? `${x} из 5` : f.type === 'number' ? fmtNum(parseNum(x)) : str(x) });
    }
    return out;
  },
};

// ---------- single ----------
W.single = {
  render(spec, val, ctx, on) {
    const opts = optionsOf(spec, ctx);
    const cur = { sel: '', extra: '', custom: '', ...obj(val) };
    const box = h('div');
    const draw = () => {
      box.textContent = '';
      box.append(label(spec));
      if (!opts.length && !spec.custom) { box.append(emptyNote('Сначала заполни предыдущий шаг — варианты появятся здесь.')); return; }
      const list = h('div', { class: 'choices', role: 'radiogroup' });
      const all = spec.custom ? [...opts, '__other'] : opts;
      for (const o of all) {
        const on_ = cur.sel === o;
        list.append(h('button', { type: 'button', role: 'radio', 'aria-checked': on_ ? 'true' : 'false', class: 'choice radio' + (on_ ? ' on' : ''), onclick: () => { haptic(8); cur.sel = o; on({ ...cur }); draw(); } },
          h('span', { class: 'box' }, ic('check', { size: 14 })), h('span', null, o === '__other' ? 'Другое…' : o)));
      }
      box.append(list);
      if (cur.sel === '__other') {
        const i = h('input', { class: 'inp', style: { marginTop: '10px' }, placeholder: 'Свой вариант', maxlength: 200, value: cur.custom });
        i.addEventListener('input', () => { cur.custom = i.value; on({ ...cur }); });
        box.append(i);
      }
      if (spec.extra && cur.sel) {
        const i = h('input', { class: 'inp', style: { marginTop: '10px' }, placeholder: spec.extra.ph || '', maxlength: 300, value: cur.extra });
        i.addEventListener('input', () => { cur.extra = i.value; on({ ...cur }); });
        box.append(i);
      }
      box.append(hint(spec));
    };
    draw();
    return box;
  },
  valid(spec, v, ctx) {
    const o = obj(v);
    if (!o.sel) return false;
    if (o.sel === '__other') { if (!filled(o.custom)) return false; } else if (!spec.options && !optionsOf(spec, ctx).includes(o.sel)) return false;
    if (spec.extra && spec.extra.req !== false && !filled(o.extra)) return false;
    return true;
  },
  summary(spec, v) {
    const o = obj(v); if (!o.sel) return [];
    const main = o.sel === '__other' ? str(o.custom) : o.sel;
    return [{ k: spec.label, v: main }, ...(filled(o.extra) ? [{ k: spec.extra?.ph?.replace(/\s*\(.*\)$/, '').replace(/\?.*$/, '?') || 'Уточнение', v: str(o.extra) }] : [])];
  },
};

// ---------- multi ----------
W.multi = {
  render(spec, val, ctx, on) {
    const opts = optionsOf(spec, ctx);
    const min = spec.min ?? 1, max = spec.max ?? Infinity;
    const sel = new Set(arr(val).filter((x) => opts.includes(x)));
    const box = h('div');
    const cnt = h('div', { class: 'count' });
    const upd = () => { cnt.textContent = max === min ? `Выбрано ${sel.size} из ${max}` : `Выбрано ${sel.size}${isFinite(max) ? ' из ' + max : ''}`; cnt.className = 'count' + (sel.size >= min && sel.size <= max ? ' ok' : ''); };
    if (!opts.length) return h('div', null, label(spec), emptyNote('Сначала заполни предыдущий шаг — варианты появятся здесь.'));
    const list = h('div', { class: 'choices' });
    for (const o of opts) {
      const b = h('button', { type: 'button', role: 'checkbox', 'aria-checked': sel.has(o) ? 'true' : 'false', class: 'choice' + (sel.has(o) ? ' on' : ''), onclick: () => {
        if (sel.has(o)) sel.delete(o); else { if (sel.size >= max) { toast(`Можно выбрать не больше ${max}`, { icon: 'info' }); return; } sel.add(o); }
        haptic(8); b.classList.toggle('on', sel.has(o)); b.setAttribute('aria-checked', sel.has(o)); upd(); on([...sel]);
      } }, h('span', { class: 'box' }, ic('check', { size: 14 })), h('span', null, o));
      list.append(b);
    }
    upd();
    box.append(label(spec), list, cnt, hint(spec));
    return box;
  },
  valid(spec, v, ctx) {
    const opts = optionsOf(spec, ctx); const n = arr(v).filter((x) => opts.includes(x)).length;
    return n >= (spec.min ?? 1) && n <= (spec.max ?? Infinity);
  },
  summary: (spec, v) => (arr(v).length ? [{ k: spec.label, list: arr(v).map(str) }] : []),
};

// ---------- scale ----------
W.scale = {
  render(spec, val, ctx, on) {
    let cur = Number(val) || 0;
    const btns = [1, 2, 3, 4, 5].map((n) => h('button', { type: 'button', class: n === cur ? 'on' : '', 'aria-label': String(n), onclick: () => { haptic(8); cur = n; btns.forEach((b, i) => b.classList.toggle('on', i + 1 === n)); on(n); } }, String(n)));
    return h('div', null, label(spec), h('div', { class: 'scale' }, btns), h('div', { class: 'scale-l' }, h('span', null, spec.lo || '1'), h('span', null, spec.hi || '5')), hint(spec));
  },
  valid: (spec, v) => Number(v) >= 1 && Number(v) <= 5,
  summary: (spec, v) => (Number(v) ? [{ k: spec.label, v: `${v} из 5` }] : []),
};

// ---------- list ----------
W.list = {
  render(spec, val, ctx, on) {
    let items = arr(val).map(str);
    const max = spec.max ?? 20, min = spec.min ?? 1;
    const box = h('div'); const chips = h('div', { class: 'chips', style: { marginTop: '10px' } }); const cnt = h('div', { class: 'count' });
    const inp = h('input', { class: 'inp', placeholder: spec.ph || 'Добавить', maxlength: 120, enterkeyhint: 'done', 'aria-label': spec.label || 'Добавить' });
    const draw = () => {
      chips.textContent = '';
      items.forEach((t, i) => chips.append(h('span', { class: 'chip item' }, t, h('button', { type: 'button', 'aria-label': 'Удалить', onclick: () => { items.splice(i, 1); draw(); on([...items]); } }, ic('close', { size: 14 })))));
      cnt.textContent = `${items.length} из ${min === max ? max : `${min}–${max}`}`; cnt.className = 'count' + (items.length >= min ? ' ok' : '');
    };
    const add = () => {
      const t = inp.value.trim(); if (!t) return;
      if (items.length >= max) { toast(`Максимум ${max}`, { icon: 'info' }); return; }
      if (items.some((x) => x.toLowerCase() === t.toLowerCase())) { inp.value = ''; return; }
      items.push(t); inp.value = ''; haptic(8); draw(); on([...items]); inp.focus();
    };
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
    box.append(label(spec), h('div', { class: 'add-row' }, inp, h('button', { type: 'button', class: 'btn', 'aria-label': 'Добавить', onclick: add }, ic('plus', { size: 22 }))), chips, cnt, hint(spec));
    draw();
    return box;
  },
  valid: (spec, v) => arr(v).filter(filled).length >= (spec.min ?? 1),
  summary: (spec, v) => (arr(v).length ? [{ k: spec.label, list: arr(v).map(str) }] : []),
};

// ---------- peritem ----------
W.peritem = {
  render(spec, val, ctx, on) {
    const items = arr(ctx.get(spec.from.step, spec.from.block)).map(str).filter(filled);
    const cur = { ...obj(val) };
    if (!items.length) return h('div', null, label(spec), emptyNote('Сначала заполни предыдущий шаг — пункты появятся здесь.'));
    const box = h('div', null, label(spec));
    for (const it of items) {
      const i = h('input', { class: 'inp', placeholder: spec.ph || '', maxlength: 300 });
      i.value = str(cur[it]);
      i.addEventListener('input', () => { cur[it] = i.value; on({ ...cur }); });
      box.append(h('label', { class: 'lbl' }, it), i);
    }
    box.append(hint(spec));
    return box;
  },
  valid(spec, v, ctx) {
    const items = arr(ctx.get(spec.from.step, spec.from.block)).map(str).filter(filled);
    return items.length > 0 && items.every((it) => filled(obj(v)[it]));
  },
  summary(spec, v) { const o = obj(v); const l = Object.entries(o).filter(([, t]) => filled(t)).map(([k, t]) => `${k} — ${t}`); return l.length ? [{ k: spec.label, list: l }] : []; },
};

// ---------- buckets ----------
W.buckets = {
  render(spec, val, ctx, on) {
    const cur = { items: arr(obj(val).items).map((i) => ({ t: str(i.t), b: Number(i.b) || 0 })) };
    const box = h('div'); const listEl = h('div'); const cnt = h('div', { class: 'count' });
    const inp = h('input', { class: 'inp', placeholder: spec.ph || 'Добавить', maxlength: 120, enterkeyhint: 'done' });
    const emit = () => on({ items: cur.items.map((i) => ({ ...i })) });
    const draw = () => {
      listEl.textContent = '';
      cur.items.forEach((it, idx) => {
        listEl.append(h('div', { class: 'bucket-item' },
          h('div', { class: 't' }, h('span', null, it.t), h('button', { type: 'button', 'aria-label': 'Удалить', onclick: () => { cur.items.splice(idx, 1); draw(); emit(); } }, ic('close', { size: 16 }))),
          h('div', { class: 'seg', role: 'group' }, spec.buckets.map((b, bi) => h('button', { type: 'button', class: it.b === bi ? 'on' : '', onclick: () => { it.b = bi; haptic(8); draw(); emit(); } }, b)))));
      });
      const counts = spec.buckets.map((b, bi) => `${b}: ${cur.items.filter((i) => i.b === bi).length}`).join(' · ');
      cnt.textContent = cur.items.length ? counts : `Добавь минимум ${spec.min || 1}`;
      cnt.className = 'count' + (W.buckets.valid(spec, { items: cur.items }) ? ' ok' : '');
    };
    const add = (t) => {
      t = (t ?? inp.value).trim(); if (!t) return false;
      if (cur.items.some((i) => i.t.toLowerCase() === t.toLowerCase())) return false;
      cur.items.push({ t, b: 0 }); return true;
    };
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); if (add()) { inp.value = ''; draw(); emit(); } } });
    box.append(label(spec), h('div', { class: 'add-row' }, inp, h('button', { type: 'button', class: 'btn', 'aria-label': 'Добавить', onclick: () => { if (add()) { inp.value = ''; haptic(8); draw(); emit(); inp.focus(); } } }, ic('plus', { size: 22 }))));
    if (spec.importFrom) {
      const src = arr(obj(ctx.getDay(spec.importFrom.day, spec.importFrom.step, spec.importFrom.block)).rows).filter((r) => filled(r.n));
      if (src.length) box.append(h('button', { type: 'button', class: 'link-btn', style: { marginTop: '12px' }, onclick: () => { let n = 0; for (const r of src) if (add(r.n)) n++; draw(); emit(); toast(n ? `Добавлено: ${n}` : 'Всё уже добавлено', { icon: 'info' }); } }, spec.importFrom.label || 'Импорт'));
    }
    box.append(listEl, cnt, hint(spec));
    draw();
    return box;
  },
  valid(spec, v) {
    const items = arr(obj(v).items);
    if (items.length < (spec.min || 1)) return false;
    return spec.needIn == null || items.some((i) => i.b === spec.needIn);
  },
  summary(spec, v) {
    const items = arr(obj(v).items);
    return spec.buckets.map((b, bi) => ({ k: b, list: items.filter((i) => i.b === bi).map((i) => str(i.t)) })).filter((x) => x.list.length);
  },
};

// ---------- timer ----------
W.timer = {
  render(spec, val, ctx, on, id) {
    const skey = 'vysh_timer_' + ctx.day + '_' + id;
    let done = !!obj(val).done;
    let endAt = Number(sessionStorage.getItem(skey)) || 0;
    let left = spec.seconds;
    let tick = null;
    const time = h('div', { class: 'time', 'aria-live': 'off' });
    const wrap = h('div', { class: 'timer' + (done ? ' done' : '') }, time);
    const controls = h('div', { class: 'row' });
    const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
    const finish = (manual) => {
      clearInterval(tick); tick = null; sessionStorage.removeItem(skey); endAt = 0; done = true;
      wrap.classList.add('done'); haptic([30, 40, 30]); toast(manual ? 'Отмечено как выполненное' : 'Время вышло — отлично!'); on({ done: true }); draw();
    };
    const run = () => { clearInterval(tick); tick = setInterval(() => { if (!wrap.isConnected) { clearInterval(tick); return; } left = Math.max(0, Math.round((endAt - Date.now()) / 1000)); time.textContent = fmt(left); if (left <= 0) finish(false); }, 250); };
    const draw = () => {
      controls.textContent = '';
      if (done) { time.textContent = 'Готово'; controls.append(h('span', { class: 'pill accent' }, ic('check', { size: 14, active: true }), 'Выполнено'), h('button', { type: 'button', class: 'btn sm secondary', onclick: () => { done = false; left = spec.seconds; wrap.classList.remove('done'); on({ done: false }); draw(); } }, 'Заново')); return; }
      time.textContent = fmt(left);
      if (endAt) controls.append(h('button', { type: 'button', class: 'btn sm secondary', onclick: () => { clearInterval(tick); left = Math.max(0, Math.round((endAt - Date.now()) / 1000)); endAt = 0; sessionStorage.removeItem(skey); draw(); } }, ic('pause', { size: 18 }), 'Пауза'));
      else controls.append(h('button', { type: 'button', class: 'btn sm', onclick: () => { endAt = Date.now() + left * 1000; sessionStorage.setItem(skey, String(endAt)); run(); draw(); } }, ic('play', { size: 18 }), left < spec.seconds ? 'Продолжить' : 'Старт'));
      controls.append(h('button', { type: 'button', class: 'btn sm ghost', onclick: () => finish(true) }, 'Уже сделал(а)'));
    };
    if (!done && endAt) { left = Math.max(0, Math.round((endAt - Date.now()) / 1000)); if (left <= 0) { done = true; sessionStorage.removeItem(skey); queueMicrotask(() => on({ done: true })); } else run(); }
    draw();
    wrap.append(controls);
    return h('div', null, label(spec), wrap, hint(spec));
  },
  valid: (spec, v) => !!obj(v).done,
  summary: (spec, v) => (obj(v).done ? [{ k: spec.label, v: 'Выполнено' }] : []),
};

// ---------- confirm ----------
W.confirm = {
  render(spec, val, ctx, on) {
    let c = !!obj(val).c;
    const b = h('button', { type: 'button', role: 'checkbox', 'aria-checked': c ? 'true' : 'false', class: 'choice' + (c ? ' on' : ''), onclick: () => { c = !c; haptic(c ? 20 : 8); b.classList.toggle('on', c); b.setAttribute('aria-checked', c); on({ c }); } },
      h('span', { class: 'box' }, ic('check', { size: 14 })), h('span', null, spec.label));
    return h('div', null, b, hint(spec));
  },
  valid: (spec, v) => !!obj(v).c,
  summary: (spec, v) => (obj(v).c ? [{ k: null, v: '✓ ' + spec.label }] : []),
};

// ---------- review ----------
W.review = {
  render(spec, val, ctx, on) {
    let seen = !!obj(val).seen;
    const box = h('div', null, label(spec));
    let any = false;
    for (const n of spec.days) {
      const d = getDay(n); const sum = daySummary(n);
      const lines = sum.flatMap((s) => s.items).slice(0, 4);
      any ||= lines.length > 0;
      box.append(h('div', { class: 'review-i' },
        h('div', { class: 'row between' }, h('b', null, `День ${n}. ${d?.title || ''}`), h('a', { class: 'link-btn', href: `#/day/${n}` }, 'Открыть')),
        lines.length ? lines.map((it) => h('div', { class: 'small bodytext', style: { marginTop: '4px' } }, (it.k ? it.k + ': ' : '') + (it.v ?? arr(it.list).join(', ')))) : h('div', { class: 'xs' }, 'Записей пока нет')));
    }
    const b = h('button', { type: 'button', role: 'checkbox', 'aria-checked': seen, class: 'choice' + (seen ? ' on' : ''), style: { marginTop: '12px' }, onclick: () => { seen = !seen; b.classList.toggle('on', seen); b.setAttribute('aria-checked', seen); on({ seen }); } },
      h('span', { class: 'box' }, ic('check', { size: 14 })), h('span', null, 'Перечитал(а)'));
    box.append(b);
    return box;
  },
  valid: (spec, v) => !!obj(v).seen,
  summary: () => [],
};

// ---------- ledger ----------
const goodRow = (r) => filled(r.n) && parseNum(r.a) >= 0 && filled(r.a);
const ledgerTotal = (v) => arr(obj(v).rows).filter(goodRow).reduce((s, r) => s + parseNum(r.a), 0);
W.ledger = {
  render(spec, val, ctx, on) {
    const cur = { rows: arr(obj(val).rows).map((r) => ({ n: str(r.n), a: str(r.a), e: !!r.e })) };
    if (!cur.rows.length) cur.rows.push({ n: '', a: '', e: false });
    const box = h('div'); const listEl = h('div'); const total = h('div', { class: 'count' });
    const emit = () => { on({ rows: cur.rows.map((r) => ({ ...r })) }); updTotal(); };
    const updTotal = () => { const n = cur.rows.filter(goodRow).length; total.textContent = n ? `Итого: ${fmtNum(ledgerTotal(cur))} ₽ · записей: ${n}` : 'Добавь хотя бы одну запись'; total.className = 'count' + (n >= (spec.min || 1) ? ' ok' : ''); };
    const draw = () => {
      listEl.textContent = '';
      cur.rows.forEach((r, i) => {
        const n = h('input', { class: 'inp', placeholder: spec.ph || 'Название', maxlength: 80, value: r.n, 'aria-label': 'Название' });
        const a = h('input', { class: 'inp', placeholder: '0', inputmode: 'decimal', value: r.a, 'aria-label': 'Сумма' });
        n.addEventListener('input', () => { r.n = n.value; emit(); });
        a.addEventListener('input', () => { a.value = a.value.replace(/[^\d.,\s]/g, ''); r.a = a.value; emit(); });
        const e = h('button', { type: 'button', class: 'tgl' + (r.e ? ' on' : ''), title: 'Сумма примерная', 'aria-pressed': r.e ? 'true' : 'false', 'aria-label': 'Сумма примерная', onclick: () => { r.e = !r.e; e.classList.toggle('on', r.e); e.setAttribute('aria-pressed', r.e); haptic(8); emit(); } }, '≈');
        const x = h('button', { type: 'button', 'aria-label': 'Удалить строку', onclick: () => { cur.rows.splice(i, 1); if (!cur.rows.length) cur.rows.push({ n: '', a: '', e: false }); draw(); emit(); } }, ic('close', { size: 16 }));
        listEl.append(h('div', { class: 'ledger-row' }, n, a, e, x));
      });
    };
    box.append(label(spec), listEl,
      h('button', { type: 'button', class: 'btn sm secondary', style: { marginTop: '12px' }, onclick: () => { cur.rows.push({ n: '', a: '', e: false }); draw(); listEl.lastChild.querySelector('input').focus(); } }, ic('plus', { size: 18 }), 'Добавить строку'),
      total, h('div', { class: 'hint' }, 'Кнопка ≈ — отметь, если сумма примерная. Делиться суммами ни с кем не нужно.'));
    draw(); updTotal();
    return box;
  },
  valid: (spec, v) => arr(obj(v).rows).filter(goodRow).length >= (spec.min || 1),
  summary(spec, v) {
    const rows = arr(obj(v).rows).filter(goodRow);
    return rows.length ? [{ k: spec.label, list: [...rows.map((r) => `${r.n} — ${fmtNum(parseNum(r.a))} ₽${r.e ? ' (примерно)' : ''}`), `Итого: ${fmtNum(ledgerTotal({ rows }))} ₽`] }] : [];
  },
};

W.ledgerSummary = {
  render(spec, val, ctx, on) {
    const inc = obj(ctx.get(spec.income.step, spec.income.block)), exp = obj(ctx.get(spec.expense.step, spec.expense.block));
    const approx = [...arr(inc.rows), ...arr(exp.rows)].filter((r) => goodRow(r) && r.e).length;
    const ti = ledgerTotal(inc), te = ledgerTotal(exp);
    let c = !!obj(val).c;
    const b = h('button', { type: 'button', role: 'checkbox', 'aria-checked': c, class: 'choice' + (c ? ' on' : ''), style: { marginTop: '12px' }, onclick: () => { c = !c; b.classList.toggle('on', c); b.setAttribute('aria-checked', c); haptic(12); on({ c }); } },
      h('span', { class: 'box' }, ic('check', { size: 14 })), h('span', null, 'Проверил(а) пометки: примерные суммы отмечены'));
    return h('div', null, label(spec),
      h('div', { class: 'calc' }, h('div', { class: 'kv' }, h('span', null, 'Доходы'), h('b', null, fmtNum(ti) + ' ₽'), h('span', null, 'Расходы'), h('b', null, fmtNum(te) + ' ₽'), h('span', null, 'Разница'), h('b', null, fmtNum(ti - te) + ' ₽'), h('span', null, 'Примерных сумм'), h('b', null, String(approx)))),
      b, h('div', { class: 'hint' }, 'Вернись к предыдущим шагам, если нужно поправить пометки ≈.'));
  },
  valid: (spec, v) => !!obj(v).c,
  summary: () => [],
};

// ---------- budget ----------
const fv = (ctx, ref, id) => parseNum(obj(ctx.get(ref.step, ref.block))[id]);
function budgetNums(spec, ctx) {
  const income = fv(ctx, spec.a, 'income'), must = fv(ctx, spec.a, 'must');
  const daily = fv(ctx, spec.b, 'daily'), goal = fv(ctx, spec.b, 'goal'), free = fv(ctx, spec.b, 'free');
  const total = must + daily + goal + free;
  return { income, must, daily, goal, free, total, left: income - total };
}
W.budgetcheck = {
  render(spec, val, ctx, on) {
    const b = budgetNums(spec, ctx);
    const ok = b.income > 0 && b.left >= 0;
    let c = !!obj(val).c && ok;
    const btn = h('button', { type: 'button', role: 'checkbox', 'aria-checked': c, class: 'choice' + (c ? ' on' : ''), style: { marginTop: '12px' }, disabled: !ok, onclick: () => { c = !c; btn.classList.toggle('on', c); btn.setAttribute('aria-checked', c); haptic(12); on({ c }); } },
      h('span', { class: 'box' }, ic('check', { size: 14 })), h('span', null, 'Бюджет сходится'));
    if (!ok) btn.style.opacity = '.5';
    return h('div', null, label(spec),
      h('div', { class: 'calc' + (ok ? '' : ' bad') },
        h('div', { class: 'kv' }, h('span', null, 'Доступно'), h('b', null, fmtNum(b.income) + ' ₽'), h('span', null, 'Обязательные'), h('b', null, fmtNum(b.must) + ' ₽'), h('span', null, 'Повседневные'), h('b', null, fmtNum(b.daily) + ' ₽'),
          h('span', null, 'Накопления на цель'), h('b', null, fmtNum(b.goal) + ' ₽'), h('span', null, 'Свободные'), h('b', null, fmtNum(b.free) + ' ₽')),
        h('div', { class: 'big', style: { marginTop: '12px' } }, (b.left >= 0 ? 'Остаётся ' : 'Превышение ') + fmtNum(Math.abs(b.left)) + ' ₽'),
        !ok ? h('div', { class: 'hint' }, b.income <= 0 ? 'Заполни доступные деньги на первом шаге.' : 'Распределение превышает доступные деньги — вернись к шагам выше и поправь суммы.') : null),
      btn);
  },
  valid(spec, v, ctx) { const b = budgetNums(spec, ctx); return !!obj(v).c && b.income > 0 && b.left >= 0; },
  summary(spec, v, ctx) {
    const b = budgetNums(spec, ctx); if (!b.income) return [];
    return [{ k: 'Бюджет на месяц', list: [`Доступно: ${fmtNum(b.income)} ₽`, `Обязательные: ${fmtNum(b.must)} ₽`, `Повседневные: ${fmtNum(b.daily)} ₽`, `Накопления на цель: ${fmtNum(b.goal)} ₽`, `Свободные: ${fmtNum(b.free)} ₽`, `${b.left >= 0 ? 'Остаётся' : 'Превышение'}: ${fmtNum(Math.abs(b.left))} ₽`] }];
  },
};

// ---------- goal calc ----------
function goalNums(spec, ctx, v) {
  const cost = fv(ctx, spec.src, 'cost'), have = fv(ctx, spec.src, 'have');
  const months = parseNum(obj(v).months) || fv(ctx, spec.src, 'months');
  const contrib = parseNum(obj(v).contrib);
  const need = Math.max(0, cost - have);
  return { cost, have, need, months, contrib, suggest: months > 0 ? Math.ceil(need / months) : 0, needMonths: contrib > 0 ? Math.ceil(need / contrib) : 0 };
}
W.goalcalc = {
  render(spec, val, ctx, on) {
    const cur = { contrib: str(obj(val).contrib), months: str(obj(val).months) };
    const g0 = goalNums(spec, ctx, cur);
    const out = h('div', { class: 'calc' });
    const mInp = h('input', { class: 'inp', inputmode: 'decimal', value: cur.months || String(g0.months || ''), placeholder: 'Срок, месяцев' });
    const cInp = h('input', { class: 'inp', inputmode: 'decimal', value: cur.contrib, placeholder: g0.suggest ? `Например: ${fmtNum(g0.suggest)}` : 'Сумма в месяц' });
    const draw = () => {
      const g = goalNums(spec, ctx, cur);
      const ok = g.need > 0 ? g.contrib > 0 && g.contrib * g.months >= g.need : g.contrib > 0 && g.months > 0;
      out.className = 'calc' + (g.contrib > 0 && !ok ? ' bad' : '');
      out.textContent = '';
      out.append(h('div', { class: 'kv' }, h('span', null, 'Нужно накопить'), h('b', null, fmtNum(g.need) + ' ₽'), h('span', null, 'Срок'), h('b', null, g.months ? g.months + ' мес.' : '—')),
        g.suggest ? h('div', { class: 'hint' }, `Чтобы уложиться в срок, нужно около ${fmtNum(g.suggest)} ₽ в месяц.`) : null,
        g.contrib > 0 ? h('div', { class: ok ? 'big' : 'err', style: { marginTop: '10px' } }, ok ? `${fmtNum(g.contrib)} ₽ в месяц — сходится` : `Не сходится: при таком взносе нужно ${g.needMonths} мес. Измени срок или цель.`) : null);
    };
    cInp.addEventListener('input', () => { cInp.value = cInp.value.replace(/[^\d.,\s]/g, ''); cur.contrib = cInp.value; draw(); on({ ...cur }); });
    mInp.addEventListener('input', () => { mInp.value = mInp.value.replace(/[^\d.,\s]/g, ''); cur.months = mInp.value; draw(); on({ ...cur }); });
    draw();
    return h('div', null, label(spec), out, h('label', { class: 'lbl' }, 'Регулярный вклад в месяц, ₽'), cInp, h('label', { class: 'lbl' }, 'Срок, месяцев (можно изменить)'), mInp);
  },
  valid(spec, v, ctx) { const g = goalNums(spec, ctx, v); return g.contrib > 0 && g.months > 0 && (g.need <= 0 || g.contrib * g.months >= g.need); },
  summary(spec, v, ctx) { const g = goalNums(spec, ctx, v); return g.contrib > 0 ? [{ k: 'Регулярный шаг', v: `${fmtNum(g.contrib)} ₽ в месяц, срок ${g.months} мес., нужно накопить ${fmtNum(g.need)} ₽` }] : []; },
};

// ---------- reserve ----------
W.reserve = {
  render(spec, val, ctx, on) {
    const base = fv(ctx, spec.src, 'base');
    const week = Math.round(base * 7 / 30);
    let c = !!obj(val).c;
    const btn = h('button', { type: 'button', role: 'checkbox', 'aria-checked': c, class: 'choice' + (c ? ' on' : ''), style: { marginTop: '12px' }, disabled: base <= 0, onclick: () => { c = !c; btn.classList.toggle('on', c); btn.setAttribute('aria-checked', c); haptic(12); on({ c }); } },
      h('span', { class: 'box' }, ic('check', { size: 14 })), h('span', null, 'Ориентир понятен'));
    return h('div', null, label(spec), h('div', { class: 'calc' },
      h('div', { class: 'kv' }, h('span', null, 'На неделю'), h('b', null, '≈ ' + fmtNum(week) + ' ₽'), h('span', null, 'На месяц'), h('b', null, '≈ ' + fmtNum(base) + ' ₽')),
      h('div', { class: 'hint' }, 'Ориентир — это базовые расходы за период. Он не обязывает откладывать всё сразу.')), base > 0 ? btn : emptyNote('Укажи базовые расходы на предыдущем шаге.'));
  },
  valid: (spec, v, ctx) => !!obj(v).c && fv(ctx, spec.src, 'base') > 0,
  summary(spec, v, ctx) { const b = fv(ctx, spec.src, 'base'); return b > 0 ? [{ k: 'Ориентир резерва', v: `на неделю ≈ ${fmtNum(Math.round(b * 7 / 30))} ₽, на месяц ≈ ${fmtNum(b)} ₽` }] : []; },
};

// ---------- публичный API ----------
export const blockValid = (spec, val, ctx) => !!W[spec.k] && W[spec.k].valid(spec, val, ctx);
export const blockSummary = (spec, val, ctx) => (W[spec.k] ? W[spec.k].summary(spec, val, ctx) : []);

/** Смонтировать шаг. onUpdate(valsArray, ok) вызывается при любом изменении */
export function mountStep(dayN, stepIdx, step, initial, onUpdate) {
  const vals = arr(initial?.v).slice();
  const ctx = makeCtx(dayN);
  const evaluate = () => step.w.every((spec, j) => blockValid(spec, vals[j], ctx));
  const root = h('div');
  step.w.forEach((spec, j) => {
    const w = W[spec.k];
    if (!w) { root.append(h('div', { class: 'hint' }, 'Неизвестный тип блока: ' + spec.k)); return; }
    const el = w.render(spec, vals[j], ctx, (nv) => { vals[j] = nv; onUpdate(vals.slice(), evaluate()); }, `${stepIdx}_${j}`);
    root.append(h('div', { class: 'blk' }, el));
  });
  return root;
}

/** Ответы дня в читаемом виде: [{step, title, items:[{k,v|list}]}] */
export function daySummary(n) {
  const d = getDay(n); const ds = state.days[n];
  if (!d || !ds) return [];
  const ctx = makeCtx(n);
  return d.steps.map((step, i) => {
    const vals = arr(ds.steps?.[i]?.v);
    const items = step.w.flatMap((spec, j) => (vals[j] != null ? blockSummary(spec, vals[j], ctx) : []));
    return { step: i, title: step.t, ok: !!ds.steps?.[i]?.ok, items };
  }).filter((s) => s.items.length || s.ok);
}
