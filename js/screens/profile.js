import { h, ic, ring, sheet, toast, html, fmtDateFull, fmtDate, download, setHaptics } from '../ui.js';
import { tile } from '../icons.js';
import * as api from '../api.js';
import { sync, pushNow, pull, deleteCloudProgress, loadAccess } from '../sync.js';
import { state, setName, setSetting, exportData, importData, resetLocal, doneDays } from '../store.js';

export const APP_VERSION = '3.0.2';

export function applySettings() {
  const r = document.documentElement;
  const t = state.settings.theme;
  if (t === 'dark' || t === 'light') r.dataset.theme = t; else delete r.dataset.theme;
  const m = state.settings.motion;
  if (m === 'off' || m === 'on') r.dataset.motion = m; else delete r.dataset.motion;
  setHaptics(state.settings.haptics);
  const meta = document.querySelector('meta[name="theme-color"]');
  const dark = t !== 'light' && (t === 'dark' || !matchMedia('(prefers-color-scheme: light)').matches);
  if (meta) meta.content = dark ? '#111111' : '#f2f2f0';
}

const confirmSheet = (title, text, okLabel, onOk, { danger = true } = {}) => {
  const s = sheet(h('div', null, h('h2', null, title), h('p', { class: 'muted', style: { margin: '8px 0 4px' } }, text),
    h('button', { class: 'btn ' + (danger ? 'danger' : ''), onclick: async () => { await onOk(); s.close(); } }, okLabel),
    h('button', { class: 'btn ghost', onclick: () => s.close() }, 'Отмена')));
};

export function openHelp() {
  const q = (t, a) => h('details', null, h('summary', null, t), h('p', null, a));
  sheet(h('div', { class: 'faq' }, h('h2', null, 'Как это работает'),
    q('Нужно ли проходить дни по порядку?', 'Все 30 дней доступны сразу. Рекомендуем идти по порядку: программа строится от мышления к дисциплине, затем к деньгам и самообразованию.'),
    q('Что значит «день завершён»?', 'День состоит из четырёх этапов: теория, практика, задание и результат. Он завершается, когда выполнены все шаги практики и задания. Дополнительная рефлексия, заметка и итог дня — по желанию.'),
    q('Можно ли менять ответы?', 'Да. Ответы сохраняются автоматически, а завершённые дни можно редактировать — завершение при этом не сбрасывается.'),
    q('Что, если я пропущу несколько дней?', 'Ничего не происходит: прогресс не обнуляется, штрафов нет. Просто открой следующий невыполненный день.'),
    q('Где хранятся мои данные?', 'На устройстве и в твоём аккаунте на сервере. Без интернета ответы сохраняются на устройстве и отправляются при следующем подключении.'),
    q('Как перенести прогресс на другой телефон?', 'Войди в тот же аккаунт на новом устройстве — код вводить повторно не нужно. Можно также сохранить копию данных в разделе «Данные».'),
    q('Что работает без интернета?', 'Оболочка приложения, программа и ответы. Вход, активация кода и синхронизация требуют соединения.')));
}

export function renderProfile(root) {
  const user = api.currentUser();
  const done = doneDays().length;
  const screen = h('div', { class: 'screen' });
  screen.append(h('div', { class: 'page-head' }, h('div', { class: 'eyebrow' }, 'Настройки'), h('h1', { style: { marginTop: '8px' } }, 'Профиль')));

  // аккаунт
  const nameInp = h('input', { class: 'inp', placeholder: 'Как к тебе обращаться?', maxlength: 40, autocomplete: 'given-name', 'aria-label': 'Имя' });
  nameInp.value = state.name || '';
  nameInp.addEventListener('change', async () => {
    setName(nameInp.value); toast('Имя сохранено');
    if (api.isSignedIn()) { try { await api.rpc('set_display_name', { p_name: state.name }); } catch { /* не критично */ } }
  });
  const syncLine = h('div', { class: 'small muted' });
  const updSync = () => {
    const map = { off: 'Сервер не подключён', idle: 'Ожидает синхронизации', syncing: 'Синхронизация…', ok: state.lastSync ? 'Сохранено на сервере · ' + fmtDate(state.lastSync) : 'Синхронизировано', offline: 'Нет сети — данные на устройстве, отправятся позже', error: 'Ошибка синхронизации: ' + sync.error };
    syncLine.textContent = (map[sync.status] || '') + (state.dirty.length ? ` · ждут отправки: ${state.dirty.length}` : '');
  };
  updSync();
  screen.append(h('div', { class: 'card' },
    h('div', { class: 'row', style: { gap: '14px' } }, html(tile('profile', { size: 52, active: true })), h('div', { class: 'grow' }, h('b', null, user?.email || 'Гость'), h('div', { class: 'small muted' }, sync.access?.activated ? 'Доступ активирован' : api.configured ? 'Доступ не подтверждён' : 'Сервер не подключён'))),
    h('label', { class: 'lbl' }, 'Твоё имя'), nameInp, h('div', { class: 'hint' }, 'Имя используется только внутри приложения.'),
    h('div', { class: 'row between', style: { marginTop: '14px' } }, syncLine, h('button', { class: 'btn sm secondary', onclick: async (e) => { if (!api.isSignedIn()) { toast('Нужно войти', { icon: 'info' }); return; } e.currentTarget.disabled = true; await pull(); updSync(); e.currentTarget.disabled = false; toast(sync.status === 'ok' ? 'Синхронизировано' : 'Не удалось синхронизировать', { icon: sync.status === 'ok' ? 'checkCircle' : 'info' }); } }, ic('refresh', { size: 18 }), 'Обновить'))));

  // о программе
  screen.append(h('div', { class: 'section-title' }, h('h2', null, 'О программе')));
  screen.append(h('div', { class: 'card', style: { margin: 0 } }, h('div', { class: 'row', style: { gap: '16px' } }, ring((done / 30) * 100, { size: 72, stroke: 8, label: `${done}` , sub: 'из 30' }),
    h('div', { class: 'grow' }, h('b', null, 'ВЫШЕ — 30 дней'), h('div', { class: 'small muted' }, 'Мышление · Дисциплина · Финансы · Самообразование'),
      h('div', { class: 'small', style: { marginTop: '6px' } }, state.startedAt ? 'Дата начала: ' + fmtDateFull(state.startedAt) : 'Ты ещё не начинал(а) — всё впереди')))));

  // настройки приложения
  screen.append(h('div', { class: 'section-title' }, h('h2', null, 'Настройки приложения')));
  const seg = (key, opts) => h('div', { class: 'seg' }, opts.map(([v, t]) => { const b = h('button', { class: state.settings[key] === v ? 'on' : '', onclick: () => { setSetting(key, v); applySettings(); b.parentNode.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); } }, t); return b; }));
  const sw = h('button', { class: 'switch', role: 'switch', 'aria-checked': state.settings.haptics ? 'true' : 'false', 'aria-label': 'Вибрация', onclick: () => { const v = !state.settings.haptics; setSetting('haptics', v); sw.setAttribute('aria-checked', v); applySettings(); } });
  screen.append(h('div', { class: 'card', style: { margin: 0 } },
    h('div', { class: 'q' }, 'Тема'), seg('theme', [['auto', 'Авто'], ['dark', 'Тёмная'], ['light', 'Светлая']]),
    h('div', { class: 'q', style: { marginTop: '16px' } }, 'Анимации'), seg('motion', [['auto', 'Как в системе'], ['off', 'Отключить']]),
    h('div', { class: 'row between', style: { marginTop: '16px' } }, h('div', null, h('b', null, 'Вибрация'), h('div', { class: 'small muted' }, 'Лёгкий отклик на действия (на Android)')), sw)));

  // установка
  const installRow = h('div');
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (!standalone) {
    installRow.append(h('div', { class: 'section-title' }, h('h2', null, 'Установка')),
      h('div', { class: 'card', style: { margin: 0 } }, h('div', { class: 'row', style: { gap: '14px' } }, html(tile('phone', { size: 46 })), h('div', { class: 'grow' }, h('b', null, 'На главный экран'),
        h('div', { class: 'small muted' }, isIOS ? 'В Safari нажми «Поделиться» → «На экран Домой».' : 'Запускай ВЫШЕ как отдельное приложение.'))),
      !isIOS && window.__installPrompt ? h('button', { class: 'btn', onclick: async () => { const p = window.__installPrompt; p.prompt(); await p.userChoice; window.__installPrompt = null; renderProfile(root); } }, ic('download', { size: 20 }), 'Установить приложение') : null));
  }
  screen.append(installRow);

  // данные
  screen.append(h('div', { class: 'section-title' }, h('h2', null, 'Управление данными')));
  const fileInp = h('input', { type: 'file', accept: 'application/json,.json', hidden: true });
  fileInp.addEventListener('change', async () => {
    const f = fileInp.files[0]; if (!f) return;
    try { const n = importData(await f.text()); toast(n ? `Импортировано дней: ${n}` : 'Новых данных в файле нет', { icon: 'info' }); pushNow(); renderProfile(root); } catch { toast('Не удалось прочитать файл', { icon: 'info' }); }
  });
  const row = (icon, title, sub, fn) => h('button', { class: 'set-row', onclick: fn }, ic(icon, { size: 22 }), h('div', { class: 'grow' }, h('b', null, title), sub ? h('div', { class: 'small muted' }, sub) : null), ic('forward', { size: 18 }));
  screen.append(h('div', { class: 'card', style: { margin: 0, paddingTop: '4px', paddingBottom: '4px' } },
    row('download', 'Сохранить копию', 'Файл JSON со всеми ответами', () => { download(`vyshe-${new Date().toISOString().slice(0, 10)}.json`, exportData()); toast('Копия сохранена'); }),
    row('upload', 'Загрузить копию', 'Объединяется с текущими данными', () => fileInp.click()),
    row('trash', 'Удалить мой прогресс', 'С этого устройства и с сервера', () => confirmSheet('Удалить прогресс?', 'Все ответы и завершённые дни будут удалены безвозвратно — на устройстве и на сервере. Доступ к программе сохранится.', 'Удалить всё', async () => {
      try { if (api.isSignedIn() && navigator.onLine) await deleteCloudProgress(); else if (api.isSignedIn()) { toast('Нужен интернет, чтобы удалить данные на сервере', { icon: 'info' }); return; } } catch (e) { toast(api.explain(e), { icon: 'info' }); return; }
      resetLocal(); toast('Прогресс удалён'); renderProfile(root);
    })), fileInp));

  // доступ
  if (api.isSignedIn()) {
    screen.append(h('div', { class: 'section-title' }, h('h2', null, 'Доступ')));
    screen.append(h('div', { class: 'card', style: { margin: 0, paddingTop: '4px', paddingBottom: '4px' } },
      row('mail', 'Восстановить или сменить пароль', 'Отправим ссылку на ' + (user?.email || 'почту'), async () => { try { await api.auth.recover(user.email); toast('Письмо отправлено'); } catch (e) { toast(api.explain(e), { icon: 'info' }); } }),
      row('logout', 'Выйти', 'Прогресс останется в аккаунте', () => signOutFlow())));
  }

  // помощь
  screen.append(h('div', { class: 'section-title' }, h('h2', null, 'Помощь')));
  screen.append(h('div', { class: 'card', style: { margin: 0, paddingTop: '4px', paddingBottom: '4px' } },
    row('help', 'Как это работает', null, openHelp),
    row('share', 'Рассказать о ВЫШЕ', null, async () => { const data = { title: 'ВЫШЕ', text: 'ВЫШЕ — 30 дней личного развития', url: location.origin + location.pathname }; if (navigator.share) { try { await navigator.share(data); } catch { /* отмена */ } } else { try { await navigator.clipboard.writeText(data.url); toast('Ссылка скопирована'); } catch { toast(data.url, { icon: 'link', ms: 5000 }); } } }),
    api.config.supportUrl ? h('a', { class: 'set-row', href: api.config.supportUrl, target: '_blank', rel: 'noopener', style: { textDecoration: 'none', color: 'inherit' } }, ic('mail', { size: 22 }), h('div', { class: 'grow' }, h('b', null, 'Поддержка')), ic('forward', { size: 18 })) : null,
    row('info', `Версия ${APP_VERSION}`, 'Содержание программы: 2.1', () => toast(`ВЫШЕ ${APP_VERSION}`, { icon: 'info' }))));
  root.replaceChildren(screen);
}

async function signOutFlow() {
  if (state.dirty.length) await pushNow();
  const unsynced = state.dirty.length;
  confirmSheet('Выйти из аккаунта?', unsynced ? `Не отправлено на сервер: ${unsynced} дн. Они будут потеряны на этом устройстве. Сначала сохрани копию данных.` : 'Прогресс сохранён на сервере. На этом устройстве он будет очищен — при следующем входе вернётся.', 'Выйти', async () => {
    await api.auth.signOut(); resetLocal(); try { localStorage.removeItem('vysh_access'); localStorage.removeItem('vysh_program_override'); } catch { /* ignore */ }
    location.hash = ''; location.reload();
  });
}
