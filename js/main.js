import { h, ic, sheet, toast, html, fmtDate, joinParts } from './ui.js';
import { icon, tile, logoMark } from './icons.js';
import * as api from './api.js';
import { loadProgram } from './content.js';
import { state, subscribe, markAchSeen } from './store.js';
import { sync, loadAccess, cachedAccess, startAutoSync, pull, onSync } from './sync.js';
import { checkAchievements, earned, unseen } from './achievements.js';
import { renderAuth } from './screens/activate.js';
import { renderHome } from './screens/home.js';
import { renderProgram } from './screens/program.js';
import { renderDay } from './screens/day.js';
import { renderDiary } from './screens/diary.js';
import { renderStats } from './screens/stats.js';
import { renderReport } from './screens/report.js';
import { renderProfile, applySettings } from './screens/profile.js';

const app = document.getElementById('app');
let view = null;
let currentRoute = 'home';
let isAdmin = false;
let previewMode = false;

const NAV = [['home', 'Главная', 'home'], ['program', 'Программа', 'program'], ['diary', 'Дневник', 'diary'], ['stats', 'Статистика', 'stats'], ['profile', 'Профиль', 'profile']];
const TITLES = { home: 'Главная', program: 'Программа', diary: 'Дневник', stats: 'Статистика', profile: 'Профиль', report: 'Итоги', day: 'День' };

window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); window.__installPrompt = e; });
window.addEventListener('appinstalled', () => { window.__installPrompt = null; });

function parseHash() {
  const m = location.hash.replace(/^#\/?/, '').split('/');
  return { name: m[0] || 'home', param: m[1] };
}

function route() {
  if (!view) return;
  const { name, param } = parseHash();
  const fn = { home: renderHome, program: renderProgram, diary: renderDiary, stats: renderStats, profile: renderProfile, report: renderReport }[name];
  currentRoute = name;
  document.querySelectorAll('.nav a').forEach((a) => { const on = a.dataset.r === (name === 'day' ? 'program' : name === 'report' ? 'home' : name); a.classList.toggle('active', on); a.querySelector('svg')?.classList.toggle('is-active', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  try {
    if (name === 'day') { const n = Number(param); if (!(n >= 1 && n <= 30)) { location.hash = '#/program'; return; } renderDay(view, n); document.title = `День ${n} · ВЫШЕ`; }
    else if (fn) { fn(view); document.title = `${TITLES[name]} · ВЫШЕ`; }
    else { location.hash = '#/home'; return; }
  } catch (e) {
    console.error(e);
    view.replaceChildren(h('div', { class: 'card empty' }, h('h3', null, 'Не удалось открыть экран'), h('p', { class: 'small muted' }, 'Попробуй вернуться на главную.'), h('a', { class: 'btn', href: '#/home' }, 'На главную')));
  }
  window.scrollTo(0, 0);
  view.focus?.({ preventScroll: true });
}

function openNotifications() {
  const list = earned();
  const s = sheet(h('div', null, h('h2', null, 'Уведомления'), h('p', { class: 'small muted', style: { margin: '4px 0 10px' } }, 'Достижения за реальные действия и состояние синхронизации.'),
    h('div', { class: 'ach' }, html(tile(sync.status === 'ok' ? 'checkCircle' : sync.status === 'offline' ? 'offline' : 'refresh', { size: 42, active: sync.status === 'ok' })), h('div', { class: 'grow' }, h('b', null, sync.status === 'ok' ? 'Прогресс сохранён на сервере' : sync.status === 'offline' ? 'Нет сети' : sync.status === 'error' ? 'Ошибка синхронизации' : sync.status === 'off' ? 'Сервер не подключён' : 'Ожидает синхронизации'),
      h('div', { class: 'xs muted' }, sync.status === 'ok' && state.lastSync ? fmtDate(state.lastSync) : sync.status === 'offline' ? 'Данные хранятся на устройстве и отправятся позже' : sync.error || ''))),
    list.length ? list.map((a) => h('div', { class: 'ach' }, html(tile(a.icon, { size: 42, active: true })), h('div', { class: 'grow' }, h('b', null, a.title), h('div', { class: 'xs muted' }, joinParts(' · ', a.desc, fmtDate(state.achAt[a.id])))))) : h('p', { class: 'small muted', style: { padding: '12px 0' } }, 'Достижений пока нет — первое появится после завершённого дня.')));
  markAchSeen(list.map((a) => a.id));
  updBell();
  return s;
}

function updBell() {
  const dot = document.getElementById('bell-dot');
  if (dot) dot.hidden = unseen().length === 0;
}

function buildShell() {
  document.body.classList.add('in-app');
  view = h('main', { id: 'view', tabindex: '-1' });
  const top = h('header', { class: 'topbar' },
    h('a', { href: '#/home', class: 'brand', 'aria-label': 'ВЫШЕ — на главную', style: { textDecoration: 'none', color: 'inherit' } }, html(logoMark(34)), h('div', null, 'ВЫШЕ', h('small', null, '30 ДНЕЙ'))),
    h('div', { class: 'top-actions' },
      isAdmin ? h('a', { class: 'icon-btn', href: 'admin/', 'aria-label': 'Админ-панель' }, ic('shield', { size: 22 })) : null,
      h('button', { class: 'icon-btn', 'aria-label': 'Уведомления', onclick: openNotifications }, ic('bell', { size: 22 }), h('span', { class: 'dot', id: 'bell-dot', hidden: true }))));
  const nav = h('nav', { class: 'nav', 'aria-label': 'Основная навигация' }, h('div', { class: 'nav-in' },
    NAV.map(([r, label, ico]) => { const a = h('a', { href: `#/${r}`, 'data-r': r }, ic(ico, { size: 24 }), h('span', null, label)); return a; })));
  const net = h('div', { class: 'netbar', id: 'netbar', hidden: true }, ic('offline', { size: 16 }), 'Нет сети — ответы сохраняются на устройстве');
  app.replaceChildren(net, previewMode ? h('div', { class: 'preview-banner', role: 'status' }, ic('info', { size: 16, active: true }), h('span', null, 'ПРЕДПРОСМОТР · данные сохраняются только на этом устройстве')) : null, h('div', { class: 'app' }, top, view), nav);
  const upd = () => { net.hidden = navigator.onLine; };
  window.addEventListener('online', upd); window.addEventListener('offline', upd); upd();
  updBell();
}

async function enterApp(access) {
  isAdmin = access?.role === 'admin';
  buildShell();
  window.addEventListener('hashchange', route);
  if (!location.hash || location.hash === '#') history.replaceState(null, '', '#/home');
  route();
  const fresh = checkAchievements(); if (fresh.length) updBell();
  subscribe((type) => {
    if (type === 'pull' && currentRoute !== 'day') route();
    if (type === 'settings') applySettings();
    if (type === 'field') { const f = checkAchievements(); if (f.length) { toast('Новое достижение: ' + f[0].title, { icon: 'star' }); updBell(); } }
  });
  onSync(() => { if (currentRoute === 'profile') route(); });
  startAutoSync();
  if (api.isSignedIn()) {
    pull().then((changed) => { if (changed && currentRoute !== 'day') route(); });
    loadAccess().then((a) => { if (a?.blocked || a?.activated === false) location.reload(); }).catch(() => {});
  }
}

function showAuth(start) {
  document.body.classList.remove('in-app');
  renderAuth(app, {
    start,
    onDone: (access) => { sync.access = access; enterApp(access); },
    onSignedOut: () => { localStorage.removeItem('vysh_access'); },
  });
}

async function boot() {
  applySettings();
  try { await loadProgram(); } catch (e) {
    app.replaceChildren(h('div', { class: 'auth' }, h('h2', null, 'Не удалось загрузить программу'), h('p', { class: 'muted' }, 'Проверь соединение и обнови страницу.'), h('button', { class: 'btn', onclick: () => location.reload() }, 'Обновить')));
    return;
  }
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

  if (!api.configured) {
    // Локальный режим предварительного просмотра: сервер и авторизация не требуются.
    previewMode = true;
    enterApp({ role: 'preview', activated: true, display_name: 'Предпросмотр' });
    return;
  }

  // ссылка восстановления пароля из письма
  if (/access_token=/.test(location.hash)) {
    const r = api.auth.adoptFromHash(location.hash);
    history.replaceState(null, '', location.pathname + location.search);
    if (r?.type === 'recovery') { showAuth('reset'); return; }
  }
  if (!api.isSignedIn()) { showAuth('code'); return; }

  // вошёл: сначала кэш (офлайн), затем проверка на сервере
  let access = cachedAccess();
  if (navigator.onLine) {
    try { access = await loadAccess(); } catch (e) { if (e.status === 401 || e.code === 'session_expired') { showAuth('signin'); return; } }
  }
  if (!access) { showAuth('code'); return; }
  sync.access = access;
  if (access.blocked) { showAuth('blocked'); return; }
  if (!access.activated) { showAuth('code'); return; }
  enterApp(access);
}

boot();
