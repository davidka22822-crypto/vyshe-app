// Админ-панель ВЫШЕ. Все операции — через серверные RPC, которые сами проверяют права admin.
// Интерфейс только скрывает/показывает; защита — на стороне базы данных.
import { h, ic, toast, download, fmtDate, html } from '../js/ui.js';
import { logoMark } from '../js/icons.js';
import * as api from '../js/api.js';
import { prettyCode } from '../js/screens/activate.js';

const app = document.getElementById('app');
let tab = 'stats';
let programBase = null;

const wrap = (...k) => h('div', { class: 'adm' }, ...k);
const top = (right) => h('div', { class: 'adm-top' }, h('div', { class: 'row' }, html(logoMark(38)), h('div', null, h('b', null, 'ВЫШЕ · Админ-панель'), h('div', { class: 'xs muted' }, 'Доступ только для администраторов'))), right);

function loginView(msg) {
  const email = h('input', { class: 'inp', type: 'email', autocomplete: 'email', placeholder: 'Почта администратора' });
  const pw = h('input', { class: 'inp', type: 'password', autocomplete: 'current-password', placeholder: 'Пароль' });
  const err = h('div', { class: 'err', hidden: !msg }, msg || '');
  const btn = h('button', { class: 'btn', type: 'submit' }, 'Войти');
  const form = h('form', { class: 'card', style: { maxWidth: '420px', margin: '40px auto' } }, h('h2', null, 'Вход администратора'), h('label', { class: 'lbl' }, 'Почта'), email, h('label', { class: 'lbl' }, 'Пароль'), pw, err, btn);
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); btn.disabled = true; err.hidden = true;
    try { await api.auth.signIn(email.value.trim(), pw.value); boot(); } catch (x) { err.textContent = api.explain(x); err.hidden = false; btn.disabled = false; }
  });
  app.replaceChildren(wrap(top(null), form));
}
function denied() {
  app.replaceChildren(wrap(top(null), h('div', { class: 'card', style: { maxWidth: '460px', margin: '40px auto' } }, h('div', { class: 'row' }, ic('lock', { size: 26, active: true }), h('h2', null, 'Нет доступа')),
    h('p', { class: 'muted', style: { margin: '8px 0' } }, 'Этот раздел доступен только администраторам. Проверка выполняется на сервере.'),
    h('a', { class: 'btn', href: '../' }, 'В приложение'), h('button', { class: 'btn ghost', onclick: async () => { await api.auth.signOut(); boot(); } }, 'Выйти'))));
}

async function boot() {
  if (!api.configured) { app.replaceChildren(wrap(top(null), h('div', { class: 'card' }, 'Сервер не подключён: заполни public/config.js.'))); return; }
  if (!api.isSignedIn()) { loginView(); return; }
  let st;
  try { const r = await api.rpc('my_status'); st = r; } catch (e) { if (e.status === 401 || e.code === 'session_expired') { api.auth.localSignOut(); loginView('Сессия истекла. Войди снова.'); } else loginView(api.explain(e)); return; }
  if (st?.role !== 'admin' || st.blocked) { denied(); return; }
  try { programBase = await (await fetch('../data/program.json')).json(); } catch { programBase = null; }
  draw();
}

const TABS = [['stats', 'Сводка', 'stats'], ['codes', 'Коды', 'ticket'], ['users', 'Пользователи', 'users'], ['program', 'Программа', 'note']];
function draw() {
  const body = h('div');
  const tabs = h('div', { class: 'adm-tabs' }, TABS.map(([id, t, i]) => h('button', { class: tab === id ? 'on' : '', onclick: () => { tab = id; draw(); } }, ic(i, { size: 20, active: tab === id }), t)));
  app.replaceChildren(wrap(top(h('div', { class: 'row' }, h('a', { class: 'btn sm ghost', href: '../' }, 'К приложению'), h('button', { class: 'btn sm secondary', onclick: async () => { await api.auth.signOut(); boot(); } }, ic('logout', { size: 18 }), 'Выйти'))), tabs, body));
  ({ stats: viewStats, codes: viewCodes, users: viewUsers, program: viewProgram })[tab](body);
}
const fail = (e) => { if (e.status === 401) { boot(); return; } toast(api.explain(e), { icon: 'info', ms: 4000 }); };

// ---- сводка ----
async function viewStats(box) {
  box.append(h('div', { class: 'muted' }, 'Загрузка…'));
  try {
    const s = await api.rpc('admin_stats');
    const cell = (v, l) => h('div', { class: 'stat' }, h('b', null, String(v)), h('span', null, l));
    const byDay = s.by_day || {}; const max = Math.max(1, ...Object.values(byDay));
    box.replaceChildren(h('div', { class: 'grid2' }, cell(s.users, 'пользователей'), cell(s.activated, 'активировано'), cell(s.blocked, 'заблокировано'), cell(s.active_7d, 'активны за 7 дней'),
      cell(s.codes_total, 'кодов всего'), cell(s.codes_free, 'кодов свободно'), cell(s.days_completed, 'завершённых дней'), cell(s.finished_30, 'прошли все 30')),
      h('div', { class: 'card' }, h('h3', null, 'Завершения по дням программы'), h('div', { class: 'small muted' }, 'Сколько пользователей завершили каждый день.'),
        h('div', { class: 'bars', style: { height: '120px' } }, Array.from({ length: 30 }, (_, i) => { const v = byDay[i + 1] || 0; const b = h('i', { class: v ? 'on' : '', title: `День ${i + 1}: ${v}` }); b.style.height = v ? Math.max(8, (v / max) * 100) + '%' : '4px'; return h('div', null, b, h('span', null, String(i + 1))); }))));
  } catch (e) { box.textContent = ''; fail(e); }
}

// ---- коды ----
async function viewCodes(box) {
  let status = 'all';
  const count = h('input', { class: 'inp', type: 'number', min: 1, max: 50000, value: 1, style: { maxWidth: '110px' }, 'aria-label': 'Количество' });
  const batch = h('input', { class: 'inp', placeholder: 'Партия (название)', maxlength: 60 });
  const note = h('input', { class: 'inp', placeholder: 'Заметка (необязательно)', maxlength: 120 });
  const out = h('div'); const listBox = h('div');
  const progress = h('div', { class: 'xs muted' });
  const showResult = (codes, complete) => {
    const pretty = codes.map(prettyCode);
    const csvCell = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
    out.replaceChildren(
      h('div', { class: 'small muted' }, `Готово: ${pretty.length.toLocaleString('ru-RU')} из ${Number(count.value).toLocaleString('ru-RU')} кодов.${complete ? '' : ' Генерация остановилась — скачай уже созданные коды.'}`),
      h('div', { class: 'codes-out' }, pretty.slice(0, 30).map((c) => h('div', null, c))),
      pretty.length > 30 ? h('div', { class: 'xs muted' }, `Показаны первые 30. Полный список — в CSV или через копирование.`) : null,
      h('div', { class: 'toolbar' },
        h('button', { class: 'btn sm secondary', onclick: async () => { await navigator.clipboard.writeText(pretty.join('\\n')); toast('Скопировано'); } }, ic('copy', { size: 18 }), 'Копировать все'),
        h('button', { class: 'btn sm secondary', onclick: () => download(`vyshe-codes-${Date.now()}.csv`, '\\uFEFFcode,batch\\n' + pretty.map((code) => [csvCell(code), csvCell(batch.value || '')].join(',')).join('\\n'), 'text/csv') }, ic('download', { size: 18 }), 'Скачать CSV')
      )
    );
  };
  const gen = h('button', { class: 'btn sm', onclick: async () => {
    const total = Math.max(1, Math.min(50000, Number(count.value) || 1));
    count.value = String(total);
    const allCodes = [];
    gen.disabled = true; count.disabled = true; progress.textContent = 'Подготовка…';
    try {
      for (let offset = 0; offset < total; offset += 1000) {
        const size = Math.min(1000, total - offset);
        const codes = await api.rpc('admin_generate_codes', { p_count: size, p_batch: batch.value || null, p_note: note.value || null });
        allCodes.push(...codes);
        progress.textContent = `Создано ${allCodes.length.toLocaleString('ru-RU')} из ${total.toLocaleString('ru-RU')}…`;
      }
      showResult(allCodes, true);
      progress.textContent = 'Генерация завершена.';
      toast(`Создано кодов: ${allCodes.length.toLocaleString('ru-RU')}`);
      loadList();
    } catch (e) {
      if (allCodes.length) showResult(allCodes, false);
      progress.textContent = `Остановлено. Создано: ${allCodes.length.toLocaleString('ru-RU')}.`;
      fail(e);
    } finally { gen.disabled = false; count.disabled = false; }
  } }, ic('plus', { size: 18 }), 'Сгенерировать');
  box.append(h('div', { class: 'card' }, h('h3', null, 'Новые коды'), h('div', { class: 'small muted' }, 'Можно создать до 50 000 кодов за запуск. Они создаются частями по 1 000, чтобы не перегружать сервер. Один код активируется один раз.'),
    h('div', { class: 'toolbar' }, count, batch, note, gen), progress, out));
  const filter = h('div', { class: 'seg', style: { maxWidth: '420px' } }, [['all', 'Все'], ['free', 'Свободные'], ['used', 'Активные'], ['revoked', 'Отозванные']].map(([v, t]) => h('button', { class: v === status ? 'on' : '', onclick: (e) => { status = v; filter.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === e.currentTarget)); loadList(); } }, t)));
  box.append(h('div', { class: 'card' }, h('h3', null, 'Коды'), h('div', { class: 'toolbar' }, filter), listBox));
  async function loadList() {
    try {
      const rows = await api.rpc('admin_list_codes', { p_status: status, p_limit: 200, p_offset: 0 });
      listBox.replaceChildren(rows.length ? h('div', { class: 'tbl-wrap' }, h('table', { class: 'tbl' }, h('thead', null, h('tr', null, ['Код', 'Партия', 'Создан', 'Статус', 'Пользователь', ''].map((t) => h('th', null, t)))),
        h('tbody', null, rows.map((r) => h('tr', null, h('td', null, h('code', null, prettyCode(r.code))), h('td', null, r.batch || '—'), h('td', null, fmtDate(r.created_at)),
          h('td', null, r.activated_at ? h('span', { class: 'pill accent' }, 'активирован ' + fmtDate(r.activated_at)) : r.revoked ? h('span', { class: 'pill' }, 'отозван') : h('span', { class: 'pill' }, 'свободен')),
          h('td', null, r.user_email || '—'),
          h('td', null, r.activated_at ? null : h('button', { class: 'btn sm ghost', onclick: async () => { try { await api.rpc('admin_revoke_code', { p_id: r.id, p_revoked: !r.revoked }); loadList(); } catch (e) { fail(e); } } }, r.revoked ? 'Вернуть' : 'Отозвать'))))))) : h('p', { class: 'muted' }, 'Кодов нет.'));
    } catch (e) { fail(e); }
  }
  loadList();
}

// ---- пользователи ----
async function viewUsers(box) {
  const q = h('input', { class: 'inp', type: 'search', placeholder: 'Поиск по почте или имени' });
  const list = h('div');
  let t;
  q.addEventListener('input', () => { clearTimeout(t); t = setTimeout(load, 250); });
  box.append(h('div', { class: 'card' }, h('h3', null, 'Пользователи'), h('div', { class: 'toolbar' }, q), list));
  async function load() {
    try {
      const rows = await api.rpc('admin_list_users', { p_search: q.value || null, p_limit: 200, p_offset: 0 });
      list.replaceChildren(rows.length ? h('div', { class: 'tbl-wrap' }, h('table', { class: 'tbl' }, h('thead', null, h('tr', null, ['Почта', 'Имя', 'Регистрация', 'Доступ', 'Дней', 'Роль', ''].map((x) => h('th', null, x)))),
        h('tbody', null, rows.map((r) => h('tr', null, h('td', null, r.email), h('td', null, r.display_name || '—'), h('td', null, fmtDate(r.created_at)),
          h('td', null, r.blocked ? h('span', { class: 'pill' }, 'заблокирован') : r.activated_at ? h('span', { class: 'pill accent' }, 'активен') : h('span', { class: 'pill' }, 'без кода')),
          h('td', null, `${r.days_done}/30`), h('td', null, r.role),
          h('td', null, r.role === 'admin' ? null : h('button', { class: 'btn sm ' + (r.blocked ? 'secondary' : 'danger'), onclick: async () => { try { await api.rpc('admin_set_blocked', { p_user: r.id, p_blocked: !r.blocked }); toast(r.blocked ? 'Разблокирован' : 'Заблокирован'); load(); } catch (e) { fail(e); } } }, r.blocked ? 'Разблокировать' : 'Заблокировать'))))))) : h('p', { class: 'muted' }, 'Никого не найдено.'));
    } catch (e) { fail(e); }
  }
  load();
}

// ---- программа ----
async function viewProgram(box) {
  if (!programBase) { box.append(h('div', { class: 'card' }, 'Не удалось загрузить исходную программу.')); return; }
  let overrides = {};
  try { for (const r of await api.select('program_days', 'select=day,content')) overrides[r.day] = r.content; } catch (e) { fail(e); }
  let cur = 1;
  const editor = h('div');
  const dayRow = h('div', { class: 'dayrow' });
  const drawRow = () => dayRow.replaceChildren(...Array.from({ length: 30 }, (_, i) => h('button', { class: (cur === i + 1 ? 'on ' : '') + (overrides[i + 1] ? 'mod' : ''), onclick: () => { cur = i + 1; drawRow(); drawEditor(); } }, String(i + 1))));
  box.append(h('div', { class: 'card' }, h('h3', null, 'Управление содержанием'), h('div', { class: 'small muted' }, 'Правки сохраняются на сервере и подтягиваются в приложение у пользователей при следующем обновлении. Точка рядом с номером — день отредактирован.'), dayRow), editor);
  function drawEditor() {
    const base = programBase.days.find((d) => d.day === cur);
    const src = overrides[cur] ? { ...base, ...overrides[cur] } : base;
    const f = {};
    const field = (key, label, rows = 2) => { const i = h(rows > 1 ? 'textarea' : 'input', { class: 'inp', rows }); i.value = src[key] || ''; f[key] = i; return h('div', null, h('label', { class: 'lbl' }, label), i); };
    const steps = h('textarea', { class: 'inp json', spellcheck: 'false' }); steps.value = JSON.stringify(src.steps, null, 2);
    const err = h('div', { class: 'err', hidden: true });
    const save = h('button', { class: 'btn', onclick: async () => {
      let st; try { st = JSON.parse(steps.value); } catch { err.textContent = 'Ошибка в JSON шагов.'; err.hidden = false; return; }
      if (!Array.isArray(st) || !st.length || !st.every((s) => s && typeof s.t === 'string' && Array.isArray(s.w) && s.w.every((w) => w && typeof w.k === 'string'))) { err.textContent = 'Шаги: массив объектов {t, w:[{k:…}]}.'; err.hidden = false; return; }
      if (!f.title.value.trim()) { err.textContent = 'Заполни название дня.'; err.hidden = false; return; }
      err.hidden = true;
      const content = { title: f.title.value.trim(), estimated_time: f.estimated_time.value.trim(), intro: f.intro.value.trim(), main_practice: f.main_practice.value.trim(), expected_result: f.expected_result.value.trim(), reflection_question: f.reflection_question.value.trim(), steps: st };
      try { await api.rpc('admin_save_day', { p_day: cur, p_content: content }); overrides[cur] = content; toast('Сохранено'); drawRow(); } catch (e) { fail(e); }
    } }, 'Сохранить день');
    const reset = h('button', { class: 'btn ghost', onclick: async () => { try { await api.rpc('admin_reset_day', { p_day: cur }); delete overrides[cur]; toast('Возвращён исходный текст'); drawRow(); drawEditor(); } catch (e) { fail(e); } } }, 'Вернуть исходный текст');
    editor.replaceChildren(h('div', { class: 'card' }, h('h3', null, `День ${cur}`), field('title', 'Название', 1), field('estimated_time', 'Время выполнения', 1), field('intro', 'Краткое объяснение', 3), field('main_practice', 'Главная практика', 4),
      field('expected_result', 'Ожидаемый результат', 2), field('reflection_question', 'Вопрос для рефлексии', 2),
      h('label', { class: 'lbl' }, 'Шаги и интерактивные блоки (JSON)'), steps, h('div', { class: 'hint' }, 'Типы блоков: text, form, single, multi, scale, list, peritem, buckets, timer, confirm, review, ledger, ledgerSummary, budgetcheck, goalcalc, reserve. Примеры — в public/data/program.json.'), err, save, overrides[cur] ? reset : null));
  }
  drawRow(); drawEditor();
}

boot();
