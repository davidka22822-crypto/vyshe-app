// Клиент Supabase без SDK: GoTrue (auth) + PostgREST (rest/rpc) через fetch.
// Ключ anon публичный по замыслу Supabase; защита данных — политики RLS и RPC на сервере.
const cfg = (typeof window !== 'undefined' && window.VYSHE_CONFIG) || {};
export const config = cfg;
export const configured = !!(cfg.supabaseUrl && cfg.supabaseAnonKey);
const SESSION_KEY = 'vysh_session';

export class ApiError extends Error {
  constructor(message, status = 0, code = '') { super(message); this.status = status; this.code = code; }
}

let session = null;
try { session = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); } catch { session = null; }

function saveSession(s) {
  session = s;
  try { if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s)); else localStorage.removeItem(SESSION_KEY); } catch { /* ignore */ }
}
export const getSession = () => session;
export const isSignedIn = () => !!session?.access_token;
export const currentUser = () => session?.user || null;

const base = () => String(cfg.supabaseUrl || '').replace(/\/+$/, '');
const baseHeaders = (token) => ({ apikey: cfg.supabaseAnonKey, Authorization: 'Bearer ' + (token || cfg.supabaseAnonKey), 'Content-Type': 'application/json' });

function normalizeSession(j) {
  if (!j?.access_token) return null;
  return {
    access_token: j.access_token, refresh_token: j.refresh_token,
    expires_at: j.expires_at || Math.floor(Date.now() / 1000) + (j.expires_in || 3600),
    user: j.user ? { id: j.user.id, email: j.user.email } : session?.user || null,
  };
}

let refreshing = null;
async function refresh() {
  if (!session?.refresh_token) throw new ApiError('Сессия истекла', 401, 'session_expired');
  refreshing ||= (async () => {
    try {
      const r = await fetch(base() + '/auth/v1/token?grant_type=refresh_token', { method: 'POST', headers: baseHeaders(), body: JSON.stringify({ refresh_token: session.refresh_token }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        // сеть есть, но токен отвергнут — выходим; иначе (офлайн) сессию не трогаем
        if (r.status === 400 || r.status === 401) saveSession(null);
        throw new ApiError('Сессия истекла', r.status, 'session_expired');
      }
      saveSession(normalizeSession(j));
    } finally { refreshing = null; }
  })();
  return refreshing;
}

async function request(path, { method = 'GET', body, headers = {}, auth = true } = {}) {
  if (!configured) throw new ApiError('Сервер не настроен', 0, 'not_configured');
  if (auth && session && session.expires_at - 30 < Date.now() / 1000) await refresh();
  let res;
  try {
    res = await fetch(base() + path, { method, headers: { ...baseHeaders(auth ? session?.access_token : null), ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new ApiError('Нет соединения с сервером', 0, 'network');
  }
  if (res.status === 204) return null;
  const text = await res.text();
  let j = null;
  try { j = text ? JSON.parse(text) : null; } catch { j = null; }
  if (!res.ok) {
    const msg = j?.message || j?.msg || j?.error_description || j?.error || res.statusText;
    throw new ApiError(msg, res.status, j?.code || j?.error_code || '');
  }
  return j;
}

// ---- auth ----
export const auth = {
  async signUp(email, password) {
    const j = await request('/auth/v1/signup', { method: 'POST', body: { email, password }, auth: false });
    const s = normalizeSession(j);
    if (s) { saveSession(s); return { session: s }; }
    return { session: null, needsConfirm: true };
  },
  async signIn(email, password) {
    const j = await request('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password }, auth: false });
    saveSession(normalizeSession(j));
    return session;
  },
  async recover(email) {
    const redirect_to = location.origin + location.pathname;
    await request('/auth/v1/recover?redirect_to=' + encodeURIComponent(redirect_to), { method: 'POST', body: { email }, auth: false });
  },
  async updatePassword(password) { await request('/auth/v1/user', { method: 'PUT', body: { password } }); },
  /** Подхватить сессию из ссылки восстановления (#access_token=...&type=recovery) */
  adoptFromHash(hash) {
    const p = new URLSearchParams(hash.replace(/^#/, ''));
    const access_token = p.get('access_token');
    if (!access_token) return null;
    const s = { access_token, refresh_token: p.get('refresh_token'), expires_at: Number(p.get('expires_at')) || Math.floor(Date.now() / 1000) + Number(p.get('expires_in') || 3600), user: decodeUser(access_token) };
    saveSession(s);
    return { type: p.get('type'), session: s };
  },
  async signOut() {
    try { if (session) await request('/auth/v1/logout', { method: 'POST' }); } catch { /* ignore */ }
    saveSession(null);
  },
  localSignOut() { saveSession(null); },
};
function decodeUser(jwt) {
  try {
    const p = JSON.parse(atob(jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return { id: p.sub, email: p.email };
  } catch { return null; }
}

// ---- данные ----
export const rpc = (name, args = {}, { anon = false } = {}) => request('/rest/v1/rpc/' + name, { method: 'POST', body: args, auth: !anon });
/** Активация кода: сервер возвращает {activated, error?} */
export async function activate(code) {
  const r = await rpc('activate_code', { p_code: code });
  if (r?.error) throw new ApiError(r.error, 400, r.error);
  return r;
}
export const select = (table, query = '') => request(`/rest/v1/${table}?${query}`);
export const upsert = (table, rows, conflict) => request(`/rest/v1/${table}?on_conflict=${conflict}`, { method: 'POST', body: rows, headers: { Prefer: 'resolution=merge-duplicates,return=minimal' } });
export const del = (table, query) => request(`/rest/v1/${table}?${query}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });

/** Человекочитаемые тексты ошибок сервера */
export function explain(e) {
  const m = String(e?.message || '');
  const map = {
    invalid_code: 'Код не найден. Проверь, что он введён без ошибок.',
    code_used: 'Этот код уже активирован. Один код можно использовать только один раз.',
    code_revoked: 'Этот код отключён. Напиши в поддержку.',
    too_many_attempts: 'Слишком много попыток. Подожди несколько минут и попробуй снова.',
    blocked: 'Доступ к аккаунту приостановлен.',
    not_authenticated: 'Нужно войти в аккаунт.',
    not_admin: 'Недостаточно прав.',
  };
  for (const k of Object.keys(map)) if (m.includes(k)) return map[k];
  if (e?.code === 'network' || e?.name === 'TypeError') return 'Нет соединения с сервером. Проверь интернет.';
  if (e?.code === 'not_configured') return 'Сервер ещё не подключён: заполни public/config.js (см. README).';
  if (/Invalid login credentials/i.test(m)) return 'Неверная почта или пароль.';
  if (/already registered|already been registered/i.test(m)) return 'Эта почта уже зарегистрирована. Перейди во вкладку «Войти».';
  if (/Password should be at least|weak/i.test(m)) return 'Пароль слишком простой: нужно минимум 8 символов.';
  if (/valid email|invalid format|Unable to validate email/i.test(m)) return 'Проверь адрес почты.';
  if (/rate limit|too many/i.test(m)) return 'Слишком много запросов. Подожди немного.';
  if (/Email not confirmed/i.test(m)) return 'Подтверди почту по ссылке из письма, затем войди.';
  return m || 'Что-то пошло не так. Попробуй ещё раз.';
}
