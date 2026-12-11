import { icon } from './icons.js';

// Защита от текста «null»/«undefined» в интерфейсе: нативные append/prepend/replaceChildren
// превращают null в строку. Пропускаем пустые значения — как это делает h().
for (const P of [Element.prototype, DocumentFragment.prototype]) {
  for (const m of ['append', 'prepend', 'replaceChildren']) {
    const orig = P[m];
    P[m] = function (...nodes) { return orig.apply(this, nodes.filter((x) => x != null && x !== false)); };
  }
}

/** Мини-конструктор DOM. h('div', {class:'x', onclick}, ...children) */
export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (k.startsWith('aria-') && v != null) { el.setAttribute(k, String(v)); continue; }
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'html') el.innerHTML = v;
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (k === 'value') el.value = v;
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else el.setAttribute(k, v === true ? '' : v);
    }
  }
  append(el, kids);
  return el;
}
function append(el, kids) {
  for (const k of kids.flat(Infinity)) {
    if (k == null || k === false) continue;
    el.append(k.nodeType ? k : document.createTextNode(String(k)));
  }
}
/** Иконка как DOM-элемент */
export function ic(name, opts) {
  const t = document.createElement('template');
  t.innerHTML = icon(name, opts);
  return t.content.firstChild;
}
export function html(str) {
  const t = document.createElement('template');
  t.innerHTML = str.trim();
  return t.content.firstChild;
}
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---- даты (локальные) ----
export const pad = (n) => String(n).padStart(2, '0');
export const dateKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export function fmtDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d)) return '';
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
}
export function fmtDateFull(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return isNaN(d) ? '' : d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
}
/** Склеивает непустые части: join(' · ', a, b) — без висящих разделителей, null и undefined */
export const joinParts = (sep, ...parts) => parts.filter((x) => x != null && String(x).trim() !== '').join(sep);
export const fmtNum = (n) => new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 }).format(n);
export const parseNum = (s) => {
  const n = parseFloat(String(s ?? '').replace(/\s/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
};
export function plural(n, one, few, many) {
  const a = Math.abs(n) % 100, b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b > 1 && b < 5) return few;
  if (b === 1) return one;
  return many;
}

// ---- тактильность и уведомления ----
let hapticsOn = true;
export const setHaptics = (v) => { hapticsOn = !!v; };
export function haptic(ms = 12) {
  if (hapticsOn && navigator.vibrate) { try { navigator.vibrate(ms); } catch { /* ignore */ } }
}
let toastBox;
export function toast(msg, opts = {}) {
  if (!toastBox) { toastBox = h('div', { class: 'toasts', 'aria-live': 'polite' }); document.body.append(toastBox); }
  const t = h('div', { class: 'toast', role: 'status' }, opts.icon === false ? null : ic(opts.icon || 'checkCircle', { size: 20, active: true }), h('span', null, msg));
  toastBox.append(t);
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 260); }, opts.ms || 2400);
}

/** Нижний лист. content — элемент; возвращает {close} */
export function sheet(content, { onClose } = {}) {
  const prevFocus = document.activeElement;
  const ov = h('div', { class: 'overlay', role: 'dialog', 'aria-modal': 'true' }, h('div', { class: 'sheet' }, content));
  const close = () => { ov.remove(); document.removeEventListener('keydown', onKey); onClose?.(); prevFocus?.focus?.(); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  ov.addEventListener('click', (e) => { if (e.target === ov) close(); });
  document.addEventListener('keydown', onKey);
  document.body.append(ov);
  return { close, el: ov };
}

/** Кольцевой индикатор (SVG). pct 0..100 */
export function ring(pct, { size = 72, stroke = 8, label = null, sub = null } = {}) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  const wrap = h('div', { class: 'ring', style: { width: size + 'px', height: size + 'px' } });
  wrap.innerHTML = `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true"><circle class="trk" cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke-width="${stroke}"/><circle class="val" cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke-width="${stroke}" stroke-dasharray="${c}" stroke-dashoffset="${c}"/></svg>`;
  const val = wrap.querySelector('.val');
  requestAnimationFrame(() => requestAnimationFrame(() => { val.style.strokeDashoffset = String(c * (1 - Math.max(0, Math.min(100, pct)) / 100)); }));
  if (label != null) wrap.append(h('div', { class: 'lab' }, h('b', null, label), sub ? h('span', null, sub) : null));
  return wrap;
}
export function bar(pct) {
  const i = h('i');
  requestAnimationFrame(() => requestAnimationFrame(() => { i.style.width = Math.max(0, Math.min(100, pct)) + '%'; }));
  return h('div', { class: 'bar', role: 'progressbar', 'aria-valuenow': Math.round(pct), 'aria-valuemin': 0, 'aria-valuemax': 100 }, i);
}

export function download(filename, text, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = h('a', { href: url, download: filename });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

// ---- прокрутка ----
/** Видимая область: между нижней границей липких верхних панелей и верхом нижней навигации */
export function viewBounds() {
  let top = 0;
  for (const sel of ['.preview-banner', '.topbar']) { const e = document.querySelector(sel); if (e) top = Math.max(top, e.getBoundingClientRect().bottom); }
  let bottom = window.visualViewport ? window.visualViewport.height : window.innerHeight;
  const nav = document.querySelector('.nav-in');
  if (nav) { const r = nav.getBoundingClientRect(); if (r.width > window.innerWidth * 0.6 && r.top > 0) bottom = Math.min(bottom, r.top); }
  return { top, bottom };
}
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'off';
const smoothTo = (y) => window.scrollTo({ top: Math.max(0, y), behavior: reduceMotion() ? 'auto' : 'smooth' });
/** Выполняет fn (меняющую раскладку) и удерживает anchor на том же месте экрана — без скачков страницы */
export function stableScroll(anchor, fn) {
  const t0 = anchor.getBoundingClientRect().top;
  fn();
  const d = anchor.getBoundingClientRect().top - t0;
  if (Math.abs(d) > 1) window.scrollBy(0, d);
}
/** Показать начало элемента. Если оно уже видно — ничего не делает. */
export function revealIn(el, { need = 220, pad = 12 } = {}) {
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (!el.isConnected) return;
    const { top, bottom } = viewBounds();
    const r = el.getBoundingClientRect();
    const want = Math.min(r.height, need);
    if (r.top >= top + 4 && r.top + want <= bottom - 4) return;
    smoothTo(window.scrollY + r.top - (top + pad));
  }));
}
/** Поставить элемент под верхнюю панель (смена этапа) */
export function alignTop(el, pad = 10) {
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (!el.isConnected) return;
    const { top } = viewBounds();
    const d = el.getBoundingClientRect().top - (top + pad);
    if (Math.abs(d) > 4) smoothTo(window.scrollY + d);
  }));
}
