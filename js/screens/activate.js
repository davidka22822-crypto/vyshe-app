import { h, ic, html } from '../ui.js';
import { logoMark } from '../icons.js';
import * as api from '../api.js';
import { loadAccess } from '../sync.js';

const PENDING = 'vysh_pending_code';
export const normalizeCode = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
export const prettyCode = (s) => normalizeCode(s).slice(0, 12).replace(/(.{4})(?=.)/g, '$1-');

function shell(...kids) {
  return h('div', { class: 'auth screen' },
    h('div', { class: 'logo' }, html(logoMark(64)), h('div', null, h('h1', null, 'ВЫШЕ'), h('div', { class: 'tag', style: { marginTop: '6px' } }, 'Развивайся. Действуй. ', h('b', null, 'Достигай.')))),
    ...kids);
}
const errBox = () => h('div', { class: 'err', role: 'alert', hidden: true });
function showErr(box, msg) { box.hidden = !msg; box.textContent = ''; if (msg) box.append(ic('info', { size: 18, active: true }), h('span', null, msg)); }
function busy(btn, on, label) { btn.disabled = on; btn.replaceChildren(on ? h('span', { class: 'spinner' }) : (label ?? '')); }

/** start: 'code' | 'signin' | 'reset' | 'blocked' | 'config' */
export function renderAuth(root, { start = 'code', onDone, onSignedOut }) {
  let step = start;
  let code = localStorage.getItem(PENDING) || '';
  const view = () => { root.replaceChildren(({ config: vConfig, code: vCode, account: vAccount, signin: vSignin, forgot: vForgot, reset: vReset, confirm: vConfirm, blocked: vBlocked, success: vSuccess })[step]()); const i = root.querySelector('input'); if (i && step !== 'success') setTimeout(() => i.focus({ preventScroll: true }), 120); };
  const go = (s) => { step = s; view(); };

  function vConfig() {
    return shell(h('div', { class: 'card' }, h('h3', null, 'Сервер ещё не подключён'), h('p', { class: 'small muted', style: { marginTop: '8px' } }, 'Приложение нужно связать с проектом Supabase: заполни public/config.js (supabaseUrl и supabaseAnonKey) и перезагрузи страницу. Пошаговая инструкция — в README.')));
  }

  function vCode() {
    const signedIn = api.isSignedIn();
    const inp = h('input', { class: 'inp code-inp', placeholder: 'XXXX-XXXX-XXXX', inputmode: 'text', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', maxlength: 14, 'aria-label': 'Код доступа' });
    inp.value = prettyCode(code);
    inp.addEventListener('input', () => { inp.value = prettyCode(inp.value); showErr(err, ''); });
    const err = errBox();
    const btn = h('button', { class: 'btn', type: 'submit' }, 'Активировать');
    const form = h('form', { novalidate: true }, h('label', { class: 'lbl' }, 'Код доступа'), inp, err, btn);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const c = normalizeCode(inp.value);
      if (c.length !== 12) { showErr(err, 'Код состоит из 12 символов — проверь, всё ли введено.'); return; }
      busy(btn, true); showErr(err, '');
      try {
        if (signedIn) {
          await api.activate(c);
          localStorage.removeItem(PENDING);
          go('success');
        } else {
          const r = await api.rpc('check_code', { p_code: c }, { anon: true });
          if (r !== 'ok') { showErr(err, api.explain({ message: r === 'used' ? 'code_used' : r === 'revoked' ? 'code_revoked' : 'invalid_code' })); busy(btn, false, 'Активировать'); return; }
          code = c; localStorage.setItem(PENDING, c); go('account');
        }
      } catch (e2) { showErr(err, api.explain(e2)); busy(btn, false, 'Активировать'); }
    });
    return shell(
      h('p', { class: 'muted', style: { marginBottom: '22px' } }, 'Персональная программа на 30 дней: мышление, самодисциплина, финансовая грамотность и самообразование. Введи код доступа, который ты получил(а) после оплаты.'),
      form,
      h('a', { class: 'btn', href: 'https://vyshe-checkout.vyshe.workers.dev/buy', style: { display: 'flex', justifyContent: 'center', alignItems: 'center', textDecoration: 'none', marginTop: '12px' } }, 'Купить доступ — 190 ₽'),
      signedIn
        ? h('button', { class: 'btn ghost', onclick: async () => { await api.auth.signOut(); onSignedOut?.(); go('code'); } }, 'Выйти из аккаунта')
        : h('button', { class: 'btn ghost', onclick: () => go('signin') }, 'У меня уже есть аккаунт'));
  }

  function accountForm({ mode, title, sub, cta, after }) {
    const email = h('input', { class: 'inp', type: 'email', autocomplete: 'email', inputmode: 'email', placeholder: 'почта@пример.ру', 'aria-label': 'Почта', required: true });
    const pw = h('input', { class: 'inp', type: 'password', autocomplete: mode === 'signup' ? 'new-password' : 'current-password', placeholder: mode === 'signup' ? 'Минимум 8 символов' : 'Пароль', 'aria-label': 'Пароль', minlength: 8 });
    const err = errBox(); const btn = h('button', { class: 'btn', type: 'submit' }, cta);
    const form = h('form', { novalidate: true }, h('label', { class: 'lbl' }, 'Почта'), email, h('label', { class: 'lbl' }, 'Пароль'), pw, err, btn);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!/^\S+@\S+\.\S+$/.test(email.value.trim())) { showErr(err, 'Проверь адрес почты.'); return; }
      if (pw.value.length < 8) { showErr(err, 'Пароль — минимум 8 символов.'); return; }
      busy(btn, true); showErr(err, '');
      try { await after(email.value.trim(), pw.value); } catch (e2) { showErr(err, api.explain(e2)); busy(btn, false, cta); }
    });
    return { title, sub, form };
  }

  function vAccount() {
    const f = accountForm({ mode: 'signup', title: 'Создай аккаунт', cta: 'Создать и активировать', after: async (email, pw) => {
      const r = await api.auth.signUp(email, pw);
      if (r.needsConfirm) { go('confirm'); return; }
      await api.activate(code);
      localStorage.removeItem(PENDING);
      go('success');
    } });
    return shell(h('div', { class: 'row', style: { marginBottom: '6px' } }, ic('checkCircle', { size: 22, active: true }), h('b', null, 'Код принят: ' + prettyCode(code))),
      h('p', { class: 'muted', style: { margin: '6px 0 14px' } }, 'Аккаунт нужен, чтобы прогресс сохранялся и переносился на другие устройства. Код привяжется к нему — вводить его снова не придётся.'),
      f.form, h('button', { class: 'btn ghost', onclick: () => go('signin') }, 'Уже зарегистрирован(а)? Войти'), h('button', { class: 'link-btn', style: { marginTop: '14px', textAlign: 'center', width: '100%' }, onclick: () => go('code') }, 'Изменить код'));
  }

  function vSignin() {
    const f = accountForm({ mode: 'signin', cta: 'Войти', after: async (email, pw) => {
      await api.auth.signIn(email, pw);
      const a = await loadAccess();
      if (a?.blocked) { go('blocked'); return; }
      if (a?.activated) { onDone(a); return; }
      const pending = normalizeCode(localStorage.getItem(PENDING));
      if (pending.length === 12) { try { await api.activate(pending); localStorage.removeItem(PENDING); go('success'); return; } catch { /* введёт вручную */ } }
      go('code');
    } });
    return shell(h('h2', { style: { marginBottom: '6px' } }, 'Вход'), h('p', { class: 'muted', style: { marginBottom: '14px' } }, 'Войди в аккаунт — прогресс подтянется автоматически, код повторно вводить не нужно.'),
      f.form, h('button', { class: 'link-btn', style: { marginTop: '14px', width: '100%', textAlign: 'center' }, onclick: () => go('forgot') }, 'Забыл(а) пароль'),
      h('button', { class: 'btn ghost', onclick: () => go('code') }, 'У меня есть код'));
  }

  function vForgot() {
    const email = h('input', { class: 'inp', type: 'email', autocomplete: 'email', placeholder: 'почта@пример.ру', 'aria-label': 'Почта' });
    const err = errBox(); const ok = h('div', { class: 'hint', hidden: true }, 'Если такой аккаунт есть, мы отправили письмо со ссылкой для нового пароля.');
    const btn = h('button', { class: 'btn', type: 'submit' }, 'Отправить ссылку');
    const form = h('form', { novalidate: true }, h('label', { class: 'lbl' }, 'Почта аккаунта'), email, err, btn, ok);
    form.addEventListener('submit', async (e) => {
      e.preventDefault(); if (!/^\S+@\S+\.\S+$/.test(email.value.trim())) { showErr(err, 'Проверь адрес почты.'); return; }
      busy(btn, true); showErr(err, '');
      try { await api.auth.recover(email.value.trim()); ok.hidden = false; } catch (e2) { showErr(err, api.explain(e2)); }
      busy(btn, false, 'Отправить ссылку');
    });
    return shell(h('h2', { style: { marginBottom: '6px' } }, 'Восстановление доступа'), h('p', { class: 'muted', style: { marginBottom: '14px' } }, 'Укажи почту — пришлём ссылку для установки нового пароля. Прогресс и активация сохранятся.'), form, h('button', { class: 'btn ghost', onclick: () => go('signin') }, 'Назад ко входу'));
  }

  function vReset() {
    const pw = h('input', { class: 'inp', type: 'password', autocomplete: 'new-password', placeholder: 'Новый пароль, минимум 8 символов', 'aria-label': 'Новый пароль' });
    const err = errBox(); const btn = h('button', { class: 'btn', type: 'submit' }, 'Сохранить пароль');
    const form = h('form', { novalidate: true }, h('label', { class: 'lbl' }, 'Новый пароль'), pw, err, btn);
    form.addEventListener('submit', async (e) => {
      e.preventDefault(); if (pw.value.length < 8) { showErr(err, 'Пароль — минимум 8 символов.'); return; }
      busy(btn, true); showErr(err, '');
      try { await api.auth.updatePassword(pw.value); const a = await loadAccess(); if (a?.activated) onDone(a); else go('code'); } catch (e2) { showErr(err, api.explain(e2)); busy(btn, false, 'Сохранить пароль'); }
    });
    return shell(h('h2', { style: { marginBottom: '6px' } }, 'Новый пароль'), h('p', { class: 'muted', style: { marginBottom: '14px' } }, 'Придумай пароль для входа в ВЫШЕ.'), form);
  }

  function vConfirm() {
    return shell(h('div', { class: 'card' }, h('div', { class: 'row' }, ic('mail', { size: 26, active: true }), h('h3', null, 'Подтверди почту')), h('p', { class: 'small muted', style: { marginTop: '8px' } }, 'Мы отправили письмо со ссылкой. После подтверждения вернись сюда и войди — код активируется автоматически.')),
      h('button', { class: 'btn', onclick: () => go('signin') }, 'Я подтвердил(а) — войти'));
  }

  function vBlocked() {
    return shell(h('div', { class: 'card' }, h('div', { class: 'row' }, ic('lock', { size: 26, active: true }), h('h3', null, 'Доступ приостановлен')), h('p', { class: 'small muted', style: { marginTop: '8px' } }, 'Обратись в поддержку, если считаешь, что это ошибка.' + (api.config.supportUrl ? '' : ''))),
      api.config.supportUrl ? h('a', { class: 'btn', href: api.config.supportUrl, target: '_blank', rel: 'noopener' }, 'Написать в поддержку') : null,
      h('button', { class: 'btn ghost', onclick: async () => { await api.auth.signOut(); onSignedOut?.(); go('code'); } }, 'Выйти'));
  }

  function vSuccess() {
    return shell(h('div', { class: 'celebrate', style: { padding: '10px 0' } }, h('div', { class: 'success-mark' }, ic('check', { size: 44 })), h('h2', null, 'Доступ активирован'), h('p', { class: 'muted', style: { marginTop: '6px' } }, 'Код привязан к твоему аккаунту. Больше вводить его не нужно.')),
      h('button', { class: 'btn', onclick: async () => { try { const a = await loadAccess(); onDone(a); } catch { onDone({ activated: true }); } } }, 'Начать программу', ic('arrowRight', { size: 20 })));
  }

  view();
}
